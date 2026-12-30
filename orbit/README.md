# Orbit (`v1.0`)

Orbit brings YUTORI routines, FINORA spending and Growing Together care reminders into three Scriptable widgets. Start with **Cinema** for your next activity, add **Details** to review your day and use **Quick log** for frequent actions.

[![Orbit at dusk with a suggested walk, hydration and step goals, three transactions and four quick actions](screens/widget-sandbox.jpg)](https://asish312.github.io/YUTORI/orbit/)

### Try the widget sandbox

[Open Home](https://asish312.github.io/YUTORI/orbit/) · [Open the Lock Screen](https://asish312.github.io/YUTORI/orbit/#lock) · [Set up Scriptable](Setup.md)

1. Pick **Dusk** and tap **Time for a walk**. Finish the two remaining activities to see the scene change.
2. Choose **Finora**, then tap the landscape to see the week’s spending. Try **Simulate overspending** or mark the bakery transaction reviewed.
3. Choose **Connection → Offline**, log water twice in quick succession, then check **History**. Return online to simulate sync or choose **Undo**.
4. Open **Customize** to change goals and reorder shortcuts. **Get Orbit** displays the Scriptable parameters for your selections.
5. In **Orbit Studio**, preview **Aurora**, **Rings** and **Night** together. Choose **Save style**, then **Get Orbit** to copy the matching widget parameters.
6. Tap **Map** in Details. Pick a day to see its value in the browser. Tap **List** to go back.

The browser uses fictional records and local text rules for Smart log. Reloading clears sample edits. Saved Studio preferences stay in this browser until **Reset**. No credentials, Google Sheets or AI service are needed.

### What needs attention today?

| The next thing to do | Money moving between accounts |
|---|---|
| <img src="screens/routine.jpg" width="300" alt="Evening walk and reflection in a two-row routine, a compact Map control and 1 L remaining"> | <img src="screens/card-payments.jpg" width="300" alt="Three card payments ordered by time, with neutral signed amounts and direction labels"> |

In the [sandbox](https://asish312.github.io/YUTORI/orbit/), select **YUTORI** in the second widget. Tap **Done** to move the next habit into place. Use **Map** for the month and **List** to return. When water reaches your target the Quick Log tile reads **Goal met**. A pending save is shown separately.

Choose **Customize → Card payments** to see what happens after a bank import. When the latest entries are all card payments or all transfers, the heading names the group. Each row keeps its timestamp, direction and signed amount. Incoming transfers use a neutral color. The ledger keeps its original ordering and amounts.

In **Growing**, a visit stays with its date, stage and preparation. The latest memory has its own row in Details. In **Brief**, a tap on a reminder selects the relevant tab. **↗** opens that app’s website. [Check the three default websites](Setup.md#website-links) or change one using **Orbit → Website links**.

These screenshots use fictional records in the interactive sandbox. [Read the design notes and sources](Design.md).

### A walk, a drink and a cup of tea

After a walk, open **YUTORI** in Details and tap **Done** beside the walk. Tap **+500 ml** in Quick Log. If tea is a regular purchase, save it once in **Quick Log favorites**. Next time, tap **Expense**, check the amount and choose **Save**. Tap **FINORA** to read the latest transactions. These controls work on the Home Screen with compatible Scriptable widgets and Quick Capture connected.

| Wallpaper preview | Confirming a favorite |
|---|---|
| <img src="screens/wallpaper.jpg" width="300" alt="Three Orbit widgets sharing a blue and rose wallpaper with step and water progress"> | <img src="screens/confirm-expense.jpg" width="300" alt="An example tea expense of ₹80 with Cancel and Save on the widget"> |

Try it in the [sandbox](https://asish312.github.io/YUTORI/orbit/). Choose **Customize → Orbit Studio → Background → Transparent**, save the style, then enable **Quick Log favorites** under Customize. The browser simulates the wallpaper and supplies sample favorites. On iPhone you choose your own entries.

### Keep your wallpaper readable

<img src="screens/blur.jpg" width="300" alt="Three sample Orbit widgets on a softly blurred forest wallpaper with high contrast white text">

For a busy photo, try **Customize → Orbit Studio → Background → Blur** in the [sandbox](https://asish312.github.io/YUTORI/orbit/). Compare **Match** to see the same background in focus.

On iPhone, [set up the wallpaper](Setup.md#wallpaper-setup) once. Choose an empty Home Screen screenshot, line up the frames and adjust the shade. Orbit saves both styles locally. Repeat after moving widgets or changing your wallpaper. For a background that follows wallpaper changes automatically, use **Transparent** on supported systems.

### Where each tap goes

| Widget | On the Home Screen | When another screen opens |
|---|---|---|
| **Cinema** · medium | Tap the headline for the story and again to return. Use the footer to switch worlds. The water control adds 500 ml. | **↗** opens the current world’s website. |
| **Details** · medium | Tap a transaction to inspect it and tap **Back to recent** to refresh. Tap **Map** for history and **List** to return. Tap a Brief line to jump to its tab. Tap **Done** beside a supported task or habit. | **↗** opens the relevant site. **+ Expense**, **+ Memory** and **AI Log** open input forms. |
| **Actions** · small or medium | Log water directly. For a saved expense or memory, tap its tile and choose **Save** or **Cancel**. | Custom text or voice needs Scriptable. Medium has separate form links. Small has one shared Quick Log link for ordinary taps. |
| **Lock Screen** | Read one reminder and today’s water or routine progress. | A linked reminder opens the matching website. Water opens YUTORI when linked. Lock Screen taps never save an entry. |

[Set up the three website links, favorites and wallpaper](Setup.md#home-screen-controls)

### What the landscapes show

| Orbit Studio | FINORA spending | Growing Together memories |
|---|---|---|
| ![A night preview with Aurora and circular progress](screens/orbit-studio.jpg) | ![December spending intensity with 94 percent of the month elapsed and 89 percent of the budget used](screens/spending-map.jpg) | ![The grove at night with three recorded memories in the past 30 days](screens/memory-map.jpg) |

**YUTORI** grows wildflowers on active days. Hydration strengthens the waterfall. A week of consistency brings a shooting star outside daylight hours.

**FINORA** compares the share of the month elapsed with the share of budget used. In the example, 94% of the month has passed and 89% of the budget is used. The difference is five percentage points under pace. Brighter tiles show higher net spending. Future dates stay dim.

**Growing Together** adds blossoms as you log memories and complete care milestones. A lantern glows when care is due within seven days or overdue. The 30-day map counts dated memories.

The browser can animate these scenes. Scriptable draws a still image on each widget refresh. See [Orbit Studio and privacy](Setup.md#orbit-studio) for device settings.

## Screens *(Sample Data)*

| iPhone Home & Lock Screen | Home Screen Widgets (`cinema`, `finora-txns`, `actions`) |
|---|---|
| ![iPhone Home and Lock Screen](screens/iphone-portrait.jpg) | ![Watershed Dusk Home Screen Widgets](screens/watershed-dusk.jpg) |

| Detail View & Over-Cap State | Synchronized Dawn / Day / Dusk / Night |
|---|---|
| ![Detail View and Over-Cap State](screens/watershed-detail.jpg) | ![Synchronized Time of Day](screens/time-of-day.jpg) |

> Try it live in the browser: **[Phone preview & 1-tap download](https://asish312.github.io/YUTORI/orbit/)** · All screenshots show mock sample data only.

| Instrument | Watershed Scene | Purpose |
|---|---|---|
| **YUTORI** — *How I live* | Sanctuary Overlook Bench | Empty weathered cedar bench, single warm iron lantern, mossy trail, flowing waterfall and a rare meteor near new moon (seven-day rhythm in Detail) |
| **FINORA** — *What I sustain* | Lakeside Terrace Town | Quiet slate-and-timber terraces reflected in calm reservoir; `Tight` / `Over Cap` dim upper windows & bring mist, ripples & rain (labeled `Cap` / `Actual` / `Plan` / `20% kept` chart on Detail tap) |
| **Growing Together** — *Who I nurture* | Sheltered Forest Grove | Ancient oak & living sapling, grounded stone garden lantern, zero duplicate fireflies & Full Moon shaft (visit stage appears beside its date) |

By default, the clock sets the landscape for all three views. Dawn begins at 05:30, day at 09:00, dusk at 17:00 and night at 20:30 in device time. The four special photos (goal met, tight, over cap and overdue) use dusk lighting, so they appear only at dusk with privacy off. At other hours, the headline and dock still show status. Background refresh quiet hours are independent.

## A day in the valley

[Open the phone preview](https://asish312.github.io/YUTORI/orbit/) to try the Lock Screen and Home Screen together. Choose **Get Orbit** to download the Scriptable package. For the full landscape controls, open [preview.html](preview.html) offline and try **Motion on**, **Moon phase** or **Daily discoveries**. The controls use sample data. Motion starts off, pauses in Detail, and respects reduced motion and tab visibility.

| Widget parameter | What you see |
|---|---|
| `cinema` or `cinema,sky:natural` | Sunlight, clouds, mist, stars, estimated lunar phases, water reflections and occasional wildlife |
| `cinema,sky:universe` | Natural sky with occasional visits from Saturn on selected nights |
| `cinema,sky:minimal` | Still landscape, no extra atmospheric effects |
| `cinema,sky:natural,sim:18:30` | Dusk lighting for testing |

Scriptable draws one snapshot when iOS refreshes the widget. The local date and half-hour determine the view, so navigation keeps the same sky. The light and weather are artistic simulations. The lunar cycle uses an approximate synodic month. No location, weather service, additional downloads or extra refreshes are needed. Only the browser animates between snapshots.

The original photographs and `OrbitPlates_v4` cache are unchanged. The renderer blends the fixed planet into the surrounding sky using colours sampled from each photo. The Universe setting reveals the original planet on selected nights. A missing special photo falls back to the regular photo for the same hour, then to vector artwork.

The **`cinema`** dock switches between YUTORI, FINORA and Growing Together. **`details`** (also `finora-txns`) opens the four-tab deck with recent transactions, routine, family and daily summary. **`actions`** opens the 2×2 quick log.

### Keeping recent transactions up to date

Imagine paying for coffee at 10:50. A few minutes later the bank imports a metro ride from 08:15. Tap **FINORA** in Details. The coffee stays above the ride because Orbit sorts by the time of the transaction. The medium widget shows the three latest eligible transactions. **Map** shows the monthly budget comparison.

Tap the **↻** heading to read the ledger again. The clock beside it shows when Orbit prepared the snapshot, in device time. Each row shows the ledger date and time when available. If the read fails, **Cached** tells you how old the saved list is. Your original spreadsheet is unchanged by a refresh.

[Check the update steps and data sources](Setup.md#recent-transactions-and-water)

## Lock Screen

Start with **one rectangular Scriptable widget** running `Orbit`. Leave its parameter blank for `next`. It shows one cue across the three worlds. An optional circle defaults to `water` (litres logged today). Enter `oxygen` for activities completed against the daily goal. The inline version of `next` shows just the cue.

The Lock Screen uses fixed phrases. It never displays names, task titles, bill amounts, vaccine details, streaks or AI summaries. See [Lock Screen setup](Setup.md#lock-screen) for privacy, priority and reminder settings.

## Packaging

After editing Orbit.js or the scene images, run `node orbit/sync-preview.cjs` from the repository root. It refreshes both previews and builds [Orbit.scriptable](../docs/orbit/Orbit.scriptable) from the script alone. The [portrait demo](../docs/orbit/index.html) uses embedded images and sample data. Run `npm run validate` to check the script, download and demo stay in sync.

For browser checks, serve `docs/orbit` over HTTP. With Playwright and Chromium installed, run `node orbit/tests/widget-sandbox.cjs http://localhost:3000/` using the URL of that directory. The Pages workflow runs the same checks before and after deployment.

## Files

| File | Purpose |
|---|---|
| [Orbit.js](Orbit.js) | Scriptable 1.8+ widget, Keychain auth, Studio Menu, offline Outbox, Quick Log & Smart Capture |
| [Bridge.gs](Bridge.gs) | Read-only-in-code Apps Script connector (`ORBIT_DEFAULTS`, `verify`, `rotateKey`, `warmCache`, Gemini stories) |
| [CaptureGateway.gs](CaptureGateway.gs) | Separate opt-in write & AI-parse Apps Script project (`CAPTURE_DEFAULTS`, `ORBIT_WRITE_TOKEN`, `LockService`, idempotent `requestId`) |
| [appsscript.json](appsscript.json) / [appsscript.ai.json](appsscript.ai.json) / [appsscript.capture.json](appsscript.capture.json) | Apps Script manifests (Bridge Sheets-only, Bridge Gemini, Capture Gateway) |
| [Setup.md](Setup.md) | Clean from-scratch setup guide |
| [SHORTCUTS.md](SHORTCUTS.md) | iOS Shortcuts (`refresh`, `brief-text`, `capture`) |
| [TODO.md](TODO.md) | Remaining live checks & deferred native SwiftUI/WidgetKit roadmap |
| [screens/](screens/) | Rendered gallery screenshots (`iphone-portrait.jpg`, `watershed-dusk.jpg`, `watershed-detail.jpg`, `time-of-day.jpg`) using sample data only |
| [assets/](assets/) | 16 camera-locked `740×336` **Shared Watershed Trilogy** JPEG plates (`Dawn / Day / Dusk / Night` + state variants, `~481 KB` total, auto-cached once to `OrbitPlates_v4/`, pure-vector fallback offline) |
| [preview.html](preview.html) | Local browser mock preview *(download and open locally — GitHub displays `.html` as source code)* |
| [sync-preview.cjs](sync-preview.cjs) | Copies the shared renderer and JPEGs into the self-contained browser preview |
| [tests/verify-orbit.cjs](tests/verify-orbit.cjs) | Automated verification suite |

## Start Here

Follow [Setup.md](Setup.md).

## Verify Locally

Edit the `WATERSHED` configuration and drawing code in `Orbit.js`. Run `node orbit/sync-preview.cjs` after changing the shared region or images. Both distributed files work independently. The tests check the embedded source and images for drift.

```powershell
node orbit/tests/verify-orbit.cjs
```
