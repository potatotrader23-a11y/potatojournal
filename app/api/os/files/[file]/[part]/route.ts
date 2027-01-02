import { pieceSize } from '@/lib/os';
import { openOs, osProblem, refusal } from '@/lib/os-db';

type Context = { params: Promise<{ file: string; part: string }> };

async function open(request: Request, { params }: Context) {
  const { file, part } = await params;
  if (
    !/^[\w-]{1,64}\.\d{1,3}\.(source|build)$/.test(file) ||
    !/^([0-3]?\d|40)$/.test(part)
  )
    return osProblem('Not found', 404);
  const db = await openOs(request);
  return db instanceof Response ? db : { db, file, part: Number(part) };
}

export async function GET(request: Request, context: Context) {
  const opened = await open(request, context);
  if (opened instanceof Response) return opened;
  const { data, error } = await opened.db
    .from('os_files')
    .select('body')
    .eq('file', opened.file)
    .eq('part', opened.part)
    .maybeSingle();
  if (error) return osProblem('Could not open the game. Try again.', 500);
  if (!data) return osProblem('That file is missing.', 404);
  return new Response(data.body as string, {
    headers: {
      'Content-Type': 'text/plain',
      // A version's files never change, so playing again needs no download.
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  });
}

export async function PUT(request: Request, context: Context) {
  const opened = await open(request, context);
  if (opened instanceof Response) return opened;
  const { db, file, part } = opened;
  const body = await request.text();
  if (!body || body.length > pieceSize || /[^A-Za-z0-9+/=]/.test(body))
    return osProblem('Could not read that file.', 400);
  const { error } = await db
    .from('os_files')
    .upsert({ file, part, body }, { onConflict: 'owner,file,part' });
  return refusal(error) ?? Response.json({ file, part });
}
