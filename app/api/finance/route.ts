import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import { financeState, loadEverything, openFinance } from '@/lib/finance-db';

const locked = (passcode: 'new' | 'set') =>
  Response.json({ error: 'Locked', passcode }, { status: 423 });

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
  const finance = await openFinance(supabase, user.user_metadata, request);
  if (!finance) return locked('new');

  try {
    // A locked list looks empty, so the lock is always checked as well.
    const [state, everything] = await Promise.all([
      financeState(finance),
      request.headers.get('x-finance-unlock') ? loadEverything(finance) : null,
    ]);
    if (!state.open || !everything) return locked(state.set ? 'set' : 'new');
    return Response.json(everything);
  } catch {
    return Response.json(
      { error: 'Could not load your finance entries.' },
      { status: 500 },
    );
  }
}
