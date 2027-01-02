// A game's files travel in pieces, because one request can only carry so much.

import { toBase64 } from './arcade-build.ts';
import { pieceSize, type GameVersion } from './os.ts';

/** Bytes in one piece. Base64 makes four letters out of three of them. */
const piece = (pieceSize / 4) * 3;
type Part = 'source' | 'build';

const through = async (
  bytes: Uint8Array,
  change: CompressionStream | DecompressionStream,
) =>
  new Uint8Array(
    await new Response(
      new Blob([bytes as BlobPart]).stream().pipeThrough(change),
    ).arrayBuffer(),
  );

const address = (game: string, version: number, part: Part, at: number) =>
  `/api/os/files/${game}.${version}.${part}/${at}`;

async function sendFile(
  game: string,
  version: number,
  part: Part,
  bytes: Uint8Array,
  sent: (bytes: number) => void,
) {
  const count = Math.ceil(bytes.length / piece);
  for (let at = 0; at < count; at += 1) {
    const some = bytes.subarray(at * piece, (at + 1) * piece);
    const response = await fetch(address(game, version, part, at), {
      method: 'PUT',
      headers: { 'Content-Type': 'text/plain' },
      body: toBase64(some),
    }).catch(() => null);
    if (!response?.ok) {
      const answer = await response?.json().catch(() => null);
      throw new Error(
        answer?.error ?? 'Could not connect. Check your internet connection.',
      );
    }
    sent(some.length);
  }
  return count;
}

/** Keeps both files. Resolves to how many pieces each became. */
export async function sendGame(
  game: string,
  version: number,
  source: Uint8Array,
  html: string,
  progress: (share: number) => void,
) {
  const build = html
    ? await through(
        new TextEncoder().encode(html),
        new CompressionStream('gzip'),
      )
    : new Uint8Array();
  const total = source.length + build.length;
  let done = 0;
  const sent = (bytes: number) => progress((done += bytes) / total);
  return {
    source: await sendFile(game, version, 'source', source, sent),
    build: await sendFile(game, version, 'build', build, sent),
  };
}

async function getFile(
  game: string,
  version: number,
  part: Part,
  count: number,
) {
  const pieces = await Promise.all(
    Array.from({ length: count }, async (_, at) => {
      const response = await fetch(address(game, version, part, at));
      if (!response.ok) throw new Error('Could not open the game. Try again.');
      const text = atob(await response.text());
      return Uint8Array.from(text, (letter) => letter.charCodeAt(0));
    }),
  );
  return new Uint8Array(await new Blob(pieces).arrayBuffer());
}

export const gameSource = (game: string, { version, source }: GameVersion) =>
  getFile(game, version, 'source', source);

export async function gamePage(game: string, { version, build }: GameVersion) {
  const bytes = await getFile(game, version, 'build', build);
  return new TextDecoder().decode(
    await through(bytes, new DecompressionStream('gzip')),
  );
}
