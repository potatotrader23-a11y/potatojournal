# Coast theme acceptance checklist

The original inventory preceded implementation. A checkmark means the listed Coast behavior was verified in the local browser or with the isolated tests. An open box identifies a combination or state that still needs a dedicated check.

## Shell and navigation (06–08, 10–12, 39–41)

- [x] Potato OS home, All apps, breadcrumb and current page. Overview, Journal, 5m Backtest, 15m Backtest, Combined Backtest and Analytics overview. Phone navigation sheet opens, lists all workspace routes and dismisses on selection.
- [ ] Complete keyboard audit of Skip to workspace, compact rail labels and focus, phone navigation close, and Back/Forward with existing hash links.
- [x] Search opens with Ctrl+K. Verified the command inventory, empty “No matching commands,” and keyboard selection into 15m Backtest. Includes commands for all six pages, All apps, Potato Journal, Finance, Workout, Add trade and four themes.
- [x] Dark, Light, GTA 6 and Space switch in the theme menu. Account identity, Theme submenu and selected option, and fixture sign-out. Coast Sound is visible in GTA 6, starts off, and toggles after a click.
- [ ] Dedicated tests for Command+K on macOS, every shortcut individually, theme and audio preference restoration, and sound output after hiding and restoring a browser tab.
- [x] App Library tiles navigate to Journal and the Finance and Workout previews. Both previews display their planned features and return to All apps.
- [ ] Data loading placeholders, single/dual-source load failures, Retry, expired session and Sign in. Global success/error notices with close; dialogs and sheets close by their supported pointer/keyboard controls.

## Overview (01–05, 09, 39)

- [x] Live trading and Backtesting source views, zero live trades, historical headline and tooltip, start and cumulative values, custom range and Replay.
- [ ] Exercise each bridge period and Pause, keyboard slider and pointer inspection across the full range, plus an actual selected day of −2R or worse to measure the lightning interval.
- [ ] Key figures, trades won, profit factor, green days, drawdown/open risk indicator. No closed trades, no open positions, no recorded dollar values, loading and unavailable data.
- [x] Balance and open risk dialog shows starting USD balance, starting date and open risk cap. Saving without a required date shows an error while preserving the entered balance.
- [ ] Balance setting persistence and dollar estimates with a populated live history, including pending and service/connection errors.
- [ ] Latest trades/backtests, All/Winners/Losers, selected row and keyboard focus, period/filter empty, loading/error, Open journal/Add trade and history links. Review dates, result, setup, timeframe, direction, pips/lots and notes where present, entry/post or backtest screenshot and full viewer, no screenshot. Existing setup tagging/error, live completion and return link where available.
- [ ] Live vs. backtests: grouped real comparisons, strategy counts and totals, no setup/categorization guidance where appropriate, All trades row, Open combined backtest.
- [ ] Day-by-day calendar: previous/next month, weekdays/week totals, selectable trade days, empty month, day totals and each real record, linked review, and Back to top.

## Shared filters and reviews (04, 09, 18, 23, 30, 33, 37, 40)

- [x] Date popover shows All time, 1/3/6 months, This year, available years, From/Through, month navigation, month/year selectors and Apply dates. A November-only range updated 15m analytics from 12 entries and +20R to 6 entries and +10R without a reload. Automated cases cover inclusive, open and leap-month endpoints.
- [ ] Dedicated browser checks for all date presets, calendar range highlighting, dismissal with an unapplied draft, ISO format and order validation, same-day and no-match ranges.
- [x] Shared result calendar shows arrows, month label, This month control, empty cells, and monthly trades/wins/losses/net. Opened a populated day on a phone-width layout, saw the entry and “No screenshots saved,” dismissed with Escape, and confirmed focus returned to that day.
- [ ] Break-even and open day variants, empty-day log actions for each type, and every screenshot, notes and focus variant on desktop and phone.
- [ ] Image viewer from history, review, calendar, and overview. Actual uploaded content, missing-image state and labels for entry/post chart.

## Live journal (13–18)

- [x] Journal opens Analytics, Trades with count, and Calendar. Verified empty live history and calendar, an open entry in Trades, and updated results after closing and editing the entry.
- [ ] Exercise each analytics metric and chart inspection with multiple completed live trades, including the initial loader, dated Add trade and date-filter empty.
- [ ] Trades: Strategy (all/5m/15m), Result (all/open/wins/losses/breakeven), sort (newest/oldest/best/worst), row and details trigger, desktop inline review/phone drawer, pagination, Clear filters/date range where offered, Add trade in empty state, loading, no entries/no period matches/no filter matches. Review field labels, outcomes, date/time, screenshots, notes and missing states.
- [x] Standard log side panel opens from Journal with strategy, direction, London date/time, entry screenshot and notes. Tested Save live trade, the new open record, updated count and entry screenshot persistence through the fixture API.
- [ ] Dedicated browser checks for dirty-form Keep editing/Discard, Cancel, dated entry from Calendar, invalid fields/upload and forced offline or server errors with draft intact.
- [ ] Overview quick log: open/closed, strategy, setup (before retirement), date/time, buy/sell, optional lot size/stop pips, signed result pips for closed trades, derived R/USD, screenshot, notes, explanatory copy and bounds, pending, error and success. Both entry paths produce the existing stored trade shapes.
- [x] Closed a 15m trade at −1R with no MAE, then edited it to +3R with MAE. Verified row and calendar refresh. Fixture API rejected invalid MAE, accepted post-trade image upload and replacement, and preserved the entry chart.
- [ ] Dedicated browser checks for 5m close, closing with a new image selected, Cancel, and all pending/error states in Complete trade and Edit result.
- [x] Confirmed deletion of the final live trade and saw the empty Trades state without reloading. Fixture API verified row and both images were gone and a repeated deletion failed safely.
- [ ] Force a live delete failure from its dialog and inspect Cancel, pending, current selection, calendar, totals and equity immediately afterward.

## 5m and 15m backtest (19–35, 40–41)

- [x] Both timeframes open Log Backtest, Calendar, Analytics, Weekdays, Monthly Heatmap and History with a count. Both keep their own +2R/+3R win and −1R loss.
- [x] Added a 5m result from the form and saw Nov 30 advance to Dec 1 without a reload. Edited the date and result, returned to History, and saw the updated entry. Fixture API verified invalid outcome and file rejection, upload, replacement and chart removal.
- [ ] Dedicated browser checks for edit Cancel, chart preview controls, each supported file format and size limit, and server failures during upload or update with the existing screenshot still intact.
- [ ] Analytics: date filters, performance summary, equity/scrubber/date axis/drawdown and history strip, outcome stats and edge, required win rate, sample loading, no data/filtered empty.
- [x] Verified both Weekdays views render the Monday–Friday surfboard comparison from recorded trades, and both heatmaps render the monthly building with stored results.
- [ ] Verify each weekday and monthly heatmap detail, all empty and break-even states, year totals, and all month-to-calendar drill-down links.
- [x] History groups rows and exposes Edit, Delete and Delete all. Tested cancellation, delete-one confirmation, delete-all confirmation, count refresh and fully empty 5m history. The 15m rows stayed intact.
- [ ] Dedicated History checks for all result filters, filtered empty, viewer content and return focus, and forced pending/server errors in the deletion dialogs.

## Combined backtest and analytics overview (36–38)

- [x] Opened the read-only Combined Calendar, Analytics, Compare strategies and Monthly Heatmap. Verified the shared chart, calendar and strategy counts render.
- [ ] Dedicated Combined checks for each filter, all metric groups, no matches and initial loading.
- [ ] Strategy comparison: 5m, 15m and Combined visibility controls; inspect curves and tooltip; strategy metrics with trade totals, result, expectancy, drawdown, streaks; Monthly/Annual aggregation, no matching strategy entries, month drill-down where already supported.
- [ ] Analytics overview: Live trading/Backtesting, presets/range and zero/open/error/loading states, Log trade, links to trade history/interactions and backtesting, metrics, equity, drawdown, trade strip with arrow keys and hover/focus, chart screenshot and unavailable state, monthly table and recent trades/backtests.

## Sign-in (42–44)

- [x] Welcome back renders the existing Email and Password fields and Show/Hide, Forgot password and Create an account controls. Fixture sign-in succeeded and opened the App Library.
- [ ] Check sign-in pending, environment warning, connectivity, invalid credentials, confirm-email and rate-limit messages separately.
- [ ] Create account: existing email/password validation and visibility, Create account/Creating account, confirmation-email notice or authenticated redirect, sign-in return and errors.
- [ ] Reset password: email, Send reset link/Sending, Sign in return, neutral successful response, rate-limit, send and connection errors. Recovery link callback forwards to existing update-password form.
- [ ] Update password: New password/Confirm password, mismatch, previous/weak password, expired reset link, Save new password/Saving, login on success. Preserve callback and session handling. GTA 6 road and sound apply to all four modes.

## Cross-cutting checks

- [x] Verified Coast scenes and page reflow in the desktop and phone browser. The kit's 32 icon definitions are present. Automated test confirms the shared scheduler pauses offscreen, when hidden, and outside GTA 6, and draws a static reduced-motion frame.
- [ ] Measure 60 fps on a laptop, spot-check contrast at 4.5:1 on imagery, and exercise all reduced-motion transitions and navigation hover states in the browser.
- [x] Read-only audit found 333 saved backtests, zero live trades and zero uses of the five setup labels slated for retirement. They are hidden in GTA 6. Existing stored tags stay readable. No mock trades, screenshots, Undo action or weekend rule entered the app.
- [x] Verified toast and result updates after successful mutations, error feedback on invalid balance, and Sound controls visible only in GTA 6. Dark, Light and Space retained their theme palettes and their visible shell controls in the browser checks.
- [ ] Verify every fireworks, rain, splash, row highlight and sound cue individually in the browser, including audio balance on a real device and resuming after a hidden tab.
- [x] Used isolated data for all writes and deletions. Tests cover zero, one and multiple same-day entries, month endpoints, out-of-range rows, date changes, invalid writes, missing-row deletes, screenshot lifecycle and deleting the final live entry.
- [ ] Verify a failed database write/delete and retry in the browser. Run a full side-by-side pass for all 44 mockup states at both widths, including the separate chart viewer and real auth error responses.

### Intentionally unreachable code

The repository retains old Trading Accounts components, account add/edit fields and balance/risk displays, and generic unused UI primitives. No current route exposes them. Existing ES1! handling remains in the API, while the active journal renders GBPUSD only. This inventory does not reactivate archived UI.

## Mockup differences

- **Live editing.** The existing Edit result panel updates the outcome, notes, MAE and post-trade screenshot. Editing original entry fields or removing a saved post-trade screenshot would expand the existing API.
- **Destructive actions.** Delete all remains specific to one backtest timeframe. Deleted entries are permanent, so the plane-towed notice has no Undo. Date validation still follows the app's rules, including its existing treatment of weekends.
- **Data and calculations.** The bridge and charts use the app's recorded equity and drawdown calculations, and Live vs. backtests keeps the existing per-trade comparison. Saved screenshots replace the mockup's drawings. Entries without screenshots show an empty state. Date presets, reviews, pagination and independent calendar month navigation follow the existing screens.
- **Navigation and sign-in.** The shell retains the existing logo, compact rail, phone drawer and command palette. Finance and Workout remain previews. The sign-in road also covers the existing update-password mode. Authentication rules and email delivery still come from the existing service.
- **Controls and art.** Available controls use the kit's icons where they fit. Some supplied icons represent controls the app lacks, such as Undo. The scenery adapts to the existing charts, forms and phone layouts, so those layouts differ from the prototype's fixed compositions.

## Verification notes

- Reviewed all 44 supplied reference images before editing the app. Checked the final primary pages and tabs at 1440px and 390px, plus the Overview shell at 360px. Tested live zero states and mutations without using the production account for writes.
- Type checking, lint for changed code, 12 tests with the isolated API fixture enabled, and the production build passed. Repository-wide lint reports 19 existing findings in shared UI components and the mobile hook.
- The implementation and kit are committed on `coast-theme`. No merge or deployment was made.
