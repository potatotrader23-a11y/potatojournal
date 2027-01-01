# Coast theme acceptance checklist

Review each item in GTA 6 against the supplied reference at desktop and phone widths where applicable. A checkmark means the listed controls, states and behavior were verified. The app's existing records and workflows are authoritative.

## Shell and navigation (06–08, 10–12, 39–41)

- [ ] Skip to workspace and visible keyboard focus. Potato OS brand/home, All apps, breadcrumb, Journal shortcut, current page, expanded/collapsed rail, labeled icon-only rail, phone navigation sheet and its close affordance. Browser Back/Forward and existing hash links.
- [ ] Workspace links: Overview, Journal, 5m Backtest, 15m Backtest, Combined Backtest, Analytics overview. Header Log trade and Journal Add trade.
- [ ] Search button, Ctrl/Command+K, command input, keyboard navigation and dismiss, empty “No matching commands.” Commands for all six pages, All apps, Potato Journal, Finance, Workout, Add trade, and four themes.
- [ ] Theme menu: Dark, Light, GTA 6, Space, checkmark and remembered selection. Account trigger, signed-in identity, Theme submenu, Sign out. GTA 6 Sound control, muted by default, with repeat visit and hidden-tab behavior.
- [ ] App Library tiles and their clickable areas, Journal destination, Finance and Workout preview content and All apps return. Planned features remain informational.
- [ ] Data loading placeholders, single/dual-source load failures, Retry, expired session and Sign in. Global success/error notices with close; dialogs and sheets close by their supported pointer/keyboard controls.

## Overview (01–05, 09, 39)

- [ ] Source switches Live trading and Backtesting, empty initial live dataset and historical source selection, Month, Quarter, Year, All time, custom date range, bridge Replay/Pause, keyboard slider and pointer inspection. Cumulative headline, tooltip, start value, axis/result values and empty path. Rain and storm follow selected daily result.
- [ ] Key figures, trades won, profit factor, green days, drawdown/open risk indicator. No closed trades, no open positions, no recorded dollar values, loading and unavailable data.
- [ ] Balance and open risk dialog: starting balance (USD), starting date, open risk cap; Save settings, pending, required date, service/connection errors, successful persistence and qualifying dollar estimates.
- [ ] Latest trades/backtests, All/Winners/Losers, selected row and keyboard focus, period/filter empty, loading/error, Open journal/Add trade and history links. Review dates, result, setup, timeframe, direction, pips/lots and notes where present, entry/post or backtest screenshot and full viewer, no screenshot. Existing setup tagging/error, live completion and return link where available.
- [ ] Live vs. backtests: grouped real comparisons, strategy counts and totals, no setup/categorization guidance where appropriate, All trades row, Open combined backtest.
- [ ] Day-by-day calendar: previous/next month, weekdays/week totals, selectable trade days, empty month, day totals and each real record, linked review, and Back to top.

## Shared filters and reviews (04, 09, 18, 23, 30, 33, 37, 40)

- [ ] Date range popover: All time, 1/3/6 months, This year, available years, From/Through text, previous/next month, month/year selectors, range highlighting, Apply dates, dismissal, ISO format and order validation, equal/open endpoints, and no-match ranges.
- [ ] Shared result calendars: month label and arrows, return to current month, monthly trades/wins/losses/net, open and break-even entries when relevant, empty/out-of-month and non-loggable cells, empty day log shortcut where supported. Open day review desktop/phone, its dismissal and entries/screenshots/notes, empty screenshot state, viewer close and focus return.
- [ ] Image viewer from history, review, calendar, and overview. Actual uploaded content, missing-image state and labels for entry/post chart.

## Live journal (13–18)

- [ ] Analytics, Trades with count, Calendar with review or dated Add trade. Analytics date filter; net, win rate, expectancy and drawdown; trade/open counts, live equity chart, timeline/drawdown inspection, trade strip, outcomes, streaks, profit factor, edge, recovery, weekday/hour, available MAE and strategy performance. Initial loading, no completed trades and date-filter empty.
- [ ] Trades: Strategy (all/5m/15m), Result (all/open/wins/losses/breakeven), sort (newest/oldest/best/worst), row and details trigger, desktop inline review/phone drawer, pagination, Clear filters/date range where offered, Add trade in empty state, loading, no entries/no period matches/no filter matches. Review field labels, outcomes, date/time, screenshots, notes and missing states.
- [ ] Standard log dialog from Journal and calendar: strategy, direction, London date/time, entry screenshot, file guidance, notes, Cancel/Save live trade, dirty-form Keep editing/Discard, saving, invalid fields/upload, API/network failure with draft intact, success and row/count refresh.
- [ ] Overview quick log: open/closed, strategy, setup (before retirement), date/time, buy/sell, optional lot size/stop pips, signed result pips for closed trades, derived R/USD, screenshot, notes, explanatory copy and bounds, pending, error and success. Both entry paths produce the existing stored trade shapes.
- [ ] Complete trade or Edit trade result: Win/Loss with strategy-specific rewards, calculated outcome, MAE only for wins, post-trade screenshot choose/replace, notes, Cancel/Save result, required fields, saving/error/success, result row and analytics updated. Existing edits apply to outcomes/details through this form and to setup where supported.
- [ ] Delete this live trade: confirmation, Cancel, Delete, pending/error, success and empty state. Removed record disappears from selection, calendar, totals and equity.

## 5m and 15m backtest (19–35, 40–41)

- [ ] Each timeframe: Log Backtest, Calendar, Analytics, Weekdays, Monthly Heatmap, History count. Existing reward limits +2R/+3R and −1R; preserve historical outcomes.
- [ ] Log/edit form: title, Editing badge, market and timeframe, Setup (before retirement), Backtest date, two outcome selections and helper, file picker/preview/replace/remove, PNG/JPEG/WebP up to 5 MB, Cancel, Save/Update, pending, validation/API error and success. Auto-advance date for new entries; return to History after edit in GTA 6. No destructive action to an existing screenshot before successful save.
- [ ] Analytics: date filters, performance summary, equity/scrubber/date axis/drawdown and history strip, outcome stats and edge, required win rate, sample loading, no data/filtered empty.
- [ ] Weekdays: Monday–Friday edge map, strongest/weakest expectancy, highest win rate, profitable day count, surfboard/line fill from actual data, per-day sample weight, detailed comparison, interpretation and no weekday data.
- [ ] Monthly heatmap: active/positive months, best/worst month, all years, per-month net and results, profit/loss/breakeven/no-trade legend, year totals, click active month to open calendar, no matching data.
- [ ] History: date range and All results/Wins/Losses, month groups, record and actual screenshot, open viewer, edit/delete per row, Delete all for this timeframe only, loading, filtered empty and fully empty. Delete-one and delete-all confirmations, Cancel, pending, success/error messages and refresh. Deleting the last entry and chart does not leave stale UI.

## Combined backtest and analytics overview (36–38)

- [ ] Combined Calendar/Analytics/Compare strategies/Monthly Heatmap, all date filters, same shared charts and calendars, analytics summary, 5m/15m counts and performance, outcomes, no data in range and initial loading. Combined stays read-only.
- [ ] Strategy comparison: 5m, 15m and Combined visibility controls; inspect curves and tooltip; strategy metrics with trade totals, result, expectancy, drawdown, streaks; Monthly/Annual aggregation, no matching strategy entries, month drill-down where already supported.
- [ ] Analytics overview: Live trading/Backtesting, presets/range and zero/open/error/loading states, Log trade, links to trade history/interactions and backtesting, metrics, equity, drawdown, trade strip with arrow keys and hover/focus, chart screenshot and unavailable state, monthly table and recent trades/backtests.

## Sign-in (42–44)

- [ ] Welcome back: Email, Password, Show/Hide password, Sign in/Signing in, Forgot password, Create an account; environment/setup warning; connectivity, invalid credentials, confirm-email and rate-limit messages.
- [ ] Create account: existing email/password validation and visibility, Create account/Creating account, confirmation-email notice or authenticated redirect, sign-in return and errors.
- [ ] Reset password: email, Send reset link/Sending, Sign in return, neutral successful response, rate-limit, send and connection errors. Recovery link callback forwards to existing update-password form.
- [ ] Update password: New password/Confirm password, mismatch, previous/weak password, expired reset link, Save new password/Saving, login on success. Preserve callback and session handling. GTA 6 road and sound apply to all four modes.

## Cross-cutting checks

- [ ] Kit tokens, type, all 32 supplied icon definitions, current/hover navigation fill, kit coast art, header boats/car/lighthouse, launcher islands, bridge, chart waves/fish/anchor, calendar weather, surfboards, city heatmap, and authenticator road. One visible animation scheduler, reduced motion static, keyboard and phone reflow.
- [ ] Real-data wiring, no example trades/chart images or additions of Undo/weekend rules. Confirm existing setup usage before removing the unused chooser options. Leave stored tags readable and preserved.
- [ ] Mutation feedback: win fireworks, loss rain, delete splash, row motion, plane-towed alerts, upload and success/error sounds. Trigger only after success, and pause ambient audio and motion in background. Preserve all controls and styles in Dark, Light and Space.
- [ ] Isolated test fixture coverage for zero/one/multiple same-day entries, month endpoints, out-of-range records, date changes, failed writes/deletes, selected/last entry deletion, date/chart refresh without a page reload. No writes against production.

### Intentionally unreachable code

The repository retains old Trading Accounts components, account add/edit fields and balance/risk displays, and generic unused UI primitives. No current route exposes them. Existing ES1! handling remains in the API, while the active journal renders GBPUSD only. This inventory does not reactivate archived UI.
