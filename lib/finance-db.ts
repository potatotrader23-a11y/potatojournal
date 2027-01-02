import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { readBill, readDebt, readEntry } from '@/lib/finance-rows';
import type { createClient as createSession } from '@/lib/supabase/server';

// Potato Finance keeps its entries in its own database. Nobody signs in there:
// each person has a private key, kept with their Potato OS account, and the
// server sends it with every request. A passcode can be added on top. It is
// checked by the database, which answers with a token that the open page sends
// back each time. The address
// and publishable key below are public by design. Alone they show nothing.

const url =
  process.env.FINANCE_SUPABASE_URL ||
  'https://zukhndjiidhqpnwfkvjg.supabase.co';
const publishableKey =
  process.env.FINANCE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_HUu5qaIXGV21llYOoZZN6g_WaY5Xb4g';

type Session = Awaited<ReturnType<typeof createSession>>;

const readKey = (metadata: Record<string, unknown> | undefined) => {
  const key = metadata?.financeKey;
  return typeof key === 'string' && /^[0-9a-f]{64}$/.test(key) ? key : null;
};

/**
 * Reaches the signed-in person's entries. `null` means they have no key yet, or
 * with `create`, that one could not be made.
 */
export async function openFinance(
  session: Session,
  metadata: Record<string, unknown> | undefined,
  request: Request,
  create = false,
) {
  let key = readKey(metadata);
  if (!key && create) {
    const { data, error } = await session.auth.updateUser({
      data: { financeKey: randomBytes(32).toString('hex') },
    });
    key = error ? null : readKey(data.user.user_metadata);
  }
  if (!key) return null;
  const unlock = request.headers.get('x-finance-unlock') ?? '';
  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        'x-finance-key': key,
        ...(/^[0-9a-f]{64}$/.test(unlock)
          ? { 'x-finance-unlock': unlock }
          : {}),
      },
    },
  });
}

export type FinanceClient = NonNullable<
  Awaited<ReturnType<typeof openFinance>>
>;

/** Whether a passcode exists, and whether this request has given it. */
export async function financeState(finance: FinanceClient) {
  const { data, error } = await finance.rpc('finance_state');
  if (error) throw error;
  return data as { set: boolean; open: boolean };
}

/** Makes room for someone who has never been here. They start unlocked. */
export async function beginFinance(finance: FinanceClient) {
  const { error } = await finance.rpc('finance_begin');
  if (error) throw error;
}

export async function loadEverything(finance: FinanceClient) {
  async function rows(table: string, order: string) {
    const all: Record<string, unknown>[] = [];
    const pageSize = 500;
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await finance
        .from(table)
        .select('*')
        .order(order, { ascending: false })
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, from + pageSize - 1);
      if (error) throw error;
      all.push(...data);
      if (data.length < pageSize) return all;
    }
  }
  const [debts, bills, entries] = await Promise.all([
    rows('finance_debts', 'created_at'),
    rows('finance_bills', 'created_at'),
    rows('finance_entries', 'entry_date'),
  ]);
  return {
    debts: debts.map(readDebt),
    bills: bills.map(readBill),
    entries: entries.map(readEntry),
  };
}
