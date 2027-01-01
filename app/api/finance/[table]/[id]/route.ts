import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import {
  cleanFinance,
  financeTables,
  isFinanceTable,
  isId,
} from '@/lib/finance-rows';

type Context = { params: Promise<{ table: string; id: string }> };

const problem = (error: string, status: number) =>
  Response.json({ error }, { status });

async function open({ params }: Context) {
  const { table, id } = await params;
  if (!isFinanceTable(table) || !isId(id)) return problem('Not found', 404);
  if (!hasSupabaseEnvironment())
    return problem('Supabase is not configured', 503);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return problem('Unauthorized', 401);
  return { supabase, user, table, name: financeTables[table], id };
}

/**
 * Saves an entry under an id chosen by the browser, so it can show straight
 * away and a repeated request never saves it twice.
 */
export async function PUT(request: Request, context: Context) {
  const opened = await open(context);
  if (opened instanceof Response) return opened;
  const { supabase, user, table, name, id } = opened;
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object')
    return problem('Nothing to save.', 400);
  const row = cleanFinance(table, body as Record<string, unknown>);
  if (typeof row === 'string') return problem(row, 400);

  const { data: changed, error: changeError } = await supabase
    .from(name)
    .update(row)
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id');
  const { error } =
    changeError || changed.length
      ? { error: changeError }
      : await supabase.from(name).insert({ ...row, id, user_id: user.id });
  if (error?.code === '23505')
    return problem('That was already marked as paid this month.', 409);
  if (error?.code === '23503')
    return problem('That debt or bill was removed.', 409);
  if (error) return problem('Could not save it. Try again.', 500);
  return Response.json({ id });
}

export async function DELETE(_request: Request, context: Context) {
  const opened = await open(context);
  if (opened instanceof Response) return opened;
  const { supabase, user, name, id } = opened;
  const { error } = await supabase
    .from(name)
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);
  if (error) return problem('Could not delete it. Try again.', 500);
  return Response.json({ id });
}
