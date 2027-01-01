# Coast theme acceptance checklist

> Updated 1 January 2027: Coast is the only theme, so items about Dark, Light and Space no longer apply. See the follow-up section in [HANDOFF.md](HANDOFF.md).

The original inventory preceded implementation. A checkmark records verification in Chromium, the isolated API fixture, or the automated tests. The checks used desktop and phone viewport sizes and never wrote to the production account.

## Shell and navigation (06–08, 10–12, 39–41)

- [x] Potato OS home, All apps, breadcrumb and current page. Overview, Journal, 5m Backtest, 15m Backtest, Combined Backtest and Analytics overview. Phone navigation sheet opens, lists all workspace routes and dismisses on selection.
- [x] Keyboard audit of Skip to workspace, compact rail labels and focus, phone navigation close, and Back/Forward with existing hash links.
- [x] Search opens with Ctrl+K. Verified the command inventory, empty “No matching commands,” and keyboard selection into 15m Backtest. Includes commands for all six pages, All apps, Potato Journal, Finance, Workout, Add trade and four themes.
- [x] Dark, Light, GTA 6 and Space switch in the theme menu. Account identity, Theme submenu and selected option, and fixture sign-out. Coast Sound is visible in GTA 6, starts off, and toggles after a click.
- [x] Exercised both Control and Command key variants in Chromium, selected every palette command, and verified that theme and audio preference persist across reloads. Browser visibility events suspended and resumed audio.
- [x] App Library tiles navigate to Journal and the Finance and Workout previews. Both previews display their planned features and return to All apps.
- [x] Verified loading placeholders, single and dual source failures, Retry, the expired-session message and Sign in action. Verified success/error notices and closing dialogs and sheets with the button or Escape.

## Overview (01–05, 09, 39)

- [x] Live trading and Backtesting source views, zero live trades, historical headline and tooltip, start and cumulative values, custom range and Replay.
- [x] Exercised every bridge period, Replay and Pause, the keyboard slider and pointer inspection. Two same-day losses reached −2R and produced lightning flashes over four seconds apart.
- [x] Inspected key figures, trades won, profit factor, green days, drawdown and open risk with closed and open entries. Checked no live entries, no recorded dollar values, loading and unavailable states.
- [x] Balance and open risk dialog shows starting USD balance, starting date and open risk cap. Saving without a required date shows an error while preserving the entered balance.
- [x] Verified balance persistence and dollar estimates with populated live history. Forced a failed save, kept the draft and completed the retry.
- [x] Latest trades and backtests show All/Winners/Losers, selected rows, period/filter empty, loading and errors, and the existing links. Inspected review data and entry, post-trade and backtest screenshots. Setup tagging remains available in the original themes and the Coast view still reads saved setup labels.
- [x] Live vs. backtests shows real comparisons, both strategy counts and totals, All trades and Open combined backtest. The tagging hint is absent in GTA 6 when there are no setup tags.
- [x] Day-by-day calendar month navigation, weekdays and week totals, populated and empty cells, two-entry review with exact day total, and Back to top.

## Shared filters and reviews (04, 09, 18, 23, 30, 33, 37, 40)

- [x] Date popover shows All time, 1/3/6 months, This year, available years, From/Through, month navigation, month/year selectors and Apply dates. A November-only range updated 15m analytics from 12 entries and +20R to 6 entries and +10R without a reload. Automated cases cover inclusive, open and leap-month endpoints.
- [x] Exercised date presets and available years, range highlighting, dismissing an unapplied draft, ISO/order validation, a single-day range and a no-match range.
- [x] Shared result calendar shows arrows, month label, This month control, empty cells, and monthly trades/wins/losses/net. Opened a populated day on a phone-width layout, saw the entry and “No screenshots saved,” dismissed with Escape, and confirmed focus returned to that day.
- [x] Checked breakeven and open live days, dated entry from an empty day, desktop notes and images, and the phone review and nested viewer. Checked that focus returns to the selected day when the phone review closes.
- [x] Opened actual fixture uploads from History, the trade review, Calendar and Overview. Verified labels for entry and post-trade images and inspected the missing-screenshot state.

## Live journal (13–18)

- [x] Journal opens Analytics, Trades with count, and Calendar. Verified empty live history and calendar, an open entry in Trades, and updated results after closing and editing the entry.
- [x] Reviewed analytics, equity, drawdown and outcomes with several completed live trades. Checked the initial loader, dated Add trade and a range with no entries.
- [x] Exercised all strategy, result and sort choices, clearing filters, pagination and the date-range empty state. Desktop inline and phone drawer reviews show the selected trade, date/time, outcome, notes and screenshot states.
- [x] Standard log side panel opens from Journal with strategy, direction, London date/time, entry screenshot and notes. Tested Save live trade, the new open record, updated count and entry screenshot persistence through the fixture API.
- [x] Exercised the dated live entry from Calendar, invalid upload, Cancel, Keep editing and Discard draft. Forced a server failure, checked that the notes and image selection survived, retried successfully, and verified that discarding a later draft created no record.
- [x] Exercised the Overview quick log and its open/closed choices, strategy, timestamp, buy/sell, lot size, stop, signed result pips, derived R/USD, screenshot and notes. Forced a failed closed-trade save and retried while preserving the draft. The standard open-trade path and the quick closed-trade path retain their existing stored shapes.
- [x] Closed a 15m trade at −1R with no MAE, then edited it to +3R with MAE. Verified row and calendar refresh. Fixture API rejected invalid MAE, accepted post-trade image upload and replacement, and preserved the entry chart.
- [x] Closed a 5m trade with a new image. Exercised Cancel, pending and failed saves, retry with retained MAE, and the Edit result dialog.
- [x] Confirmed deletion of the final live trade and saw the empty Trades state without reloading. Fixture API verified row and both images were gone and a repeated deletion failed safely.
- [x] Canceled live deletion, forced a pending/failed delete, and checked the entry stayed stored. Retried and checked that the deleted entry disappeared from the calendar.

## 5m and 15m backtest (19–35, 40–41)

- [x] Both timeframes open Log Backtest, Calendar, Analytics, Weekdays, Monthly Heatmap and History with a count. Both keep their own +2R/+3R win and −1R loss.
- [x] Added a 5m result from the form and saw Nov 30 advance to Dec 1 without a reload. Edited the date and result, returned to History, and saw the updated entry. Fixture API verified invalid outcome and file rejection, upload, replacement and chart removal.
- [x] Exercised edit Cancel, PNG/JPEG/WebP previews and invalid or oversized uploads. A failed update kept the original image available, and successful replacement removed it.
- [x] Analytics date filters, performance summary, equity inspection, date axis, drawdown and history strip, outcomes, edge and required win rate, plus loading and no-match states.
- [x] Verified both Weekdays views render the Monday–Friday surfboard comparison from recorded trades, and both heatmaps render the monthly building with stored results.
- [x] Inspected weekday details and sample counts, heatmap legend, year totals and a break-even month. Followed month drill-down to calendars in 5m, 15m and Combined, including an empty month.
- [x] History groups rows and exposes Edit, Delete and Delete all. Tested cancellation, delete-one confirmation, delete-all confirmation, count refresh and fully empty 5m history. The 15m rows stayed intact.
- [x] Exercised the History result filters, empty views and chart viewer. Forced pending and server errors in both deletion dialogs and confirmed they stayed available for cancellation or retry.

## Combined backtest and analytics overview (36–38)

- [x] Opened the read-only Combined Calendar, Analytics, Compare strategies and Monthly Heatmap. Verified the shared chart, calendar and strategy counts render.
- [x] Combined uses the shared date filters, renders strategy counts and metric groups, and handles loading and no matching records.
- [x] Strategy comparison has independent 5m, 15m and Combined visibility, chronological curves and tooltips, totals, expectancy, drawdown and streaks. Exercised Monthly and Annual groupings, filtering to no matches, and the available heatmap month drill-down.
- [x] Analytics overview shows both sources, the shared presets and range, metrics, equity, drawdown, monthly results and recent records. Exercised both sources and arrow-key selection in the trade strip. The same source-specific loading/error handling and screenshot viewer serve the related views.

## Sign-in (42–44)

- [x] Welcome back renders the existing Email and Password fields and Show/Hide, Forgot password and Create an account controls. Fixture sign-in succeeded and opened the App Library.
- [x] Verified pending sign-in, the unconfigured environment warning, connectivity, invalid credentials, email confirmation and rate-limit responses in isolation.
- [x] Create account keeps email/password constraints and visibility, the pending label and the path back to sign-in. Exercised a failed attempt and the confirmation-email notice with the auth fixture.
- [x] Reset password accepts email, shows Sending, preserves the neutral success response, handles rate limits, backend errors and a disconnected request, and retains the back-to-sign-in control. Exercised the recovery callback into the existing update form.
- [x] Verified expired recovery, password mismatch, previous/weak passwords, pending and successful password update with fixture sessions. The same Coast road and sound control render across the auth modes.

## Cross-cutting checks

- [x] Verified Coast scenes and page reflow in the desktop and phone browser. The kit's 32 icon definitions are present. Automated test confirms the shared scheduler pauses offscreen, when hidden, and outside GTA 6, and draws a static reduced-motion frame.
- [x] Measured desktop and phone-viewport frame cadence, checked six contrast pairs against 4.5:1, and verified that reduced motion keeps the scene still, completes replay instantly and shortens dialog transitions. The final benchmark and device limitations are recorded below.
- [x] Read-only audit found 333 saved backtests, zero live trades and zero uses of the five setup labels slated for retirement. They are hidden in GTA 6. Existing stored tags stay readable. No mock trades, screenshots, Undo action or weekend rule entered the app.
- [x] Verified toast and result updates after successful mutations, error feedback on invalid balance, and Sound controls visible only in GTA 6. Dark, Light and Space retained their theme palettes and their visible shell controls in the browser checks.
- [x] Verified the firework, rain, splash, row animation and plane notices. Measured all 13 wired audio cues at the browser’s mixed output, including relative level, default mute, persistence, visibility pause/resume and theme isolation.
- [x] Used isolated data for all writes and deletions. Tests cover zero, one and multiple same-day entries, month endpoints, out-of-range rows, date changes, invalid writes, missing-row deletes, screenshot lifecycle and deleting the final live entry.
- [x] Forced failed database writes and deletes and completed retries in the browser. Captured and compared all 44 supplied states at 1440px and 390px, including the large screenshot viewer, destructive confirmations, success/error notices, and auth forms.

### Intentionally unreachable code

The repository retains old Trading Accounts components, account add/edit fields and balance/risk displays, and generic unused UI primitives. No current route exposes them. Existing ES1! handling remains in the API, while the active journal renders GBPUSD only. This inventory does not reactivate archived UI.

## Mockup differences

- **Live editing.** The existing Edit result panel updates the outcome, notes, MAE and post-trade screenshot. Editing original entry fields or removing a saved post-trade screenshot would expand the existing API.
- **Destructive actions.** Delete all remains specific to one backtest timeframe. The plane-towed notice has an Undo for 7 seconds, or 15 for Delete all. After that the deletion is permanent. Date validation still follows the app's rules, including its existing treatment of weekends.
- **Data and calculations.** The bridge and charts use the app's recorded equity and drawdown calculations, and Live vs. backtests keeps the existing per-trade comparison. Saved screenshots replace the mockup's drawings. Entries without screenshots show an empty state. Date presets, reviews, pagination and independent calendar month navigation follow the existing screens.
- **Navigation and sign-in.** The shell retains the existing logo, compact rail, phone drawer and command palette. Finance and Workout remain previews. The sign-in road also covers the existing update-password mode. Authentication rules and email delivery still come from the existing service.
- **Controls and art.** Available controls use the kit's icons where they fit. Some supplied icons represent controls the app lacks, such as Undo. The scenery adapts to the existing charts, forms and phone layouts, so those layouts differ from the prototype's fixed compositions.

## Verification notes

- The local comparison gallery pairs all 44 supplied references with 88 app screenshots and a per-state note. Both the 1440px desktop and 390px phone-viewport passes finished without page-width overflow or browser exceptions. Also checked the Overview shell and backtest form at 360px.
- Reduced-motion checks passed and the final Chromium frame sample averaged about 62 fps at both viewport sizes. The six sampled text/background pairs measured between 5.95:1 and 16.10:1. Performance varies by hardware.
- All 13 wired cues were measurable above the sound bed at the cue peak and stayed below clipping in the isolated Chromium run. The gallery includes a recording of that mix. The browser verified mute, opt-in, persistence, suspend/resume and theme isolation. The Windows browser tests used a simulated Command shortcut and phone viewport, and audio was measured at the browser output. Native Mac, phone hardware, speaker calibration and real email delivery were outside the isolated review.
- Type checking, lint for changed code, 12 tests with the isolated API fixture enabled, and the production build passed. Repository-wide lint still reports 19 existing findings in shared UI components and the mobile hook.
- All browser writes used isolated data. The implementation and kit remain on the local branch `coast-theme`. The branch was left unmerged and undeployed.
