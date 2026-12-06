# ATR Intelligence

## Project integration

Potato Journal uses Next.js App Router and React, Supabase authentication and user-owned database rows, and Vercel hosting. The 5M, 15M and Combined Backtest views already share a GBPUSD history and recorded R outcomes. The ATR module reads that same history without writing to it. Enrichment is computed separately in memory. The live Journal provides London wall-clock times for completed live entries used in forward testing. Historical backtest records carry dates without reliable entry times. Their creation timestamps order ties but never substitute for entry times.

The module reuses the existing workspace theme, chart library, news-date classifier and research performance calculations. It adds an authenticated read-only data/update route, with CSV or JSON file import for environments without the desktop export. A browser copy is local to that origin. No Supabase migrations, scheduled jobs, paid APIs or additional dependencies are required.

## Data and updates

Run the acquisition and calculation commands from the Potato Journal checkout on Node.js 22.13 or newer.

```sh
npm run sync:gbpusd
npm run calculate:atr
```

Both accept an alternate output directory after `--`. By default they write to `Downloads/GBPUSD_ATR_Data`. The first creates GBPUSD OHLC CSV and JSON plus a validation report. The second creates calculated ATR CSV and JSON. Daily downloads use the [Candl Replay public CSV export](https://candlreplay.com/free-forex-data/) within its per-file limits. Synchronization refreshes seven overlapping dates and appends new completed candles. HTTP or schema failures leave the previous saved dataset available for retry. The files remain local and are excluded from Git.

Use **Research → ATR Intelligence → Data Management** to import `gbpusd_daily_ohlc.json` (or its OHLC CSV), update recent history, inspect source coverage, download calculated ATR and refresh enrichment. A stale dataset more than 90 days behind can be refreshed with the desktop command. The authenticated desktop server can also read the default Downloads dataset directly.

The source provides no volume or per-bar venue information. Candle labels are New York closing dates at 17:00. Their UTC close is 21:00 in daylight time and 22:00 in standard time. Sunday reopening is part of Monday. Five source rows immediately after the Friday close were outside that calendar and were excluded. See the generated data validation report for the timestamps and five Christmas or New Year gaps. No other weekdays were missing in the acquired range.

## Measurement and validation

- True Range needs a prior close. The first ATR averages 14 valid true ranges. Wilder smoothing follows. The 20-session moving average and reported pips use GBPUSD's 0.0001 conversion.
- Percentile rank compares an ATR with the previous 60, 120 or 252 completed ATR observations. Equal values receive half weight. A missing nonholiday weekday breaks the chain and requires fresh warm-up.
- With an exact entry timestamp the previous completed candle must close strictly before entry. Date-only backtests use a previous New York trading-date label and the earliest configured Manila session start as an additional cutoff. Candles completed after entry are used only in the retrospective chart.
- Frozen filters keep their settings separate from the active simulator. Forward results use completed live trades entered after the rule was frozen. Historical windows you have already inspected remain retrospective.
- News and volatility cohorts use archival news-day data. Point-in-time scheduling history is unavailable, so news dates are not used as prospective ATR simulator filters.
- Reducing drawdown or improving win rate in a historical simulation does not establish that volatility caused the change. Compare expectancy, total R, trade retention and performance in later periods.

### Reference calculations on the acquired feed

The 1,020 research-period ATRs were independently recalculated using decimal arithmetic. The maximum difference from the exported ATR was less than 0.000000001 pips. These are completed, end-of-day values.

| New York trading date |     ATR (pips) |
| --------------------- | -------------: |
| 2023-01-03            | 128.9742448498 |
| 2024-03-11            |  71.9806853653 |
| 2025-10-30            |  85.5907076070 |
| 2026-12-04            |  73.8014992341 |

The [Candl Replay GBPUSD 1D replay chart](https://candlreplay.com/) showed the same OHLC and New York daily boundaries for both completed bars below. Its ATR retains the provider's Friday-close tails, while Potato Journal excludes them from its five-day series. Including those tails in a separate reference calculation reproduces the values shown in the chart at its one-decimal display precision. The tails remain excluded in Potato Journal's research data.

| New York trading date | Candl chart (pips) | Same-data reference including Friday-close tails | Potato Journal (pips) |
| --- | ---: | ---: | ---: |
| 2024-03-08 | 71.0 | 71.0429315478 | 72.3638150088 |
| 2024-03-11 | 70.8 | 70.7541507230 | 71.9806853653 |

A chart using a UTC-midnight boundary, a different quote source, or a different first-range seed can also produce different ATR values.
