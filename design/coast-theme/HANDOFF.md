# Coast theme developer handoff

## Follow-up pass, 1 January 2027

This section replaces anything below that disagrees with it.

**Coast is now the only theme.** The Theme menu, the account submenu, the search commands, the Space palette and `lib/workspace-theme.ts` are gone. `app/layout.tsx` sets `data-theme="gta-6"` on the server, so there is no flash of another palette, and an old saved choice is ignored. The `data-theme` selectors stay, so a second theme could be added later. The five Setup names no longer appear on any screen. Their definitions in `lib/causeway.ts` and the database check are untouched.

**New files**

| File | What it does |
| --- | --- |
| `app/coast/deep.tsx` | The sea below the shoreline, drawn behind every journal page: light rays, fish that avoid the pointer, a manta ray or turtle, jellyfish further down, and a reef at the end of the page. |
| `app/coast/tide.tsx` | The sidebar scene. `berths` maps each page to the vehicle that waits on the water. |
| `app/coast/sunrise.tsx` | Winning days in both calendar layouts, drawn on one canvas behind the cells: a sun that rises, turning rays, waves, and more sparkles from +3R. CSS shows a plain version until it is ready. |
| `app/coast/motion.tsx` | `CoastCount` counts a number up to its value. `useCoastReveal` marks sections as they scroll into view. |

**Changed**

- Rain is drawn in `engine.mjs` in three depths with wind, ripples, curtains, mist and storm cloud. A −1R day is rain. From −2R it is a storm with forked lightning at least 4.8 seconds apart. Saving a loss plays a full-page version.
- The bridge has an airship showing the running total, waterfront traffic, a lit trail behind the car, sparks on winning days and fireworks at new equity highs. Replay runs for 2 to 6 seconds depending on the number of days.
- Each icon has its own movement on hover, on focus and while its page is open. See the end of `coast.css`.
- The weekday chart, app skyline, key figures, latest entries and comparison chart are closer to the mockup.

**Fixed**

- Winning bars in Trade history were lavender because the style looked for `win` and the component emits `profit`.
- The heatmap legend did not match the colours of the months.
- The selected source on Analytics overview was clipped.
- On phones, the bridge label was cut off and Delete was off screen in History.
- `useCoastWater` was removed. Its loops are CSS animations now, which costs less and no longer jumps.

**Checked on sample data only:** types, lint for `app`, `lib` and `tests`, all 12 tests, a production build, add, close, edit and delete in the browser, 390px without sideways scroll, and no movement with reduced motion. About 60 frames per second in headless Chromium. Real phones and Safari are still untested.

**Removed at the owner's request:** the wave that washed over the screen on page changes, and the flicker on the selected sidebar item. Do not add them back.

## Second follow-up, 2 January 2027: seven additions

On `coast-theme`. Not on `main` until the owner approves it.

| Feature | How it works | Main files |
| --- | --- | --- |
| Opens on the latest results | Every calendar opens on the newest month with an entry. Overview ignores a remembered Live trading choice while there are no live trades and backtests exist, until it is picked again during that visit. | `app/trading-dashboard.tsx` (`latestMonth`, `remembered`) |
| Undo | A delete hides the entry and waits 7 seconds (15 for Delete all) before the request is sent. Undo cancels it, so nothing has to be rebuilt. Saving, signing out and leaving the page send waiting deletes first. A refused delete puts the entry back. | `lib/deferred-delete.ts`, `coastDelete` in `app/coast/feedback.tsx` |
| Backup | Account menu or search, Download backup. One CSV with every backtest and live trade. Screenshots are listed as Yes or No, not included. It refuses while the journal is loading or a source failed. | `lib/backup.ts` |
| Install | Web manifest and icons. The account menu shows Install app when the browser offers it, and the Share steps on iPhone and iPad. There is no offline mode. | `app/manifest.ts`, `app/coast/install.ts`, `public/app-icon-*.png` |
| London sky | Sky, sea, sun, moon, clouds and darkness follow the London clock. An inline script paints the first frame, so there is no flash. The menu also has Always sunset. | `lib/coast-sky.ts`, `app/coast/sky.ts` |
| Full or Calm effects | Calm draws each scene once and nothing moves by itself. Saved per browser. | `app/coast/settings.tsx`, `coastStill` in `app/coast/clock.ts` |
| Milestones | Fireworks and a notice the first time a total passes each 50R, for backtesting and live trading separately. Flags mark them on the bridge. Totals already reached before the first visit are not celebrated. | `lib/milestones.ts`, `app/coast/milestones.tsx` |

`coastSkyAt` and `paintCoast` are turned into text for the inline script. Keep them free of imports and outside names.

**Also fixed:** the sun and moon stay round in stretched scenes (`keepRound`), page headings and the sign-in heading have a shade behind the text, and the bridge label on phones has its own background.

**Checked on sample data only:** types, lint, all 20 tests, a production build, undo for one, several, all and live entries, a refused delete, saving and leaving during the wait, the backup contents, install on desktop and the iPhone steps, milestones on save and in Replay, calm mode, reduced motion, eight widths from 360 to 1920, and text contrast at seven times of day on desktop and phone. About 52 to 61 frames per second in headless Chromium. Real phones and Safari are still untested.

## Potato Finance, 2 January 2027

On `coast-theme`. Not on `main` until the owner approves it. **Run `supabase/finance/20270102090000_finance.sql` on the `potato-finance` Supabase project before publishing**, or Finance opens with a load error. Never run it on the journal's database.

**Its own database.** The journal's database was out of reach, so the owner asked for a new one. Nobody signs in to it. `lib/finance-db.ts` makes a 256-bit key on a person's first save, keeps it in their Potato OS account as `financeKey`, and sends it from the server with every request. The database stores only the hash of the key and shows rows only to its holder. The project address and publishable key are public by design and can be replaced with `FINANCE_SUPABASE_URL` and `FINANCE_SUPABASE_PUBLISHABLE_KEY`. Losing `financeKey` means losing access to the entries, so never clear it from the account.

**Passcode, now optional.** Without one, being signed in is enough. Add a passcode or Change passcode is in the account menu while Finance is open. When there is one, it is six numbers, asked each time the page is loaded, or after five minutes in the background. The database checks it, not the browser. A right one returns a token for twelve hours, kept in the page's memory, and no row can be read or changed without it. Five misses are free, then the wait doubles up to an hour. To reset or switch off one, delete its row in `finance_passcodes`. The entries stay. The rule is in `supabase/finance/20270102190000_optional_passcode.sql`, which has to run on potato-finance before the app that expects it. **Never write a real passcode in this repository. It is public.** See `app/finance-passcode.tsx` and `app/api/finance/passcode`.

The project is on the free plan, which pauses after a week without use. Opening Potato OS reads Finance ahead, so normal use keeps it awake. A paused project can be resumed from its dashboard.

One screen, by request: the owner has no fixed income, is paying off debt and is easily overwhelmed by buttons. Keep it to one number, two lists and one Add button.

- **The number** is money in, plus what was left from earlier months, minus everything that went out and everything still to pay this month. Ticking a bill or making a planned payment does not change it. A month that ended short starts the next one at zero.
- **Debts** show what is left and the month they end, from the planned payment or the average paid over three months. Interest only moves the date. It is never added to the balance, and the form says so.
- **Bills and subscriptions** are ticked when paid and come back each month.
- **Trends and history** stay closed until opened: six months in and out, where a month went, a pay-more slider, and every entry.

| File | What it does |
| --- | --- |
| `lib/finance.ts` | All the sums, added in centavos. |
| `lib/finance-rows.ts` | Checks what is saved. Used by the form and the server. |
| `lib/finance-store.ts` | Shows a change at once, saves it in order, and puts it back if the server refuses. |
| `app/api/finance` | Loads everything, and saves or removes one item. Ids come from the browser, so a repeated save is never doubled. |
| `app/finance.tsx`, `app/finance.css` | The screen. |

Amounts are in Philippine pesos and days follow the device clock. Download backup gives the Finance file while Finance is open.

**Checked on sample data only:** 33 tests, 52 checks of the table rules on a throwaway Postgres (without both the key and the passcode nothing can be read or changed), 27 checks of the passcode screen, failed and offline saves, Undo, double taps, the same bill paid on two devices, seven widths from 320 to 1920, contrast at seven times of day, calm mode and reduced motion.

## Journal review, 2 January 2027

Journal has a fourth tab, **Review**, for four things the owner asked for. They share one tab on purpose, to keep the journal calm.

- **Weekly recap.** The week in R, the best trade and one thing to work on. It moves to the new week every Sunday, London date. A week without live trades shows the backtests saved in it. The one thing comes from fixed rules in `lib/review.ts`, in order of cost: trades off plan, a weak strategy, losses without notes, unanswered trades.
- **Did I follow my plan?** One Yes or No when a trade is closed or edited. Never required.
- **Losing streak.** The current run of losses against the runs in the backtests of the same strategy.
- **Live against backtest.** After 20 closed trades, whether the average is within two standard errors of the backtests, for the same mix of 5m and 15m.

`ReviewNotice` shows one line on Overview and Journal when there are three losses in a row, or the recap on Sunday and Monday until it is read.

The plan answer is stored as the last line of a trade's notes ("Followed my plan: Yes"), because the journal's database could not be changed. `lib/plan.ts` adds and removes that line, and the app never shows it. If a column is added later, move the answers there first.

**Checked on sample data only:** nine hand-worked tests of the sums, and 20 browser checks of saving, editing, the quick form, the notice, the backup and three phone and tablet widths.

---

Reviewed branch `coast-theme` at `b31b864` before this handoff. The feature branch starts from `bb7d5cc`, the existing Potato OS journal. The Coast experience is selected through **GTA 6** in the current theme menu. The branch is for review and remains unmerged. Only this branch is excluded from automatic Git deployments in [vercel.json][vercel], and Vercel production tracks `main`.

The source of acceptance is [CHECKLIST.md](CHECKLIST.md). The supplied brief is [PROMPT.md](PROMPT.md), with 44 files in [screenshots](screenshots/) and the original prototype and sound/animation code in [source](source/).

## 1. Done

The rows below match all 54 checked entries in checklist order. Commit numbers point to implementation or follow-up fixes. Some rows verify functionality inherited from `bb7d5cc`, such as auth and trade calculations. Those rows identify where Coast integrates with it. The original inventory is in `3d738e3`, the automated regression tests and first evidence are in `4d55d15`, and the full browser acceptance record is in `c93e007`.

### Shell and navigation

| # | Finished checklist item | Commits | Main files |
| --- | --- | --- | --- |
| 01 | Potato OS home, All apps, breadcrumbs, current page, six workspace routes, and phone navigation open/select/dismiss | `a47973e`, `09c5637` | [Dashboard][dashboard], [App Library][library], [Coast styles][styles] |
| 02 | Skip to workspace, visible focus, compact rail labels, phone drawer close, browser Back/Forward and hash links | `bb7d5cc`, `a47973e`, `c93e007` | [Dashboard][dashboard], [Coast styles][styles] |
| 03 | Ctrl+K search, empty results, keyboard selection, and commands for pages, apps, Add trade and themes | `bb7d5cc`, `a47973e`, `c93e007` | [Dashboard][dashboard] |
| 04 | Four theme choices, account identity and submenu, fixture sign-out, and GTA 6 Sound control off initially | `a47973e`, `c9ed6b6` | [Dashboard][dashboard], [Theme tokens][tokens], [Sound][sound] |
| 05 | Control and simulated Command shortcuts, all palette actions, persisted theme and sound settings, and pause/resume on tab visibility changes | `a47973e`, `c9ed6b6`, `c93e007` | [Dashboard][dashboard], [Sound][sound], [Animation clock][clock] |
| 06 | App Library tiles open Journal and the Finance and Workout previews, which retain their planned features and All apps return | `09c5637` | [App Library][library], [Islands][island], [Scenery][art] |
| 07 | Loading, one- and two-source failures, Retry, expired-session Sign in, closeable success/error notices, and keyboard/pointer dismissal | `bb7d5cc`, `66c9739`, `c93e007` | [Dashboard][dashboard], [Feedback][feedback], [Toast][toast] |

### Overview

| # | Finished checklist item | Commits | Main files |
| --- | --- | --- | --- |
| 08 | Live and Backtesting views, zero-live state, headline, tooltip, starting and cumulative values, custom range and Replay | `9d5d89e`, `5ba9174` | [Overview dashboard][causeway], [Bridge][bridge], [Date filter][date] |
| 09 | All bridge periods, Replay/Pause, pointer and keyboard inspection, and measured lightning cadence on a −2R day | `9d5d89e`, `a91e3bf`, `c93e007` | [Overview dashboard][causeway], [Bridge][bridge], [Scene wrapper][life], [Scene engine][engine] |
| 10 | Win figures, profit factor, green days, drawdown/open risk, closed/open/empty data, missing recorded USD, loading and unavailable states | `bb7d5cc`, `9d5d89e`, `c93e007` | [Overview dashboard][causeway], [Existing calculations][causeway-lib] |
| 11 | Balance/risk dialog fields and required-date error with the draft retained | `66c9739`, `c93e007` | [Overview forms][forms], [Coast styles][styles] |
| 12 | Balance persistence, USD estimates with qualifying live results, forced failure and successful retry | `bb7d5cc`, `66c9739`, `c93e007` | [Overview forms][forms], [Overview dashboard][causeway], [Existing calculations][causeway-lib] |
| 13 | Latest records, All/Winners/Losers, selected detail, empty/loading/error views, links, screenshot review and legacy setup read behavior | `9d5d89e`, `5ba9174`, `66c9739`, `4d55d15` | [Overview dashboard][causeway], [Dashboard][dashboard], [Coast styles][styles] |
| 14 | Live vs. backtests comparison, strategy counts/totals, All trades, Combined link and conditional tagging hint | `9d5d89e`, `66c9739` | [Overview dashboard][causeway], [Coast styles][styles] |
| 15 | Day-by-day months, weekday/week totals, empty and populated cells, multiple-record review, day total and Back to top | `5ba9174`, `c93e007` | [Overview dashboard][causeway], [Calendar weather][weather] |

### Shared filters and reviews

| # | Finished checklist item | Commits | Main files |
| --- | --- | --- | --- |
| 16 | Date popover presets, year/date controls and Apply dates, with no-reload results and inclusive/open/leap-month coverage | `5ba9174`, `4d55d15` | [Date filter][date], [Dashboard][dashboard], [Workflow tests][flows-test], [Analytics tests][analytics-test] |
| 17 | Presets and years, range highlights, dismissing a draft, ISO/date-order validation, single-day and no-match ranges | `bb7d5cc`, `5ba9174`, `c93e007` | [Date filter][date], [Coast styles][styles] |
| 18 | Shared calendar navigation, current month, totals, empty cells, phone day review, missing image, Escape and focus return | `5ba9174`, `c93e007` | [Dashboard][dashboard], [Calendar weather][weather] |
| 19 | Breakeven and open live days, dated empty-day log, desktop notes/images, phone nested viewer and focus return | `5ba9174`, `66c9739`, `c93e007` | [Dashboard][dashboard], [Calendar weather][weather] |
| 20 | Uploaded images in the viewer from History, trade review, Calendar and Overview, including accessible labels and missing-image states | `5ba9174`, `66c9739`, `4d55d15` | [Dashboard][dashboard], [Overview dashboard][causeway], [Upload preview][upload] |

### Live journal

| # | Finished checklist item | Commits | Main files |
| --- | --- | --- | --- |
| 21 | Analytics, Trades count, Calendar, empty history, an open entry and updated results after closing or editing | `0db5672`, `5ba9174`, `66c9739` | [Dashboard][dashboard], [Equity and drawdown][equity] |
| 22 | Analytics, equity, drawdown and outcomes with completed trades, initial loader, dated Add trade and empty range | `0db5672`, `5ba9174`, `c93e007` | [Dashboard][dashboard], [Equity and drawdown][equity], [Date filter][date] |
| 23 | Strategy/result/sort filters, clearing filters, pagination, empty date range and desktop/phone trade review | `bb7d5cc`, `5ba9174`, `c93e007` | [Dashboard][dashboard], [Coast styles][styles] |
| 24 | Standard log sheet with London date/time, strategy, direction, entry screenshot and notes, saved open trade and updated counts | `66c9739`, `4d55d15`, `a91e3bf` | [Dashboard][dashboard], [Upload preview][upload], [Workflow tests][flows-test] |
| 25 | Dated entry from Calendar, invalid file, Cancel, Keep editing, Discard draft, failed save with preserved draft, successful retry and no record on discard | `5ba9174`, `66c9739`, `c93e007` | [Dashboard][dashboard], [Upload preview][upload], [Review backend][fixture] |
| 26 | Overview quick log with open/closed modes, trade inputs and derived R/USD, screenshot, notes, failure and retry | `66c9739`, `c93e007` | [Overview forms][forms], [Existing calculations][causeway-lib], [Review backend][fixture] |
| 27 | 15m loss without MAE, edit to +3R with MAE, row/calendar refresh, invalid MAE rejection, and exit-image upload/replacement retaining the entry image | `66c9739`, `4d55d15` | [Dashboard][dashboard], [Upload preview][upload], [Workflow tests][flows-test] |
| 28 | 5m close with new image, Cancel, pending and failed save, retry with retained MAE and Edit result dialog | `66c9739`, `a91e3bf`, `c93e007` | [Dashboard][dashboard], [Coast styles][styles], [Review backend][fixture] |
| 29 | Final live deletion, empty Trades without reload, both images removed and repeated delete rejected safely | `66c9739`, `4d55d15` | [Dashboard][dashboard], [Feedback][feedback], [Workflow tests][flows-test] |
| 30 | Canceled live deletion, pending/error state without row loss, retry and calendar removal | `66c9739`, `a91e3bf`, `c93e007` | [Dashboard][dashboard], [Feedback][feedback], [Review backend][fixture] |

### 5m and 15m backtest

| # | Finished checklist item | Commits | Main files |
| --- | --- | --- | --- |
| 31 | Log, Calendar, Analytics, Weekdays, Monthly Heatmap and counted History for each strategy, with +2R or +3R wins and −1R losses | `0db5672`, `5ba9174`, `7dec716`, `66c9739` | [Dashboard][dashboard], [Coast styles][styles] |
| 32 | Save and advance across a month boundary, edit and return to History, result/file validation, chart upload, replacement and removal | `66c9739`, `4d55d15` | [Dashboard][dashboard], [Upload preview][upload], [Workflow tests][flows-test] |
| 33 | Edit Cancel, PNG/JPEG/WebP previews, invalid/oversized uploads, failed update retaining the saved chart and successful replacement | `66c9739`, `a91e3bf`, `c93e007` | [Dashboard][dashboard], [Coast styles][styles], [Review backend][fixture] |
| 34 | Analytics filters, metrics, equity inspection, date axis, drawdown, history strip, outcomes, edge, required win rate, loading and no matches | `0db5672`, `5ba9174`, `c93e007` | [Dashboard][dashboard], [Equity and drawdown][equity], [Analytics view][analytics], [Date filter][date] |
| 35 | Both weekday surfboard comparisons and monthly buildings driven by stored results | `7dec716` | [Dashboard][dashboard], [Research art][research], [Coast styles][styles] |
| 36 | Weekday and sample details, heatmap legend/year totals, breakeven month, month drill-down and empty month | `7dec716`, `c93e007` | [Dashboard][dashboard], [Research art][research] |
| 37 | Grouped History, per-row Edit/Delete, scoped Delete all, cancellation, count refresh and empty 5m history with 15m intact | `66c9739`, `4d55d15` | [Dashboard][dashboard], [Feedback][feedback], [Workflow tests][flows-test] |
| 38 | History result filters, empty states, viewer and pending/server errors in both deletion dialogs | `66c9739`, `a91e3bf`, `c93e007` | [Dashboard][dashboard], [Coast styles][styles], [Review backend][fixture] |

### Combined backtest and Analytics overview

| # | Finished checklist item | Commits | Main files |
| --- | --- | --- | --- |
| 39 | Read-only Combined Calendar, Analytics, Compare strategies and Monthly Heatmap, shared charts and calendar and both strategy counts | `0db5672`, `5ba9174`, `7dec716` | [Dashboard][dashboard], [Equity and drawdown][equity], [Research art][research] |
| 40 | Combined date filters, counts and metric groups, loading and no matching records | `0db5672`, `5ba9174`, `c93e007` | [Dashboard][dashboard], [Date filter][date] |
| 41 | Three comparison toggles, chronological curves/tooltips, totals, expectancy, drawdown and streaks, Monthly/Annual grouping, empty filter and heatmap drill-down | `bb7d5cc`, `7dec716`, `c93e007` | [Dashboard][dashboard], [Analytics calculations][analytics-lib] |
| 42 | Analytics overview live and backtest sources, date controls, metrics and charts, monthly/recent rows, keyboard trade strip and shared errors/viewer | `0db5672`, `5ba9174`, `c93e007` | [Analytics view][analytics], [Equity and drawdown][equity], [Dashboard][dashboard], [Date filter][date] |

### Sign-in

| # | Finished checklist item | Commits | Main files |
| --- | --- | --- | --- |
| 43 | Sign-in fields and show/hide, recovery and account links, and successful fixture sign-in to App Library | `09c5637`, `c93e007` | [Login form][login], [Auth road][auth-road], [App Library][library] |
| 44 | Pending sign-in, missing configuration, connectivity, credentials, confirm-email and rate-limit responses in isolation | `09c5637`, `a91e3bf`, `c93e007` | [Login form][login], [Login page][login-page], [Review backend][fixture] |
| 45 | Create account, existing constraints/show-hide, pending and return controls, failed attempt and confirmation notice | `09c5637`, `a91e3bf`, `c93e007` | [Login form][login], [Auth road][auth-road], [Review backend][fixture] |
| 46 | Reset request, pending and neutral success, rate/backend/network errors, sign-in return and recovery callback into update mode | `09c5637`, `a91e3bf`, `c93e007` | [Login form][login], [Existing auth callback][auth-callback], [Review backend][fixture] |
| 47 | Expired recovery, password mismatch and previous/weak passwords, pending and successful update, Coast road and sound in all auth modes | `09c5637`, `a91e3bf`, `c93e007` | [Login page][login-page], [Login form][login], [Auth road][auth-road], [Sound][sound], [Review backend][fixture] |

### Cross-cutting

| # | Finished checklist item | Commits | Main files |
| --- | --- | --- | --- |
| 48 | Scene/reflow checks, 32 icon definitions, shared scheduler pausing offscreen/hidden/outside Coast, and static reduced-motion output | `a47973e`, `a8f10f5`, `4d55d15` | [Icons][icons], [Animation clock][clock], [Clock test][clock-test], [Coast styles][styles] |
| 49 | Desktop and phone frame samples, six contrast checks, reduced-motion scene, instant replay and dialog timing | `a91e3bf`, `dff0d4c`, `c93e007` | [Scene wrapper][life], [Animation clock][clock], [Bridge][bridge], [Coast styles][styles] |
| 50 | Read-only Setup audit, Coast-only hiding, saved-tag compatibility, and keeping mock data, placeholder art, Undo and weekend rules out of runtime | `66c9739`, `4d55d15`, `c93e007` | [Dashboard][dashboard], [Overview forms][forms], [Overview dashboard][causeway], [Existing Setup definitions][causeway-lib], [Checklist](CHECKLIST.md) |
| 51 | Successful mutation notices and refreshed results, invalid balance error, Coast-only Sound and visual checks of the other three themes | `a47973e`, `66c9739`, `c9ed6b6`, `c93e007` | [Feedback][feedback], [Toast][toast], [Sound][sound], [Overview forms][forms], [Theme tokens][tokens] |
| 52 | Firework, rain, splash, row and plane feedback, plus measurement of all 13 wired sound cues, mute/persistence, visibility pause/resume and theme isolation | `66c9739`, `c9ed6b6`, `a91e3bf`, `c93e007` | [Feedback][feedback], [Scene engine][engine], [Sound][sound], [Toast][toast] |
| 53 | Isolated writes, zero/one/same-day records, month edges, out-of-range and date edits, rejected writes, missing-row delete, screenshot lifecycle and final live deletion | `4d55d15`, `a91e3bf` | [Workflow tests][flows-test], [Review backend][fixture], [Analytics tests][analytics-test] |
| 54 | Forced failed writes/deletes and recovery, plus all 44 reference states at both widths, including full viewer, confirmations, messages and auth responses | `a91e3bf`, `c93e007` | [Checklist](CHECKLIST.md), [Review backend][fixture], [Workflow tests][flows-test], [References](screenshots/) |

### Smooth driving (2 January 2027)

The cars used to hop from day to day. Now one small set of rules in `app/coast/drive.ts` moves every vehicle that follows a line:

- **Bridge car** (`app/causeway-road.tsx`): travels the real curve between days, pulls away and brakes, leans with the slope, and turns its wheels. Replay first backs up to the start, then drives. Pause rolls on to the next day. While the mouse moves, the car follows it anywhere on the road, then parks on the nearest day. A passing mouse no longer tugs at a car that is on a replay; a press still takes over.
- **Equity charts** (`app/coast/chart-vehicle.tsx`): the car, boats and ferry glide along the line to the trade under the mouse and drive back to the end.
- **Sidebar car** (`app/coast/tide.tsx`): turns round at each end instead of flipping.
- React only hears about a new day. The position is written straight to the element each frame, and the car, its lit road and its tag are separate layers, so the bridge and city are not redrawn.
- `--coast-night`, `--coast-wet` and `--coast-depth` are set on the shapes that use them. Setting them on the whole scene restyled over 400 elements on each frame.
- With reduced motion or Calm, the car goes straight to the day and a replay ends at once.

In the test browser a replay went from about 30 to 53–58 frames a second. `tests/coast-drive.test.mjs` covers the driving rules.

### A message in a bottle, and 100 roads (2 January 2027)

**Bottle.** One short note a day, floating under the dashboard bridge (`app/coast/bottle.tsx`, `app/coast/bottle.css`). It never opens by itself. `lib/day-message.ts` decides the kind of day, London date, in this order:

1. Closed live trades today: won, lost, lost for the third time or more in a row, or broke even, by the day's total.
2. A live trade from today or yesterday is still open.
3. Backtests were saved today.
4. Saturday or Sunday, then any other day London has off.
5. Before 12:00 in London: before you trade. After that: no trade today.

When the kind changes, a new bottle floats in with "A note for you". After reading, it says "Read again" (remembered per browser). The note is worked out from the date, so it is the same on every device, and none repeats until its whole pile has been used. Nothing is saved to the database.

The 460 notes are in `lib/messages.ts`, loaded only when the bottle is opened. They are original. The house rules are at the top of that file, and `tests/day-message.test.mjs` checks length, repeats and punctuation.

**100 roads.** At the bottom of the journal's Review tab (`app/hundred-roads.tsx`, `lib/roads.ts`). Each road draws 30 results at random from the backtests of the strategies traded live, or all of them before the first live trade. It needs 30 backtests. It shows how many roads finish ahead, the usual worst drop and the usual longest losing run, and a slider looks at one road at a time. The page says it is chance, not a forecast. "Usual" is the middle value of the hundred.

Both open at once, without movement, under reduced motion or Calm. Checked on sample data only, from 320 to 1920 pixels wide. Real phones and Safari are untested.

### London, live (2 January 2027)

One line under the dashboard title says what London is doing, with a countdown and the time where the reader is: about to open, open, done for today, closed for the weekend, a UK holiday, or the whole market closed. The rules are in `lib/session.ts`, the page parts in `app/coast/session.tsx` and `app/coast/session.css`.

- **Hours:** 8:00 to 17:00 on London's own clock, so summer time is right by itself. No service is needed for this.
- **Holidays:** `GET /api/holidays` reads `https://www.gov.uk/bank-holidays.json` (England and Wales, free, no key) and keeps it for a day. If that fails, the copy in `lib/session.ts` is used. It runs to the end of 2029, and its `source` says `gov.uk` or `saved`.
- **Closed or quiet:** only Christmas Day and New Year's Day count as the whole market closed. On other bank holidays London is away but the pound still trades. US holidays and early closes, such as Christmas Eve, are not covered.
- **Weekend:** 17:00 Friday to 17:00 Sunday on New York's clock.
- **Live moments:** the line, a clock tower on the skyline showing London's real time (lit while London is open) and the bottle all follow one clock. On any journal page a notice, and a bell when sound is on, marks the open and the close. It only speaks as it happens, never for old news.
- **Bottle:** a weekday holiday has its own 25 notes, so there are 485 now. The note changes without a reload.

The saved list was copied from the government's page on 2 January 2027. The live request could not be tried from the build machine, so check that `/api/holidays` answers `gov.uk` after publishing.

### The living city (2 January 2027)

The dashboard's skyline is planned in `lib/city.ts`, drawn by `app/coast/city-paint.ts` and run by `app/coast/city.tsx` (styles in `app/coast/city.css`). The sign-in page keeps the older skyline.

- **Your lights:** one gold window for each trade and backtest (ES1! backtests are not counted, as elsewhere on the dashboard). New ones switch on one by one with a glow. The last count is remembered per browser under `potato-city-lights`. When there are more saves than windows, all of them are gold.
- **Landmarks:** one for each 50R the live journal and the backtests have each ever reached, by the highest running total, so a losing streak takes nothing away. There are eight: a wheel, a tower, twin towers, a dome, a twisted tower, a pyramid, an arch and a stepped tower. After that, each 50R crowns a tall building in gold. A narrow screen shows the newest ones that fit.
- **London:** the other windows and the street traffic follow the session from `lib/session.ts`. They fill up at the open and fade over three hours after the close.
- **Passing by:** a train, then a helicopter, one at a time with 16 to 32 seconds between them. At night the helicopter has a searchlight.
- **Empty period:** the car waits at the start of the bridge with its lights on.
- **Cost:** still parts are painted once and kept. Canvases are only as tall as the skyline. The wheel is drawn ten times a second, a passing train or helicopter about thirty. In the test browser the dashboard holds 59 to 60 frames a second parked and 52 to 56 during a replay.
- With reduced motion or Calm, all lights are simply on and nothing moves.

`tests/city.test.mjs` covers the plan, the landmarks and the hours. Checked on sample data from 320 to 2299 pixels wide. Real phones and Safari are untested.

The bottle, 100 roads and the London clock went live on 2 January 2027, and `/api/holidays` answered `gov.uk` there.

### Clean-up: three pages, a first Journal page, a polite blimp

- **Menu:** Overview, Journal and Backtests (`nav` in `app/trading-dashboard.tsx`). 5m, 15m and Both are the
  `strategies`, switched at the top of Backtests. The last one used is kept in `localStorage`
  (`potato-backtest-strategy`) and the tab stays when you switch. The old addresses still work: `#backtesting`,
  `#backtesting-15m`, `#backtesting-combined`; `#analytics-overview` opens Both.
- **Tabs:** Log Backtest, Calendar, Analytics, History. The monthly heatmap, weekdays and the strategy comparison are
  further down Analytics. Both has Calendar and Analytics only, because logging belongs to one strategy.
- **Analytics overview is gone as a page.** Its months grid (`MonthlyHeatmap` in `app/overview.tsx`) is now in the
  Journal's Analytics; the rest of it was already shown on Overview and Backtests.
- **Empty Journal:** `app/journal-start.tsx` shows while there are no live trades and both lists have loaded. Its
  numbers come from `normalRun` in `lib/review.ts`, which stays silent below 20 backtests.
- **Blimp:** `app/coast/life.tsx` measures the heading's lines once a second and hands them to the scene as `words`. The
  blimp fades out before it reaches them and comes back in on their right.
- **Small things:** the Pips column shows only for live trades, and there is one Log trade button per page. On a phone
  the weekday boards swipe sideways.

### One picture behind the sidebar

- The sidebar has no scene of its own any more. The page starts at the left edge of the window and the sidebar floats on
  it, over a shade that is gone before its edge. All of it is in `app/coast/panorama.css`.
- `--rail` is the sidebar's width (224, 72 folded, 0 on phones and outside the journal). Anything that spans the page
  goes out by `--rail` on the left and pads its words back in. The road itself keeps its box, so days, car and mouse
  are where they were; only the sky, city, water and canvases are wider.
- `planCity(..., start)` keeps landmarks, signs and the clock tower in the open part.
- `app/coast/tide.tsx` is now only the kelp at the sidebar's foot and the light under the mouse.
- Menu words were measured against what passes behind them at every hour and scroll position: at least 5.4 to 1.
- The Green days bars had spilled out of their card because the road's dots reused the class `causeway-days`. The dots
  are `causeway-stops` now.

### The app wheel

- Hold Alt, point, let go. The wheel button in the top bar opens it with a tap. `app/coast/wheel.tsx` and `wheel.css`.
- Eight fixed places, so the hand can learn them: Home, Journal, Finance, Reminders, Links, Arcade, Workout, Vault. A
  place can hold several pages; scroll or the left and right arrows flip through them. The list is `wheel` in
  `app/trading-dashboard.tsx`. Null is a place with nothing in it yet.
- While it is open the scenes run at a seventh of their speed (`paceCoast` in `app/coast/clock.ts`).
- The artwork is our own. Do not copy a game's logos, characters or screens.

### Bringing grandOs in

- grandOs is the owner's desktop app on their PC. It keeps everything in a local SQLite file and is not to be changed.
- Planned for here: Home with a clock, real weather and Pip, then Reminders and Links, then Arcade with Trivia and TV
  shows. Its Finance and its copy of the Journal are left out.
- Brave Private and its private links start a program on the PC, so a website cannot do them.
- Documents and Passwords are encrypted with a master password. Its own README says not to host it publicly. They stay
  on the PC unless the owner decides otherwise, and never without that password.

### Potato OS, built on the test copy (2 January 2027)

grandOs rebuilt as pages of this app. **Not live.** Code is in `app/os/`, `lib/os*.ts`,
`lib/weather.ts`, `lib/tv.ts`, `lib/trivia.ts`, `lib/arcade-*.ts`, `lib/bring-over.ts` and
`app/api/os/`.

- Home (`#apps` or no hash) replaces the app list: clock, real weather, three lines about
  today, pinned websites, every app, and Pip. Its sky follows the reader's clock; the
  journal still follows London's.
- Reminders, Links, TV shows, Arcade and Daily trivia each have a page, a place on the
  wheel, and entries in search. The account menu has Home settings and the backup.
- Games are prepared in the browser. `scripts/arcade-kit.mjs` runs before every build and
  fills `public/arcade-kit` (not in git). Games play in a closed frame without internet.
- "Bring my things from grandOs" (Home settings) reads a grandOs backup on the device and
  only opens the tables it names. Passwords, documents and private links stay in grandOs.
- Saved in potato-finance, in tables from `supabase/finance/20270102200000_apps.sql`.
  **That file has not been run on the real database.** Without it Home still opens, and
  says it could not load the day.

Still to do before asking to publish:

1. `osbad2.py`, the check that a reminder's notice comes on time while the page is open,
   fails with a simulated clock. The notice was seen working with the real clock. Find out
   which one is wrong.
2. Run the remaining older checks (city, cars, London clock) once more on this version.
3. Show the pictures, then ask. Order after a yes: run the optional passcode SQL and the
   apps SQL on potato-finance, publish to `main`, then remove the owner's passcode row.

## 2. Not done

There are **zero unticked items** in [CHECKLIST.md](CHECKLIST.md). The checkmarks describe the isolated browser and automated work completed. These limits still apply to acceptance:

| Remaining coverage | What is left |
| --- | --- |
| Physical hardware | The phone layouts were emulated in Chromium on Windows. Try a physical phone and a Mac if those are release targets. The Command shortcut was simulated. Speaker calibration and device-specific sound behavior are untested. |
| Live integration | Sign-in, rate limits, recovery, failure injection and all mutations ran against the loopback fixture. Live mail delivery, production auth, and production writes or deletes were outside this pass. The setup audit was read-only. |
| Browser and accessibility breadth | The 88-state pass was in Chromium. Verify Safari/Firefox and assistive technology if required. Browser overflow was checked for every state at 1440px and 390px. The extra 360px checks covered the Overview shell and backtest form. Contrast was sampled for six pairs. |
| Repeatable visual and audio audit | The 44 references and Node tests are in Git. The Playwright comparison, individual annotations, 88 captures, audio recording and measurements are prior local QA artifacts outside Git. Retrieve the comparison gallery from the original Codex review or recreate it with an isolated preview. The package scripts do not run a browser visual suite. |

## 3. Bugs, tests, and visual differences

### Bugs and checks

- Fixed the Coast bridge scrubber intercepting period button clicks, added Pause to the existing Replay button, and fixed horizontal overflow and keyboard focus indication for the visually hidden file inputs. The standard live upload also now emits its tap cue. See `a91e3bf`.
- Avoided redundant scene style changes, including rain-offset updates while dry. See `dff0d4c`. The final local sample averaged about 62 fps in both viewports. It was a Chromium measurement on the review machine. All 13 wired cues were measured at the browser mix, and the sample stayed below clipping.
- No unresolved Coast-specific defect surfaced in the final isolated pass. The work ended with type checking, changed-file lint, 12 Node test results with the fixture enabled, and the production build passing. Full repository lint still reports **19 pre-existing findings**, mostly accessibility issues in shared UI primitives, chart typing, and React effect checks in the mobile hook/carousel. Untracked build artifacts also create noise if included in a lint scan.
- For this documentation-only handoff, the default Node test run passed nine tests and skipped the opt-in fixture suite. The integration result above is from the prior isolated implementation pass.
- A successful backtest write and its follow-up read are separate requests. If the write succeeds and the read fails, the UI offers Retry to refresh History. Live mutations similarly refresh through the existing journal fetch path and use its load-error handling. A read failure can leave old rows visible until the retry completes.

### Differences from the reference images

| Reference area | What the branch shows |
| --- | --- |
| 01–08, 39, Overview and shell | The bridge uses stored chronology, cumulative R and the existing qualifying USD calculation. Period/date controls, anchored date picker, palette, account menu and rail retain their app ordering and placement. The phone uses the existing drawer and narrows the layout. Scenery and type scale with viewport width. |
| 09, 18, 23, 33, 37, 40, calendars and day review | Desktop uses the existing inspector where the journal/backtest calendar provides it, and phone uses the existing dialog. Day and week summaries follow the stored records. The Overview day review and chart images depend on the selected record. A date with no screenshot has an explicit empty state. |
| 10–12, App Library and app previews | The launcher uses the supplied island motifs. Finance and Workout remain informational previews. Tiles stack on phone, and the skyline fills the available space rather than using the prototype’s fixed composition. |
| 13–17, live journal | Journal keeps its actual tabs, inspector, open-trade sheet and completion/result dialog. The mockup’s full edit-entry sheet differs from the available **Edit result** flow. The close effect shows the saved strategy’s reward. The 5m QA capture therefore shows +2R where the mockup showed a 15m +3R. |
| 19–22, 28–29, 31–32, backtest forms and mutation states | Existing date rules, fixed returns, image validation and confirmations drive the states. The error capture uses an actual failed fixture write. The reference’s weekend warning and Undo actions are absent. Toast and effects follow the real confirmation and save controls. History and Delete all stay scoped to the selected strategy. |
| 24–27, 34–38, 41, charts and research screens | Actual chart calculations and axis scales supply the curves, drawdown, streaks, weekday stats and heatmaps. Empty metrics use the app’s empty labels. Heatmaps and tables can scroll within their own container. The phone puts chart controls and rows into the existing responsive layout. |
| 30, chart viewer | The existing in-app viewer presents the saved upload at a larger scale than the prototype modal and preserves the image aspect ratio. Browser tests used uploaded fixture files as the chart content. |
| 42–44, auth | The Coast road frames the existing sign-in and recovery forms, including the app’s wording and validation. The same scene also covers the existing new-password state. The mobile form stacks below the road. |

## 4. Decisions where the brief and app disagreed

- The app’s data, routes, API, auth and calculations take priority. The prototype templates supplied layout and art. They did not supply runtime records, generated candles or a second analytics engine. A branch diff from `bb7d5cc` leaves `app/api`, `app/auth`, `lib` and `supabase` unchanged.
- Live trade editing is still result, notes, MAE for a win, and post-trade screenshot replacement. Original timestamp, direction and entry fields stay outside that edit flow. Removing an existing post-trade screenshot independently also falls outside the current API. Extending either would need explicit product scope.
- Delete actions stay permanent. The plane notices carry status, and the confirmation dialogs keep their cancel actions. No Undo was added. The existing date validation continues to permit dates the prototype’s example would reject.
- Three launchers remain available. Only Journal has a working workspace. The existing Finance and Workout preview pages, logo, command palette, mobile drawer and discrete view filters were preserved.
- The 32 kit icons are available as definitions. They are applied where a corresponding app control exists. The risk of changing behavior by adding missing prototype controls was avoided by leaving those controls absent. Pause is a state of the same Replay button.
- The five setup choices were hidden in GTA 6 after the read-only audit. Existing saved tags remain readable in all themes and the original themes keep their setup controls. Coast backtest edits omit the setup property in the payload and use the existing update semantics. No data migration or tag cleanup ran.
- Git auto-deploy is disabled explicitly for `coast-theme` so the review branch can be pushed without creating a preview build. Production config and `main` were left alone. See `b31b864`.

## 5. Where things live

| Area | Engineering entry points |
| --- | --- |
| Theme tokens and gating | [Theme tokens][tokens] is the GTA 6 palette. [Coast styles][styles] contains the scoped layouts and motion. [Workspace theme][theme] resolves the stored theme and sets the root attribute. [Root layout][layout] loads Archivo and imports the stylesheet. |
| Scenes | [Scene engine][engine] ports `makeLife`, `makeFx` and `makeSound` from [source/life.js](source/life.js). [Animation clock][clock] coordinates visible consumers. [Scene wrapper][life] binds the engine to canvas, pointer, weather, progress and audio. [Scenery][art] and [Ships][ships] supply the shared SVG layouts and vehicles. [Bridge][bridge], [Auth road][auth-road] and [Islands][island] handle their respective entry points. |
| Charts and calendars | [Equity and drawdown][equity] and [Analytics view][analytics] render chart/strip UI. [Water art][water], [Calendar weather][weather] and [Research art][research] supply the Coast visuals. `CalendarWorkspace`, `BacktestCalendar`, `BacktestWeekdayAnalytics`, and `BacktestMonthlyHeatmap` are in [Dashboard][dashboard]. `CausewayCalendar` is in [Overview dashboard][causeway]. |
| Effects and messages | [Feedback][feedback] holds `coastFeedback`, `coastOrigin`, `coastRowExit` and the effect canvas. It receives acknowledged results from the existing requests and dispatches the Coast cue/effect. [Toast][toast] renders the plane-towed notice, and [Coast styles][styles] owns the page-change wave and reduced-motion styles. |
| Sound | [Sound][sound] controls gesture opt-in, the local preference, action events and suspending audio in hidden tabs or other themes. The oscillators, noise, effects and ambient mix are in `makeSound` in [Scene engine][engine]. `coastCue` and `coastMood` are in [Scene wrapper][life]. There are no audio downloads in the app. |
| Icons | [Icons][icons] defines the kit symbols and the existing-icon fallback. [Coast styles][styles] animates the fill for hover and selection. Original supplied art is in [Icons.dc.html](source/Icons.dc.html). |
| Backtest add/edit | The `Backtesting` component in [Dashboard][dashboard] uses POST on the [backtest collection route][backtests-api] and PATCH on the [backtest row route][backtest-id-api]. New entries advance the date, and Coast edits return to History. Use the saved-image preview logic and [Upload preview][upload] for UI changes. |
| Backtest delete | `deleteBacktest` and `deleteAllBacktests` in the same component use DELETE on the [row route][backtest-id-api] for one entry and on the [collection route][backtests-api] for a timeframe. Keep the dialog’s pending/error handling and run the splash after acknowledgement. |
| Live add | `TradeDialog` in [Dashboard][dashboard] handles the Journal/Calendar open-trade sheet. `CausewayTradeForm` in [Overview forms][forms] handles the Overview quick log. Both call the existing [trades API][trades-api]. |
| Live edit/close/delete | `CompleteTradeDialog` handles close and Edit result. `Journal` owns delete confirmation, and `LiveTradeHistory` and `TradeReview` open the selected record. They share the existing [trade-row route][trade-id-api] and the `refreshLiveJournal` path in [Dashboard][dashboard]. |

## 6. Install, run, test, and build

From the repo root, use Node.js 22.13 or later. Node 24 was used for review. Install the lockfile’s dependencies and run Next locally:

```sh
npm ci
npm run dev
```

Set the app’s environment in the process or an untracked `.env.local`. The repo ships [an example file][env-example]. These are the variable **names**:

| Variable | Used by |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser, server and proxy Supabase client endpoint. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser, server and proxy Supabase publishable credential. |
| `POTATO_COAST_FIXTURE_PORT` | Optional port override for the local review backend. Keep the default for the checked-in integration test. |
| `POTATO_RUN_COAST_FIXTURE_TEST` | Opt-in for the mutation integration suite. See the skip condition in [Workflow tests][flows-test]. |

Use these checks for code review. The default Node run skips the opt-in mutation suite. Font assets loaded through Next can require network access for a clean build.

```sh
npx tsc --noEmit --incremental false
npm run lint -- --ignore-pattern '.next-stale-account-route/**' --ignore-pattern 'design/coast-theme/source/**' --format unix
node --experimental-strip-types --test tests/*.test.mjs
npm run build
```

For a lint check without baseline errors, pass just the changed paths to `npx oxlint`. The full lint command above is expected to report the 19 baseline findings. `npm run start` can serve the built app locally.

For isolated mutation verification:

1. Start a fresh copy of the fixture with `node tests/local-review-backend.mjs`. Use the default backend port. The fixture stores records and images in memory and binds to loopback.
2. Start Next with `npm run dev -- --hostname localhost --port 3047`. Set the app’s Supabase URL to the fixture endpoint printed by its startup command. Use the test-only publishable credential and fake sign-in defined in [Workflow tests][flows-test]. The integration test expects the app on port 3047 and checks for the backend fixture marker before sending writes.
3. Enable `POTATO_RUN_COAST_FIXTURE_TEST` as defined in the test’s skip condition and rerun the same Node test command in a third process. The integration test deletes the fixture’s 5m history and expects zero live rows at startup. Start from a fresh backend and use this flag only for the isolated fixture.
4. For browser image review, the production image optimizer is configured for signed Supabase HTTPS URLs in [next.config.ts][next-config]. The QA checkout allowed only the loopback fixture’s signed path and served those uploaded fixture bytes during review. Keep that allowance in the disposable QA checkout. The checked-in API tests can verify uploaded bytes directly without changing production image settings.

## 7. Which data the preview uses

The review preview at **http://localhost:3047** uses the in-memory [review backend][fixture] and synthetic test records. On this machine the preview login endpoint was reachable and the loopback backend answered its fixture check during the handoff. Restarting that backend resets its data. The app running there uses the same journal routes and client workflows as the real app, with mocked auth, storage and persistence at the local endpoint.

A normal app instance uses whichever Supabase project its environment points to. The review never targeted your live database for writes or deletes. Production’s existing connections remain in place. At the pushed review tip before this handoff, `coast-theme` had no Vercel deployment and its Git deploy rule was disabled.

## 8. Saved entries using the five Setup names

The implementation’s read-only audit found **333 saved backtests and zero live trades** in the account at the time of inspection. None of those records used the five labels:

| Setup label | Saved uses found |
| --- | --- |
| Asia range break | 0 |
| Open retest | 0 |
| Trend pullback | 0 |
| Liquidity sweep | 0 |
| News fade | 0 |

These are historical audit results. No new production audit ran for this handoff. No entry was removed or retagged. If a future global cleanup is approved, recheck the live rows and `variables.journalSetup` on backtests first.

## 9. Questions for the owner

No decision is needed to review the pushed branch.

1. Should a later release allow editing original live entry fields or removing a saved exit screenshot? Both would extend the current API.
2. Should the five Setup choices eventually be retired in Dark, Light and Space as well? The current branch hides them in GTA 6 and preserves stored labels.
3. Should the full viewport comparison and audio sample be kept as recurring browser tests for future redesigns? The current evidence is a local gallery, with the repeatable clock and mutation checks in Git.

[dashboard]: ../../app/trading-dashboard.tsx
[library]: ../../app/app-library.tsx
[tokens]: ../../app/workspace-themes.css
[theme]: ../../lib/workspace-theme.ts
[layout]: ../../app/layout.tsx
[styles]: ../../app/coast/coast.css
[icons]: ../../app/coast/icons.tsx
[art]: ../../app/coast/art.tsx
[ships]: ../../app/coast/ships.ts
[island]: ../../app/coast/island.tsx
[engine]: ../../app/coast/engine.mjs
[life]: ../../app/coast/life.tsx
[clock]: ../../app/coast/clock.ts
[water]: ../../app/coast/water.tsx
[weather]: ../../app/coast/weather.tsx
[research]: ../../app/coast/research-art.tsx
[sound]: ../../app/coast/sound.tsx
[feedback]: ../../app/coast/feedback.tsx
[toast]: ../../components/ui/toast.tsx
[upload]: ../../app/coast/upload.tsx
[auth-road]: ../../app/coast/auth-road.tsx
[login]: ../../app/login/login-form.tsx
[login-page]: ../../app/login/page.tsx
[auth-callback]: ../../app/auth/callback/route.ts
[causeway]: ../../app/causeway-dashboard.tsx
[causeway-lib]: ../../lib/causeway.ts
[bridge]: ../../app/causeway-road.tsx
[forms]: ../../app/causeway-forms.tsx
[analytics]: ../../app/overview.tsx
[analytics-lib]: ../../lib/journal-analytics.ts
[equity]: ../../app/overview-equity.tsx
[date]: ../../app/workspace-date-filter.tsx
[trades-api]: ../../app/api/trades/route.ts
[trade-id-api]: ../../app/api/trades/[id]/route.ts
[backtests-api]: ../../app/api/backtests/route.ts
[backtest-id-api]: ../../app/api/backtests/[id]/route.ts
[fixture]: ../../tests/local-review-backend.mjs
[flows-test]: ../../tests/coast-flows.test.mjs
[clock-test]: ../../tests/coast-clock.test.mjs
[analytics-test]: ../../tests/journal-analytics.test.mjs
[env-example]: ../../.env.example
[next-config]: ../../next.config.ts
[vercel]: ../../vercel.json
