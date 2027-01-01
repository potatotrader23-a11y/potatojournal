# Build the living coast theme into Potato OS

This repo is my live app. The target design is in `design/coast-theme/`:
- `screenshots/`: 44 pictures of every screen and state. Look at all of them first.
- `source/Main.dc.html`, `SignIn.dc.html`, `Icons.dc.html`: working prototype code for layout, SVG art and chart math.
- `source/life.js`: three plain JavaScript functions you can reuse almost as they are. `makeLife()` draws the living scenes, `makeFx()` draws save and delete effects, `makeSound()` makes every sound in the browser with no audio files.

## Rules
1. Keep how the app works. Don't change the database, saved data, auth, API, calculations or routes. The only new control is the sound button.
2. Apply all of this only when the "GTA 6" theme is selected. Dark, Light and Space must look and sound exactly as they do now.
3. Every feature that works today must still work. Where the mockup and the app behave differently, the app wins. Tell me about each difference.
4. Numbers in the pictures are made up. Use my real data. Don't port `sampleBacktests`, `sampleLive`, `NOTES` or the drawn candles in `chart()`. Show my real uploaded screenshots there.
5. Keep my logo, the Ctrl K shortcut, and my current way of closing a live trade.
6. Use only the artwork in this kit. No Rockstar logos, characters, fonts, music or game art.
7. Remove these Setup options, which aren't mine: Asia range break, Open retest, Trend pullback, Liquidity sweep, News fade. Never delete or rewrite a saved entry. If a saved entry uses one, tell me before removing it. If only "Untagged" is left, hide the Setup field and the hint about tagging.

## Step 1: make a feature checklist
Before you design anything, search the repo and write `design/coast-theme/CHECKLIST.md`. List every page, tab, button, form, menu, dialog, filter, message, loading state, empty state and error state you find. The list below is what I know about. Add anything I missed. Tick an item only after it is styled and tested.

**Shell:** Potato OS home, All apps, breadcrumb, Search, Theme menu, Account menu with Sign out, sidebar, Collapse, phone navigation.

**Other apps:** All apps page, Finance preview, Workout preview.

**Overview:** Month, Quarter, Year, All time, Replay, bridge slider, Live trading and Backtesting, date range, Balance settings, key figures, latest trades with All, Winners and Losers, review panel, chart viewer, Live vs. backtests, calendar, all links.

**Journal:** Analytics, Trades, Calendar.

**5m and 15m Backtest:** Log Backtest, Calendar, Analytics, Weekdays, Monthly Heatmap, History.

**Combined Backtest:** Calendar, Analytics, Compare strategies with its toggles, metrics and Monthly or Annual results, Monthly Heatmap.

**Analytics overview:** Live trading and Backtesting.

**Date range:** all presets, years, From, Through, month and year pickers, range highlight, Apply dates.

**Sign in:** sign in, show password, forgot password, create account.

## Step 2: adding, editing and deleting
Keep every existing field, check and confirmation. Style each flow from start to finish.

| Action | Look | When it works | Sound |
|---|---|---|---|
| Add a winning backtest | Sunset card for Win | Fireworks from the button, "+2R" or "+3R" rises | Rising chime |
| Add a losing backtest | Rain card for Loss | Sky darkens, rain falls, "−1R" sinks | Low thunder |
| Add a live trade | Side panel | New row slides in | Save chime |
| Edit a backtest | Same form with an "Editing" badge, saved chart, Remove chart, Cancel, Update backtest | Returns to History and highlights the row | Save chime |
| Edit a live trade | Same panel, already filled in | Row highlights | Save chime |
| Close a live trade | Keep my current flow | Win or loss effect, as above | Win or loss |
| Delete one entry | Keep my current confirmation | Row sinks, with a splash where I pressed | Splash |
| Delete all | Clear warning with a way to cancel | Splash, then the empty state | Splash |
| Add, replace or remove a chart | Dashed upload box with preview | Preview appears or clears | Tap |
| Anything fails | Plain message saying what to fix, and keep what I typed | No celebration effect | Low buzz |

- Play the effect only after the save or delete has really succeeded.
- Messages arrive towed by a small plane. The mockup also shows Undo. Use it only if the app already has undo. Otherwise leave it out and list it as a suggestion.
- After every add, edit, close, delete or date change, update everything that depends on it without a page reload: bridge, headline, key figures, latest trades, lanes, calendars, equity curve, drawdown, trade history, weekdays, heatmap, comparison, and the counts on tabs.
- Test the edges: no entries, one entry, several on one day, first and last day of a month, a date outside the current range, deleting the entry being reviewed, and deleting the last one.

## Step 3: living scenes
- **Sky:** clouds drift. Flocks of birds cross and flap, and larger gulls fly closer. Birds scatter when the pointer comes near. A plane passes now and then with a trail and a blinking light.
- **Sea:** glints on the water, small sailboats on the horizon, dolphins that jump and splash.
- **Sunset:** as the car drives along the bridge, the sun sinks, the top of the sky darkens and stars appear. The horizon stays bright.
- **Weather:** rain fades in on a losing day. A day of −2R or worse also gets an occasional soft lightning flash, at least 4 seconds apart.
- **Depth:** skyline, city and palm shift slightly with the pointer.
- **Page changes:** one wave washes up the screen in under a second and never blocks clicks.
- **Page headers:** Journal has the car on a pier, 5m the speedboat, 15m the sailboat, Combined both boats and the lighthouse, Analytics the ferry and lighthouse.
- **All apps:** three islands: bridge, treasure chest, dumbbell.
- **Equity curve:** the area is water with moving waves and fish, and the vehicle rides the line. Drawdown is the depth below, with fish, bubbles and an anchor at the lowest point.
- **Trade history:** wins are towers, losses are reflections under the waterline.
- **Calendars:** turning suns for winning days, falling rain for losing days, clouds for breakeven.
- **Weekdays:** five surfboards filled to the win rate, a dashed breakeven line, and a crab on the sand.
- **Monthly heatmap:** a building with lit windows for profitable months, dark red for losing ones, and cars passing below.
- **Sign in:** the road speeds up as the form is filled in.
- **Icons:** use all 32 from `Icons.dc.html`. In the sidebar, the filled part moves on hover and on the current page.

## Step 4: sound
- Off by default, with a clear on and off button in the top bar. Remember the choice, but start audio only after a click.
- Background: soft waves, gulls, rain that follows the weather, and a quiet engine while the car moves.
- Actions: tap, page change, open, close, win, loss, splash, save, error, slider tick, thunder.
- Keep the levels from `life.js`, so the background never covers the actions. Pause when the tab is hidden.

## Tokens
- Page `#1f1040`, deep `#170a31`, raised `#2e1a5a`, tile `#3d2478`, lines `#38226a`
- Text `#fff4ee`, muted text `#cfbdec`
- Win `#2ee6c5`, loss fill `#ff7a45`, loss text `#ffa07d`
- Accent `#ff4f98` with `#1b0a38` text, highlight `#ffd23f`
- Strategy lines: 5m `#ff6bab`, 15m `#ffd23f`, Combined `#2ee6c5`
- Sky `#24105a`, `#5a1f9e` 38%, `#b02a9c` 62%, `#ff5f6d` 83%, `#ffc24a`
- Sea `#18b9bf`, `#3a49a8` 45%, `#1f1040`
- Font Archivo, headings at 118 to 122% width. The pictures show a fallback font.

## Reading the source
The `.dc.html` files are a template plus one class. `{{ x }}` is a binding, `<sc-for>` a loop, `<sc-if>` a condition, and `renderVals()` supplies the values. Their runtime isn't included. Port the markup and math into our own components and don't add that runtime. Start with `scene()`, `place()`, `sky()`, `weather()`, `scenery()`, `analytics()` and `calendar()`, and the `NAV`, `ICON`, `SHIP` and `ART` paths.

## Quality
- One animation loop for the whole app. Stop it when the scene is off screen, the tab is hidden, or the theme changes. Aim for 60 frames per second on a laptop, and use fewer birds and clouds on phones.
- With reduced motion on, nothing moves by itself, effects are skipped, and every scene still looks finished.
- Scenes ignore clicks and are hidden from screen readers. Keep keyboard use, labels and focus. Text contrast is at least 4.5:1.
- Works from 360px wide with no sideways page scroll.
- I have no live trades yet, so check all live screens with zero trades.

## How to work
1. Write the checklist, then post a short plan: the stack, where themes are defined, and the files you'll change. Continue without waiting unless something conflicts with the rules.
2. Work on a new branch `coast-theme`, one commit per step: tokens and shell, scenery, Overview, headers and charts, calendars, weekdays and heatmap, add, edit and delete flows, sound, other apps and sign in.
3. Run the type check, lint, tests and build after each step. Add tests for add, edit, delete and date range if there are none.
4. Use test data for add and delete tests. Never touch my real entries.
5. Compare each screen with its picture at 1440px and 390px. Check that the other three themes haven't changed.
6. Don't merge or deploy. Finish with the ticked checklist, what differs from the mockup and why, and anything you need me to decide.
