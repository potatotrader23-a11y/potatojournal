// Turns a game's file into one page that plays without the internet. All of it
// happens in the browser: nothing is installed, fetched from elsewhere or run.

import type * as Esbuild from 'esbuild-wasm';

/** A mistake the owner can fix, in plain words. */
export class GameProblem extends Error {}

type Files = Map<string, Uint8Array>;
export const gameFile = /\.(html?|jsx?|mjs|tsx?|zip)$/i;
export const gameTypes = '.html,.htm,.js,.mjs,.jsx,.ts,.tsx,.zip';
const scripts = /\.(m?js|jsx|tsx?)$/i;
const endings = [
  '',
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.mjs',
  '.json',
  '/index.js',
  '/index.jsx',
  '/index.tsx',
];
/** Libraries a game may ask for by name, and our copy of each. */
const libraries: Record<string, string> = {
  react: 'react',
  'react/jsx-runtime': 'react-jsx-runtime',
  'react-dom': 'react-dom',
  'react-dom/client': 'react-dom-client',
  'lucide-react': 'lucide-react',
  three: 'three',
};
// Three.js from the usual places is our own copy instead.
const threeElsewhere =
  /^https:\/\/(?:cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com)\/[^?#]*\/three(?:\.module)?(?:\.min)?\.js(?:[?#].*)?$/i;
const most = 40_000_000;

const ending = (name: string) =>
  /\.([^./]+)$/.exec(name)?.[1].toLowerCase() ?? '';
const folder = (name: string) => name.slice(0, name.lastIndexOf('/') + 1);

/** "a/./b/../c" becomes "a/c". */
export function tidyPath(path: string) {
  const parts: string[] = [];
  for (const part of path.split('/')) {
    if (part === '..') parts.pop();
    else if (part && part !== '.') parts.push(part);
  }
  return parts.join('/');
}

function readText(bytes: Uint8Array) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new GameProblem('This file isn’t text that can be read.');
  }
}

export async function unpack(source: Uint8Array): Promise<Files> {
  const { unzipSync } = await import('fflate');
  const files: Files = new Map();
  let total = 0;
  let count = 0;
  let unpacked: Record<string, Uint8Array>;
  try {
    unpacked = unzipSync(source, {
      filter({ name, originalSize }) {
        count += 1;
        if (count > 512)
          throw new GameProblem(
            'That ZIP has more than 512 files. Leave out node_modules.',
          );
        if (name.endsWith('/') || name.startsWith('__MACOSX/')) return false;
        total += originalSize;
        if (total > 32 * 1024 * 1024)
          throw new GameProblem('Unpacked, a game can be up to 32 MB.');
        if (
          name.length > 300 ||
          tidyPath(name) !== name ||
          /(^|\/)(node_modules|\.git|\.env[^/]*)(\/|$)/i.test(name)
        )
          throw new GameProblem(
            'Leave node_modules, .git and .env files out of the ZIP.',
          );
        return true;
      },
    });
  } catch (error) {
    if (error instanceof GameProblem) throw error;
    throw new GameProblem('Couldn’t open that ZIP. Is it locked or damaged?');
  }
  for (const [name, bytes] of Object.entries(unpacked)) files.set(name, bytes);
  if (!files.size) throw new GameProblem('That ZIP is empty.');
  // Many exports put the whole project inside one folder.
  for (;;) {
    const names = [...files.keys()];
    const first = names[0].split('/')[0] + '/';
    if (!names.every((name) => name.startsWith(first))) return files;
    const inside = [...files];
    files.clear();
    for (const [name, bytes] of inside)
      files.set(name.slice(first.length), bytes);
  }
}

function resolveFile(files: Files, from: string, asked: string) {
  let plain = asked.split(/[?#]/)[0];
  try {
    plain = decodeURIComponent(plain);
  } catch {
    // Used as it was written.
  }
  const path = tidyPath(plain.startsWith('/') ? plain : folder(from) + plain);
  const name = endings.map((one) => path + one).find((one) => files.has(one));
  if (name) return name;
  throw new GameProblem(
    `The game needs “${asked.slice(0, 100)}”, which isn’t here. Add it, in a ZIP with everything.`,
  );
}

const kit = new Map<string, Promise<string>>();
function library(name: string) {
  let file = kit.get(name);
  if (!file) {
    file = fetch('/arcade-kit/' + libraries[name] + '.js').then((response) => {
      if (!response.ok) throw new Error('Missing library');
      return response.text();
    });
    file.catch(() => kit.delete(name));
    kit.set(name, file);
  }
  return file;
}

let compiler: Promise<typeof Esbuild> | undefined;
/** The compiler is large, so it only comes when a game is added. */
function getCompiler() {
  compiler ??= import('esbuild-wasm').then(async (esbuild) => {
    await esbuild.initialize({ wasmURL: '/arcade-kit/esbuild.wasm' });
    return esbuild;
  });
  compiler.catch(() => {
    compiler = undefined;
  });
  return compiler;
}

function loaderFor(name: string): Esbuild.Loader {
  const kind = ending(name);
  if (kind === 'css' || kind === 'tsx' || kind === 'ts' || kind === 'json')
    return kind;
  return scripts.test(name) ? 'jsx' : 'dataurl';
}

async function bundle(files: Files, entry: string, component = false) {
  const esbuild = await getCompiler();
  const root = '__potato_entry__';
  const file = JSON.stringify('./' + entry);
  const contents = component
    ? `import React from "react"; import {createRoot} from "react-dom/client"; import Game from ${file}; window.React=React; createRoot(document.getElementById("root")).render(React.createElement(Game));`
    : `import ${file};`;
  let result: Esbuild.BuildResult<{ write: false }>;
  try {
    result = await esbuild.build({
      stdin: { contents, sourcefile: root },
      outfile: 'game.js',
      platform: 'browser',
      format: 'iife',
      bundle: true,
      write: false,
      jsx: 'automatic',
      define: { 'process.env.NODE_ENV': '"production"' },
      logLevel: 'silent',
      minify: true,
      legalComments: 'none',
      plugins: [
        {
          name: 'arcade',
          setup(compiler: Esbuild.PluginBuild) {
            compiler.onResolve({ filter: /.*/ }, ({ path, kind, importer }) => {
              if (path === root) return undefined;
              if (Object.hasOwn(libraries, path))
                return { path, namespace: 'kit' };
              if (threeElsewhere.test(path))
                return { path: 'three', namespace: 'kit' };
              if (path.startsWith('data:') && kind === 'url-token')
                return { path, external: true };
              if (
                !/^(\.\.?\/|\/)/.test(path) &&
                kind !== 'url-token' &&
                kind !== 'import-rule'
              )
                return {
                  errors: [
                    {
                      text: `This game needs “${path.slice(0, 90)}”. Ask for one file with everything inside.`,
                    },
                  ],
                };
              try {
                return {
                  path: resolveFile(
                    files,
                    importer === root || importer === '<stdin>' ? '' : importer,
                    path,
                  ),
                  namespace: 'game',
                };
              } catch (error) {
                return { errors: [{ text: (error as Error).message }] };
              }
            });
            compiler.onLoad(
              { filter: /.*/, namespace: 'kit' },
              async ({ path }) => ({
                contents: await library(path),
                loader: 'js',
              }),
            );
            compiler.onLoad(
              { filter: /.*/, namespace: 'game' },
              ({ path }) => ({
                contents: files.get(path)!,
                loader: loaderFor(path),
              }),
            );
          },
        },
      ],
    });
  } catch (error) {
    const [first] = (error as Partial<Esbuild.BuildFailure>).errors ?? [];
    throw new GameProblem(
      first?.text.slice(0, 200) ?? 'Couldn’t prepare this game.',
    );
  }
  const output = (kind: string) =>
    result.outputFiles.find(({ path }) => path.endsWith(kind))?.text ?? '';
  return { js: output('.js'), css: output('.css') };
}

const types: Record<string, string> = {
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  svg: 'image/svg+xml',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
  css: 'text/css',
  js: 'text/javascript',
};
const toBytes = (text: string) => new TextEncoder().encode(text);

export function toBase64(bytes: Uint8Array) {
  let text = '';
  for (let at = 0; at < bytes.length; at += 32_768)
    text += String.fromCharCode(...bytes.subarray(at, at + 32_768));
  return btoa(text);
}
const dataUrl = (type: string, bytes: Uint8Array) =>
  'data:' + type + ';base64,' + toBase64(bytes);
const script = (js: string) =>
  '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>';
const style = (css: string) =>
  css ? '<style>' + css.replace(/<\/style/gi, '<\\/style') + '</style>' : '';

async function htmlGame(files: Files, entry: string) {
  const page = new DOMParser().parseFromString(
    readText(files.get(entry)!),
    'text/html',
  );
  let extra = '';
  let modules = 0;
  let size = 0;
  for (const element of page.querySelectorAll(
    'script, link, img, audio, video, source',
  )) {
    const tag = element.localName;
    const name = tag === 'link' ? 'href' : 'src';
    const asked = element.getAttribute(name);
    if (tag === 'script' && asked && threeElsewhere.test(asked)) {
      const { js } = await bundle(
        new Map([
          [
            'three.js',
            toBytes("import * as THREE from 'three';window.THREE=THREE;"),
          ],
        ]),
        'three.js',
      );
      element.setAttribute('src', dataUrl(types.js, toBytes(js)));
      element.removeAttribute('integrity');
      element.removeAttribute('crossorigin');
      size += js.length;
    } else if (
      tag === 'script' &&
      element.getAttribute('type')?.toLowerCase() === 'module'
    ) {
      modules += 1;
      if (modules > 12)
        throw new GameProblem('Put the game’s code into fewer script tags.');
      let file: string;
      if (asked) file = resolveFile(files, entry, asked);
      else {
        file = folder(entry) + '__inline' + modules + '.js';
        files.set(file, toBytes(element.textContent ?? ''));
      }
      const { js, css } = await bundle(files, file);
      extra += style(css);
      for (const old of element.getAttributeNames())
        element.removeAttribute(old);
      element.setAttribute('type', 'module');
      element.setAttribute('src', dataUrl(types.js, toBytes(js)));
      element.textContent = '';
      size += js.length;
    } else if (asked && !asked.startsWith('data:')) {
      if (
        tag === 'link' &&
        element.getAttribute('rel')?.toLowerCase() !== 'stylesheet'
      )
        continue;
      if (/^(https?:)?\/\//i.test(asked))
        throw new GameProblem(
          `This game loads “${asked.slice(0, 80)}” from the internet. Ask for one offline file with everything inside.`,
        );
      const file = resolveFile(files, entry, asked);
      const value = dataUrl(
        tag === 'script'
          ? types.js
          : (types[ending(file)] ?? 'application/octet-stream'),
        files.get(file)!,
      );
      element.setAttribute(name, value);
      size += value.length;
    }
    if (size > most) throw new GameProblem('Put together, it’s over 40 MB.');
  }
  return extra + '<!doctype html>' + page.documentElement.outerHTML;
}

/** The finished page. Throws a GameProblem when it cannot be played here. */
export async function buildGame(filename: string, source: Uint8Array) {
  const files = /\.zip$/i.test(filename)
    ? await unpack(source)
    : new Map([['game.' + ending(filename), source]]);
  const names = [...files.keys()];
  const entry =
    names.find((name) => /^index\.html?$/i.test(name)) ??
    names.find((name) => /\.html?$/i.test(name)) ??
    names.find((name) =>
      /^(src\/)?(main|index|app)\.(jsx?|tsx?)$/i.test(name),
    ) ??
    names.find((name) => scripts.test(name));
  if (!entry)
    throw new GameProblem('There’s no web page or game code in that ZIP.');
  if (!files.get(entry)!.length) throw new GameProblem('That file is empty.');

  let html: string;
  if (/\.html?$/i.test(entry)) html = await htmlGame(files, entry);
  else {
    const code = readText(files.get(entry)!);
    const component =
      /export\s+default\b|\bas\s+default\b/.test(code) &&
      !/createRoot\s*\(/.test(code);
    const { js, css } = await bundle(files, entry, component);
    const canvas =
      !component &&
      /getElementById\(\s*["'](game|canvas|gameCanvas)["']/.exec(code)?.[1];
    html =
      '<style>body{margin:0;background:#170a31;color:white;font-family:sans-serif}</style>' +
      style(css) +
      '<div id="root"></div>' +
      (canvas ? `<canvas id="${canvas}"></canvas>` : '') +
      script(js);
  }
  if (html.length > most)
    throw new GameProblem('Put together, it’s over 40 MB.');
  return html;
}
