alter table public.backtests
  drop constraint backtests_timeframe_check,
  add constraint backtests_timeframe_check
  check (
    (timeframe in ('5m', '15m') and instrument <> 'ES1!')
    or (timeframe = 'ES1!' and instrument = 'ES1!')
  );
