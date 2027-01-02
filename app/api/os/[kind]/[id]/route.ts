import { cleanItem, isOsId, isOsKind } from '@/lib/os';
import { openOs, osProblem, refusal } from '@/lib/os-db';

type Context = { params: Promise<{ kind: string; id: string }> };

async function open(request: Request, { params }: Context) {
  const { kind, id } = await params;
  if (!isOsKind(kind) || !isOsId(id)) return osProblem('Not found', 404);
  const db = await openOs(request);
  return db instanceof Response ? db : { db, kind, id };
}

/** One item on its own. Only a game's save is ever asked for like this. */
export async function GET(request: Request, context: Context) {
  const opened = await open(request, context);
  if (opened instanceof Response) return opened;
  const { data, error } = await opened.db
    .from('os_items')
    .select('data')
    .eq('kind', opened.kind)
    .eq('id', opened.id)
    .maybeSingle();
  if (error) return osProblem('Could not open it. Try again.', 500);
  return Response.json(data?.data ?? null);
}

/** Saves an item under an id chosen by the browser, so a repeat is harmless. */
export async function PUT(request: Request, context: Context) {
  const opened = await open(request, context);
  if (opened instanceof Response) return opened;
  const { db, kind, id } = opened;
  const item = cleanItem(kind, id, await request.json().catch(() => null));
  if (typeof item === 'string') return osProblem(item, 400);
  const { error } = await db
    .from('os_items')
    .upsert({ kind, id, data: item }, { onConflict: 'owner,kind,id' });
  return refusal(error) ?? Response.json({ id });
}

export async function DELETE(request: Request, context: Context) {
  const opened = await open(request, context);
  if (opened instanceof Response) return opened;
  const { db, kind, id } = opened;
  if (kind === 'game') {
    // Its files and its save go with it.
    const files = await db
      .from('os_files')
      .delete()
      .like('file', id + '.%');
    const save = await db
      .from('os_items')
      .delete()
      .eq('kind', 'save')
      .eq('id', id);
    if (files.error || save.error)
      return osProblem('Could not delete it. Try again.', 500);
  }
  const { error } = await db
    .from('os_items')
    .delete()
    .eq('kind', kind)
    .eq('id', id);
  if (error) return osProblem('Could not delete it. Try again.', 500);
  return Response.json({ id });
}
