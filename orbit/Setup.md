# Orbit Setup Guide (`v1.0`)

[Try the portrait demo](https://asish312.github.io/YUTORI/orbit/) or [download Orbit.scriptable](https://asish312.github.io/YUTORI/orbit/Orbit.scriptable) on your iPhone. The same script powers the Home Screen and Lock Screen. The demo wallpaper and sample controls stay in the browser.

> **CRITICAL — 2 separate Apps Script projects:** Never put `Bridge.gs` and `CaptureGateway.gs` in the same project (Apps Script only runs one `doPost()` per project).
> ```text
> Project 1: Orbit Widget Bridge   → Bridge.gs         → URL #1 ("orbit-bridge")          → ORBIT_TOKEN       → Connect Read Bridge
> Project 2: Orbit Capture Gateway → CaptureGateway.gs → URL #2 ("orbit-capture-gateway") → ORBIT_WRITE_TOKEN → Connect Quick Capture
> ```

> **Why `preview.html` shows code on GitHub:** GitHub displays `.html` files as source text. Download [preview.html](preview.html) and open it locally in Chrome/Safari to preview the mock UI — or skip it and preview live inside Scriptable on your iPhone (Step 1).

---

## Which Widgets You Can Add on iPhone

| Widget | Size | Script | Parameter | When Interacting |
|---|---|---|---|---|
| **Main (Recommended)** | **Medium** | `Orbit` | `cinema` | **`Run Script`** |
| **Four-tab detail deck** *(optional)* | **Medium** | `Orbit` | `details` or `finora-txns` | **`Run Script`** |
| **Quick Capture Dock** *(optional)* | **Small / Medium** | `Orbit` | `actions` | **`Run Script`** |

### Home Screen controls

Update Scriptable and replace the contents of the existing **Orbit** script with [Orbit.js](Orbit.js). Keep its name and parameters. The controls use [Scriptable widget actions](https://scriptable.app/docs/reference/widgetstack/#setactiontitle-options) on supported iOS and iPadOS 17+ widgets. Older versions may open Scriptable for navigation. Tap the labeled controls because iOS may launch the app from empty space.

1. **Website links.** The three apps have [individual destinations](#website-links). Keep your existing connections. Use **Orbit → Website links** to check or change one.
2. **Direct logging.** Connect Quick Capture once. Tap the water control to log 500 ml. On the YUTORI tab, **Done** applies to the item beside it. A late second tap cannot complete the next task. The Map button appears where history is available.
3. **Optional favorites.** In **Orbit → Quick Log favorites**, save a merchant, amount and optional category, a repeatable memory title, or both. Clear the corresponding fields to remove a favorite. These settings stay in Keychain. Favorites require a connected data source and Full privacy mode. Tap the Actions tile and confirm within two minutes. **Cancel** abandons the save. For a different entry, tap **Custom entry ↗**. Free-form entries and AI dictation use Scriptable. The small widget has one shared link for ordinary taps. Choose medium for individual form links.
4. **Wallpaper.** For the quickest change, select **Transparent** in **Orbit Studio → Background**. To control the blur and text contrast, use [Wallpaper setup](#wallpaper-setup).

The new controls use the existing bridge and capture endpoints. For older installations missing water or ledger updates, see [Recent transactions and water](#recent-transactions-and-water).

### Wallpaper setup

Choose the background that suits your Home Screen.

| Background | How it works |
|---|---|
| Standard | Orbit artwork and dark panels. This is also the fallback when a crop is missing. |
| Transparent | [Scriptable’s system background](https://scriptable.app/docs/reference/listwidget/#backgroundstyle) follows the wallpaper on iOS or iPadOS 27.2 and later. iOS can add an outline or glass effect. Older systems retain the artwork. |
| Wallpaper match | A still crop of the wallpaper at each widget position, shaded for contrast. |
| Wallpaper blur | The same crop with adjustable softness and shade. Try this for detailed photos or bright wallpaper. |

**Set up both still backgrounds once on iPhone**

1. Touch and hold an empty area of the Home Screen until the icons move. Swipe to the blank page on the far right. Take a full portrait screenshot. Avoid icons, notifications and personal details.
2. Run **Orbit → Wallpaper setup → Choose screenshot** and select that image. This step takes place in Scriptable.
3. Drag **Cinema**, **Details** and **Actions** over the places where the widgets sit. The default layout uses two medium rows and a small widget at bottom left. For medium Actions, set its row with the square. The wider crop is centered on that row.
4. Start with **Size 100%**, **Blur 15** and **Shade 52%**. Increase Shade for bright photos. Tap **Show unblurred** to compare. Adjust Size if the frames do not line up with your icon grid.
5. Tap **Done** and then **Save & use blur** or **Save & use wallpaper match**. The widgets pick up the background on their next refresh. To switch later, open **Orbit Studio → Background** and select **Save on this device**.

Use the plain parameters `cinema`, `details` and `actions` to follow Studio. A widget with an explicit background overrides Studio. For example, use `cinema,background:standard` to keep the scenery while the other two use blur. You can keep your existing step and water goals.

Orbit processes the image locally and stores only the shaded crops in its local library. It sends no wallpaper to the bridges. **Wallpaper setup → Remove saved backgrounds** removes those crops. The screenshot in Photos remains under your control. Repeat setup after changing your wallpaper, display zoom or widget positions. The Lock Screen keeps its system background.

### Website links

Run **Orbit → Website links**. Each app has a named entry. Select it to see the entire address, open it, edit it, restore the default or turn off its link. Scriptable keeps existing custom links in Keychain. A previously empty field uses the project default. If a saved link is wrong, select **Use default** for just that app.

| App | Default destination | Linked Lock Screen cue |
|---|---|---|
| YUTORI | [yutori.hello-ishavipanda.workers.dev](https://yutori.hello-ishavipanda.workers.dev/) | Tasks, habits or water |
| FINORA | [finora-living-world.hello-ishavipanda.workers.dev](https://finora-living-world.hello-ishavipanda.workers.dev/) | Payments, spending or reviews |
| Growing Together | [growingtogether.hello-ishavipanda.workers.dev](https://growingtogether.hello-ishavipanda.workers.dev/) | Care schedule |

Each ↗ opens the destination for the visible world. The site controls sign-in and access. Orbit sends no task names, transaction amounts or tokens in these links. **Connect Read Bridge** has two fields for reading data. **Connect Quick Capture** has a separate endpoint and write token for logging. Keep these credentials out of website links.

For a quick setup choose **Run Script** on all three Home Screen widgets. Use `cinema`, `details` and `actions`. Save shared targets once in **Orbit Studio → Goals**. Remove individual `steps:` and `water:` overrides if you want the shared targets to apply everywhere. Try `next` in the rectangle and `oxygen` in the circle for a reminder and habit progress.

### Orbit Studio

Run **Orbit** in Scriptable, scroll to **Orbit Studio**, then select **Preview Cinema** to see your choices. **Save on this device** keeps them in Keychain. Your existing three widgets pick up the changes on refresh. You can set step and water goals once here. Cinema starts with 8,000 steps and 2.5 L as display targets.

Appearance, progress, detail level, lighting and opening scene control Cinema. Automatic focus chooses a scene from the day's priorities. Choosing a different scene in Studio resets that selection. Tap the footer to browse at any time. Explicit widget options override style defaults.

In **Details**, tap **Map** on YUTORI or Growing for 30 days of activity or memories. FINORA shows daily net spending this month and compares elapsed time with budget used, including committed bills already in the budget calculation. The grid reads left to right from the oldest date. The outline marks today. Tap **List** to return. On the phone, tapping the map itself also returns to the list. The map is available only for visible data from a compatible read bridge. Individual day inspection is a browser feature.

**Discreet** keeps routines visible and masks finance, family and brief details. **Private** also masks routines. These settings apply to the three Home Screen widgets above. The global Privacy Mask covers the Lock Screen too. Widget parameters and source privacy settings can always restrict what appears.

**Optional modifiers** (comma-separated in Parameter)
- `steps:8000,water:2.5` shows your daily targets in steps and litres on Cinema and Details. Quick log also accepts the water target.
- `order:cash-water-memory-capture` sets the reading order of Quick log. Include all four keys once. The `capture` key opens Smart Capture.
- `pack:cinema` *(default)* · `pack:obsidian` · `pack:aurora` · `pack:minimal`
- `background:standard` · `background:transparent` · `background:wallpaper` · `background:blur`
- `progress:bars` · `progress:rings` · `progress:dots` · `progress:none`
- `density:calm` · `density:balanced` · `density:detailed`
- `landscape:auto` · `landscape:seasonal` · `landscape:dawn` · `landscape:day` · `landscape:dusk` · `landscape:night`
- `focus:auto` · `focus:yutori` · `focus:finora` · `focus:growing`
- `discreet` keeps only routine details visible
- `font:editorial` *(default)* · `font:modern` · `font:compact`
- `sky:natural` (default) · `sky:universe` (occasional Saturn) · `sky:minimal` (still scenery)
- `sim:18:30` sets a test time. Remove it to follow the device clock.
- `sheet:yutori` · `sheet:finora` · `sheet:growing`
- `:private` — masks amounts, child name/age, habits, curves, and story details

Use **Get Orbit** in the sandbox to copy parameters such as `cinema,steps:8000,water:2.5`, `details,private` or `actions,water:2.5,order:cash-water-memory-capture`. The browser clears sample records on reload and remembers saved styles until Reset. Its **Undo** affects only your current session.

### Recent transactions and water

- In the medium `details` or `finora-txns` widget, tap **FINORA** or the **↻** heading for a new read. The action bypasses both caches without submitting queued entries. Older Scriptable versions open a medium preview. Use **Force Refresh** in Scriptable to retry pending writes too.
- The clock beside the ledger heading shows when the snapshot was generated in device time. Rows use the configured ledger time zone. A missing time means the ledger only supplied a date. iOS controls when widgets redraw, including the overnight pause.
- Orbit reads **Transaction Log** across month boundaries. The medium list shows three entries, newest first. Transfers and card payments can appear in this list without increasing personal spending. The list skips future dates, undated entries, zero amounts, ordinary opening balances, voided or ignored entries, rejected rows, duplicates, provisional rows and source conflicts. Check FINORA if a payment has not reached the ledger yet.
- After a successful Quick Capture, the next widget read requests a fresh snapshot. Today's water is the sum of valid, distinct `WATER_LITRES` observations in `Raw_Events`. If there are none, Orbit uses the imported `Health_Daily_Metrics.water_litres` daily total. This avoids adding a mirrored total twice. A missing value still shows **Tap to log**.

### Quick log and retries

For one-tap water logging, connect Quick Capture. The tile keeps **+500 ml** as the action. Its subtitle shows what remains against your saved goal, **Goal met**, or **Sync pending**. A missing reading stays unknown. You can still record water after reaching the target. A second tap within 4.5 seconds is ignored. Check the widget status for saved, queued or failed entries. Synced totals update with the next fresh snapshot. Older Scriptable versions can open the app for navigation or confirmation. If the small widget supports only one link, it opens the Quick Log menu.

Orbit keeps up to 25 unsynced entries on the device. When the queue is full, a new offline entry fails and existing entries stay intact. Open Orbit in Scriptable and use **Force Refresh** to retry, or **Review queued retries** to cancel an individual retry. A request that timed out may already have reached Sheets. Cancelling the retry leaves any saved row intact.

## Lock Screen

1. For a new installation, open [Orbit.scriptable](https://asish312.github.io/YUTORI/orbit/Orbit.scriptable) in Scriptable. For an existing installation, replace the script contents with [Orbit.js](Orbit.js) and keep the same name. Run **Orbit → Preview Lock Screen**. Orbit labels sample data until you connect a read Bridge.
2. Customize the iPhone Lock Screen. Add a rectangular Scriptable widget under the clock, choose the `Orbit` script and leave the parameter blank for Next Up. For just the headline, use `next` inline above the clock instead.
3. Optionally add one circular Scriptable widget with the same script. Leave the parameter blank for `water` (litres recorded today) or enter `oxygen` for habit progress. A recorded zero appears as **0 L**. **No log** means the YUTORI snapshot has no water total for today. **No data** means the source or reading was unavailable or invalid. **Queued** marks water waiting to sync. Privacy and stale or offline states take priority.

The **open task count** includes YUTORI tasks dated today or earlier and tasks without a date. Check **Details → YUTORI** for the title. The Lock Screen keeps it private.

**Privacy.** The cue can reveal a category such as care or spending. Use `next:private` to hide it, or enable the global Privacy Mask to hide all widgets including circles. Lock Screen widgets ignore `:amounts`, use fixed phrases and never log entries. A cue can link to the relevant configured app URL.

**Priority.** Next Up checks overdue or same-day care, a payment dated today, an open commitment, tomorrow’s care, spending over plan, a time-appropriate unfinished activity, then pending reviews and routine progress. Between 23:00 and 06:00 device time it shows “Rest well” on refresh. Circles with explicit measurements remain available. Missing, stale or prior-day data cannot produce an “All clear” for the combined view. Refresh timing is controlled by iOS. Try `next,sim:18:30` for a test, then remove the simulated time.

### Automatic bill reminders

On an existing installation, update the read [Bridge.gs](Bridge.gs) deployment once, then use **Force Refresh**. The Capture Gateway stays unchanged. Leave `FINORA_NEXT_PAYMENT_DATE` unset.

Orbit reads the **Recurring Commitments** table in FINORA’s **Config** sheet (R–AC). Enter the obligation, cadence, next payment date and **Confirmed** verification status in FINORA. Monthly, quarterly and annual schedules advance from that date, with short months capped at the last day. Start and end dates constrain the schedule. For other cadences Orbit uses the recorded date only. The earliest eligible date supplies one countdown even if several bills fall on the same day. Cinema and Details show the next seven days, and the Lock Screen can remind you on the day.

A reminder indicates a scheduled payment. An early payment might still show until you update the schedule in FINORA. This calculation never changes the spending balance. The optional legacy property is a one-off fallback when there is no eligible schedule. Remove any example date you copied. FINORA privacy settings suppress the reminder.

---

## Updating an existing installation

1. Replace [Bridge.gs](Bridge.gs) in your existing **Orbit Widget Bridge** Apps Script project. Select **Deploy → Manage deployments → Edit → New version → Deploy** to keep the same URL. This supplies the history maps. No additional properties or spreadsheet columns are needed.
2. Replace the contents of the existing **Orbit** script in Scriptable with [Orbit.js](Orbit.js). Keep the same name, connections and cached images.
3. Run **Force Refresh**, then open **Orbit Studio**. In the medium Details widget, check **Map** on a tab with visible history. The separate Quick Capture Gateway is unchanged.

[Try the browser sandbox](https://asish312.github.io/YUTORI/orbit/) with fictional data and optional motion.

## Step 1 — Install `Orbit.js` on iPhone

1. Install **Scriptable** from the App Store.
2. Open [the portrait preview](https://asish312.github.io/YUTORI/orbit/) in Safari. Choose **Get Orbit** and download **Orbit.scriptable**.
3. Open the file in Scriptable and add **Orbit**. If the import is unavailable, copy [Orbit.js](Orbit.js) from the GitHub Raw view into a new script named **Orbit**.
4. Tap **▶** to open the **Orbit v1.0** menu → tap **`Sync Diorama Plates`** (downloads all 16 `~481 KB` camera-locked Shared Watershed Trilogy plates — synchronized `Dawn / Day / Dusk / Night` + state variants — once into `OrbitPlates_v4/`; automatic pure-vector fallback if skipped) → tap **`Preview Orbit`**. *(Front view shows pure living world; tap the headline for the Detail view with labeled charts.)*
5. Add the **Medium** widget to your Home Screen using the table above.

---

## Step 2 — Deploy `Orbit Widget Bridge` (Read-Only Connector)

1. Open [script.google.com/home](https://script.google.com/home) (signed into the Google account that owns all 3 sheets).
2. Create a **New project** → rename to **`Orbit Widget Bridge`**.
3. Replace `Code.gs` with the contents of [Bridge.gs](Bridge.gs) → **Save**.
4. Open **Project Settings** (gear icon):
   - Check **Show "appsscript.json" manifest file in editor**.
   - In **Editor → `appsscript.json`**, paste [appsscript.ai.json](appsscript.ai.json) *(if using Gemini stories)* or [appsscript.json](appsscript.json) *(Sheets only)* → **Save**.
     *(Both use the `spreadsheets` scope because `SpreadsheetApp.openById()` requires it; `Bridge.gs` makes zero writes.)*
   - Under **Script properties**, add the **3 required Sheet IDs** (the ID between `/d/` and `/edit` in each sheet URL):

| Required Property | Value |
|---|---|
| `FINORA_SHEET_ID` | FINORA Google Sheet ID |
| `FAMILY_SHEET_ID` | GrowingTogether Google Sheet ID |
| `YUTORI_SHEET_ID` | YUTORI Google Sheet ID |

**Optional properties** *(all fall back automatically to `ORBIT_DEFAULTS` in `Bridge.gs` when omitted)*:

| Property | Default | Purpose |
|---|---|---|
| `TZ` | `Asia/Kolkata` | Timezone |
| `CACHE_TTL_SEC` | `2700` | Server cache TTL in seconds (`60–21600`) |
| `QUIET_HOURS_ENABLED` | `FALSE` | Set `TRUE` to skip overnight `warmCache()` runs (`QUIET_START_HR=23`, `QUIET_END_HR=6`) |
| `GEMINI_ENABLED` | `FALSE` | Set `TRUE` for Gemini stories *(requires `GEMINI_API_KEY`; default `GEMINI_MODEL=gemini-2.5-flash`)* |
| `FINORA_MONTHLY_CAP` | `0` | Monthly spending cap (`0` = derive from sheet) |
| `FINORA_UNPAID_COMMITMENTS` | `0` | Optional manual reserve. Count only current unpaid amounts outside recorded spending. |
| `FINORA_NEXT_PAYMENT_DATE` | *(unset)* | Legacy one-off fallback only. Leave unset when using FINORA schedules. |
| `FINORA_HIDE_INCOME` | `FALSE` | Redact all `₹` amounts server-side *(never weakens sheet `PFIS_HIDE_INCOME=TRUE`)* |
| `FAMILY_HIDE_PERSONAL` | `FALSE` | Redact child/vaccine details server-side *(never weakens sheet `HIDE_PERSONAL_DATA=TRUE`)* |
| `CHILD_NAME` | `Little one` | Optional name override. Omit to use Growing Together’s APP CONFIG name. |
| `CARE_TAB` | `Immunisation Schedule` | Override vaccination sheet name if renamed |
| `YUTORI_GOAL` | `0` | Daily activity target (`0` = auto-count enabled `Activity_Config` rows) |
| `FINORA_EXCLUDE_TXN_IDS` | *(leave unset)* | Comma-separated pass-through txn IDs *(Apps Script disallows saving empty values; leave unset or use `NONE`)* |
| `GEMINI_API_KEY` | *(secret, unset)* | Google AI Studio key (only needed if `GEMINI_ENABLED=TRUE`) |

> Optional: Run **`initDefaultProperties`** once from the editor dropdown to populate missing non-empty defaults visibly in Project Settings without overwriting any existing value.

5. From the Editor function dropdown:
   - Run **`verify`** → approve permissions → confirm `finora.ok`, `family.ok`, `yutori.ok` are `true` *(lists keys still using defaults in `usingDefaults`)*.
   - Run **`rotateKey`** → open **Project Settings → Script properties** and copy the generated **`ORBIT_TOKEN`** (64-char hex). Never put it in URLs or files.
6. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone` *(auth is enforced via POST JSON body `ORBIT_TOKEN`)*
   - Click **Deploy** and copy the **`/exec`** URL.
7. Left sidebar → **Triggers → Add Trigger**:
   - Function: **`warmCache`**
   - Event source: **Time-driven → Minutes timer → Every 15 minutes** → **Save**.

---

## Step 3 — Connect iPhone to Bridge

1. Open **Scriptable** → run **`Orbit`**.
2. Tap **`Connect Read Bridge`**.
3. Fill in:
   - **Bridge Web App URL (`https://.../exec`):** your Bridge `/exec` URL
   - **ORBIT_TOKEN (64-char hex):** from Step 2.5
4. Tap **`Save & Test`** → confirm `Connected · Snapshot received in ...ms`.
5. Return to your Home Screen — tapping the dock switches `‹` | `YUTORI` | `FINORA` | `GROWING` | `›`.

> **Night-Sleep:** Background refreshes automatically pause between `23:00–05:59` and resume at `06:00` (manual taps stay instant).

---

## Step 4 — Deploy `Orbit Capture Gateway` (Optional Quick Inputs)

Only needed if you want **`+0.5L` water**, **Quick Log**, or **AI Smart Capture** writing back to your sheets. Deploy as a **separate** Apps Script project so read and write tokens stay isolated.

1. Create a **New project** at [script.google.com/home](https://script.google.com/home) → rename to **`Orbit Capture Gateway`**.
2. Replace `Code.gs` with [CaptureGateway.gs](CaptureGateway.gs) and `appsscript.json` with [appsscript.capture.json](appsscript.capture.json) → **Save**.
3. In **Project Settings → Script properties**, add:
   - **Required:** `FINORA_SHEET_ID`, `FAMILY_SHEET_ID`, `YUTORI_SHEET_ID`
   - **Optional:** `TZ` *(default `Asia/Kolkata`)*, `GEMINI_MODEL` *(default `gemini-2.5-flash`)*, `GEMINI_API_KEY` *(only for AI Smart Capture)*
   - *(Optional: run `initCaptureDefaultProperties` once to populate missing non-empty defaults.)*
4. Run **`rotateCaptureKey`** → copy **`ORBIT_WRITE_TOKEN`** from Script Properties.
5. Run **`verifyCaptureGateway`** → confirm all 5 sheet checks return `ok: true`.
6. **Deploy → New deployment → Web app:** Execute as **`Me`**, Who has access **`Anyone`** → copy the Capture **`/exec`** URL.
7. On iPhone → run **`Orbit`** → tap **`Connect Quick Capture`** → paste Capture `/exec` URL + `ORBIT_WRITE_TOKEN` → **`Save & Test`**.

*(Tip: see [SHORTCUTS.md](SHORTCUTS.md) to trigger `refresh`, `brief-text`, or `capture` from iOS Shortcuts / Action Button.)*

---

## Updating Code Later

- **Bridge / Capture Gateway:** Paste updated `.gs` → **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy** *(saving alone does not update `/exec`)*.
- **Scriptable (`Orbit.js`):** Paste updated code into your `Orbit` script — Keychain credentials stay intact.

---

## Troubleshooting

If the Orbit menu says **Enable Privacy Mask**, the global switch is off. Check **Orbit Studio → Home privacy** and the individual widget options as well. Check **Edit Widget → Parameter**. Older releases mask unknown options, including goals and shortcut order. Use `cinema`, `details` and `actions` until you update the existing script. If only Growing is masked, check `HIDE_PERSONAL_DATA` in Growing Together’s APP CONFIG and `FAMILY_HIDE_PERSONAL` in the read Bridge. Either can require masking. Keep any privacy restrictions you intend.

| Error / Symptom | Fix |
|---|---|
| `UNAUTHORIZED` | Re-run `rotateKey` (or `rotateCaptureKey`) and re-paste exact token in Scriptable |
| `BRIDGE_NOT_CONFIGURED` / `GATEWAY_NOT_CONFIGURED` | Token missing or `<24` chars — run `rotateKey` / `rotateCaptureKey` |
| `HTML_RESPONSE` | Web app access is not set to **`Anyone`**, or wrong URL (must end in `/exec`) |
| `REQUEST_ERROR` | Add the 15-min `warmCache` trigger and re-check with **`Diagnostics`** |
| Tapping widget opens Scriptable instead of switching tabs | Set widget **When Interacting** to **`Run Script`** |
| Widget shows stale numbers | Run **`Orbit`** → **`Force Refresh`**, or deploy a **New version** after editing `.gs` |
