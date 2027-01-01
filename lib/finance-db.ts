import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { createClient as createSession } from '@/lib/supabase/server';

// Potato Finance keeps its entries in its own database. Nobody signs in there:
// each person has a private key, kept with their Potato OS account, and the
// server sends it with every request. The address and publishable key below are
// public by design. Without someone's private key they show nothing.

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
 * Opens the signed-in person's entries. `null` means they have none yet, or
 * with `create`, that a key could not be made.
 */
export async function openFinance(
  session: Session,
  metadata: Record<string, unknown> | undefined,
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
  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { headers: { 'x-finance-key': key } },
  });
}
