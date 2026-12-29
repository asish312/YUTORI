# Orbit (`v1.0`)

One **Medium** iPhone Scriptable widget (`cinema`) backed by your three Google Sheets — matte obsidian, zero duplicates, deterministic math, opt-in Gemini stories, and opt-in separate quick capture.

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
| **Growing Together** — *Who I nurture* | Sheltered Forest Grove | Ancient oak & living sapling, grounded stone garden lantern, zero duplicate fireflies & Full Moon shaft (`nextStage` tag on Detail tap) |

The clock sets the landscape for all three views. Dawn begins at 05:30, day at 09:00, dusk at 17:00 and night at 20:30 in device time. The four special photos (goal met, tight, over cap and overdue) use dusk lighting, so they appear only at dusk with privacy off. At other hours, the headline and dock still show status. Background refresh quiet hours are independent.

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

All three live inside one widget (`cinema`) with a 5-control dock: `‹` | `YUTORI` | `FINORA` | `GROWING` | `›`. Optional companion widgets: **`finora-txns`** (last 3 transactions + `+ Cash`) and **`actions`** (2×2 Quick Capture dock).

## Lock Screen

Start with **one rectangular Scriptable widget** running `Orbit`. Leave its parameter blank for `next`. It shows one cue across the three worlds. An optional circle defaults to `water` (litres logged today). Enter `oxygen` for activities completed against the daily goal. The inline version of `next` shows just the cue.

The Lock Screen uses fixed phrases. It never displays names, task titles, bill amounts, vaccine details, streaks or AI summaries. See [Lock Screen setup](Setup.md#lock-screen) for privacy, priority and reminder settings.

## Packaging

After editing Orbit.js or the scene images, run `node orbit/sync-preview.cjs` from the repository root. It refreshes both previews and builds [Orbit.scriptable](../docs/orbit/Orbit.scriptable) from the script alone. The [portrait demo](../docs/orbit/index.html) uses embedded images and sample data. Run `npm run validate` to check the script, download and demo stay in sync.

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
