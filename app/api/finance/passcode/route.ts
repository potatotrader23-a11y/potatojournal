import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import { loadEverything, openFinance } from '@/lib/finance-db';

type Answer =
  | { status: 'open'; token: string }
  | { status: 'wrong'; left: number }
  | { status: 'wait'; seconds: number }
  | { status: 'new' | 'invalid' };

const problem = (error: string, status: number) =>
  Response.json({ error }, { status });

/**
 * Gives a passcode (`code`), or chooses one (`code`, `choose`, and `current`
 * when there already is one). The right one answers with everything to show.
 */
export async function POST(request: Request) {
  if (!hasSupabaseEnvironment())
    return problem('Supabase is not configured', 503);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return problem('Unauthorized', 401);
  const body: unknown = await request.json().catch(() => null);
  const { code, choose, current } = (body ?? {}) as Record<string, unknown>;
  if (typeof code !== 'string' || !/^\d{6}$/.test(code))
    return problem('A passcode is six numbers.', 400);

  const finance = await openFinance(
    supabase,
    user.user_metadata,
    request,
    choose === true,
  );
  if (!finance)
    return choose === true
      ? problem('Could not save your passcode. Try again.', 500)
      : Response.json({ status: 'new' });
  const { data, error } = await (choose === true
    ? finance.rpc('finance_set_passcode', {
        code,
        current_code: typeof current === 'string' ? current : null,
      })
    : finance.rpc('finance_unlock', { code }));
  if (error) return problem('Could not check it. Try again.', 500);
  const answer = data as Answer;
  if (answer.status !== 'open') return Response.json(answer);

  // Load with the new token, so the page opens in one step.
  const headers = new Headers({ 'x-finance-unlock': answer.token });
  const {
    data: { user: fresh },
  } = await supabase.auth.getUser();
  const opened = await openFinance(
    supabase,
    fresh?.user_metadata,
    new Request(request.url, { headers }),
  );
  const everything = opened
    ? await loadEverything(opened).catch(() => null)
    : null;
  return Response.json({ ...answer, everything });
}
