import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import { openFinance } from '@/lib/finance-db';
import { readBill, readDebt, readEntry } from '@/lib/finance-rows';

export async function GET() {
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
  const finance = await openFinance(supabase, user.user_metadata);
  // Nothing has been saved yet.
  if (!finance) return Response.json({ debts: [], bills: [], entries: [] });

  async function rows(table: string, order: string) {
    const all: Record<string, unknown>[] = [];
    const pageSize = 500;
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await finance!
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

  try {
    const [debts, bills, entries] = await Promise.all([
      rows('finance_debts', 'created_at'),
      rows('finance_bills', 'created_at'),
      rows('finance_entries', 'entry_date'),
    ]);
    return Response.json({
      debts: debts.map(readDebt),
      bills: bills.map(readBill),
      entries: entries.map(readEntry),
    });
  } catch {
    return Response.json(
      { error: 'Could not load your finance entries.' },
      { status: 500 },
    );
  }
}
