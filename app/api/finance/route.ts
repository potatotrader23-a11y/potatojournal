import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import {
  beginFinance,
  financeState,
  loadEverything,
  openFinance,
} from '@/lib/finance-db';

export async function GET(request: Request) {
  if (!hasSupabaseEnvironment())
    return Response.json(
      { error: 'Supabase is not configured' },
      { status: 503 },
    );
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const finance = await openFinance(
      supabase,
      user.user_metadata,
      request,
      true,
    );
    if (!finance) throw new Error('No key');
    // A locked list looks empty, so the lock is always checked as well.
    const [state, everything] = await Promise.all([
      financeState(finance),
      loadEverything(finance),
    ]);
    if (!state.open && state.set)
      return Response.json(
        { error: 'Locked', passcode: 'set' },
        { status: 423 },
      );
    if (!state.open) await beginFinance(finance);
    return Response.json({
      ...everything,
      passcode: state.set ? 'set' : 'new',
    });
  } catch {
    return Response.json(
      { error: 'Could not load your finance entries.' },
      { status: 500 },
    );
  }
}
