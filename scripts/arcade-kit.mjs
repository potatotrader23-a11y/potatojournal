// Puts what the Arcade needs in public/arcade-kit before every build: the
// compiler that prepares games in the browser, the libraries games may use, and
// the reader for a grandOs database. Generated, so it is not in the repository.

import { copyFile, mkdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { build } from 'esbuild-wasm';

const need = createRequire(import.meta.url);
const root = path.dirname(need.resolve('../package.json'));
const out = path.join(root, 'public', 'arcade-kit');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

await copyFile(
  path.join(
    path.dirname(need.resolve('esbuild-wasm/package.json')),
    'esbuild.wasm',
  ),
  path.join(out, 'esbuild.wasm'),
);
await copyFile(
  need.resolve('sql.js/dist/sql-wasm-browser.wasm'),
  path.join(out, 'sql-wasm-browser.wasm'),
);

const shared = {
  absWorkingDir: root,
  bundle: true,
  platform: 'browser',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'inline',
  logLevel: 'warning',
};
// React's packages stay CommonJS, so a game can import any name from them. Each
// leaves the others out, and the game is given one copy of everything.
await Promise.all(
  ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client'].map((name) =>
    build({
      ...shared,
      stdin: {
        contents: `module.exports = require(${JSON.stringify(name)})`,
        resolveDir: root,
      },
      outfile: path.join(out, name.replace('/', '-') + '.js'),
      format: 'cjs',
      plugins: [
        {
          // Only these two exactly: react-dom/client needs react-dom outside.
          name: 'one-copy',
          setup: (compiler) =>
            compiler.onResolve({ filter: /^react(-dom)?$/ }, ({ path: id }) =>
              id === name ? null : { path: id, external: true },
            ),
        },
      ],
    }),
  ),
);
await Promise.all(
  ['three', 'lucide-react'].map((name) =>
    build({
      ...shared,
      stdin: {
        contents: `export * from ${JSON.stringify(name)}`,
        resolveDir: root,
      },
      outfile: path.join(out, name + '.js'),
      format: 'esm',
      external: ['react'],
    }),
  ),
);
process.exit(0);
