alter table public.trades
  add column if not exists setup text
    check (setup in ('Asia range break', 'Open retest', 'Trend pullback', 'Liquidity sweep', 'News fade')),
  add column if not exists stop_pips numeric(10, 2)
    check (stop_pips > 0 and stop_pips <= 10000),
  add column if not exists result_pips numeric(10, 2)
    check (result_pips between -10000 and 10000),
  add column if not exists pnl_usd numeric(18, 2);

notify pgrst, 'reload schema';
