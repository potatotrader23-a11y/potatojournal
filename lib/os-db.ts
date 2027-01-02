import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import {
  beginFinance,
  openFinance,
  type FinanceClient,
} from '@/lib/finance-db';

// The apps around the journal share Potato Finance's database and its private
// key. Finance's own passcode does not lock them.

export const osProblem = (error: string, status: number) =>
  Response.json({ error }, { status });

/** The signed-in person's own things, or what to answer instead. */
export async function openOs(request: Request, begin = false) {
  if (!hasSupabaseEnvironment())
    return osProblem('Supabase is not configured', 503);
  const session = await createClient();
  const {
    data: { user },
  } = await session.auth.getUser();
  if (!user) return osProblem('Unauthorized', 401);
  const db = await openFinance(session, user.user_metadata, request, true);
  if (!db) return osProblem('Could not open your apps. Try again.', 500);
  if (begin) await beginFinance(db);
  return db;
}

export type OsClient = FinanceClient;

/** What a refused write means, in plain words. */
export function refusal(error: { code?: string } | null) {
  if (!error) return null;
  if (error.code === '53400')
    return osProblem('This list is full. Remove something first.', 409);
  return osProblem('Could not save it. Try again.', 500);
}
