import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import { financeState, openFinance } from '@/lib/finance-db';
import {
  cleanFinance,
  financeTables,
  isFinanceTable,
  isId,
} from '@/lib/finance-rows';

type Context = { params: Promise<{ table: string; id: string }> };

const problem = (error: string, status: number) =>
  Response.json({ error }, { status });

const locked = () => problem('Finance is locked. Enter your passcode.', 423);

async function open(request: Request, { params }: Context) {
  const { table, id } = await params;
  if (!isFinanceTable(table) || !isId(id)) return problem('Not found', 404);
  if (!hasSupabaseEnvironment())
    return problem('Supabase is not configured', 503);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return problem('Unauthorized', 401);
  const finance = await openFinance(supabase, user.user_metadata, request);
  if (!finance || !request.headers.get('x-finance-unlock')) return locked();
  return { finance, table, name: financeTables[table], id };
}

/**
 * Saves an entry under an id chosen by the browser, so it can show straight
 * away and a repeated request never saves it twice.
 */
export async function PUT(request: Request, context: Context) {
  const opened = await open(request, context);
  if (opened instanceof Response) return opened;
  const { finance, table, name, id } = opened;
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object')
    return problem('Nothing to save.', 400);
  const row = cleanFinance(table, body as Record<string, unknown>);
  if (typeof row === 'string') return problem(row, 400);

  const { data: changed, error: changeError } = await finance
    .from(name)
    .update(row)
    .eq('id', id)
    .select('id');
  const { error } =
    changeError || changed.length
      ? { error: changeError }
      : await finance.from(name).insert({ ...row, id });
  if (error?.code === '23505')
    return problem('That was already marked as paid this month.', 409);
  if (error?.code === '23503')
    return problem('That debt or bill was removed.', 409);
  if (error?.code === '42501') return locked();
  if (error?.code === '53400')
    return problem('This list is full. Remove something first.', 409);
  if (error) return problem('Could not save it. Try again.', 500);
  return Response.json({ id });
}

export async function DELETE(request: Request, context: Context) {
  const opened = await open(request, context);
  if (opened instanceof Response) return opened;
  const { finance, name, id } = opened;
  const { data, error } = await finance
    .from(name)
    .delete()
    .eq('id', id)
    .select('id');
  if (error) return problem('Could not delete it. Try again.', 500);
  // Nothing removed: either it was already gone, or the passcode has expired.
  if (!data.length) {
    const state = await financeState(finance).catch(() => null);
    if (!state?.open) return locked();
  }
  return Response.json({ id });
}
