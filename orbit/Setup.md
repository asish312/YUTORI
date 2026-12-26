# Orbit v3.3 — From-Scratch Build & Setup Guide

Everything you need to go from **zero to live Obsidian Black OLED widgets** on your iPhone connected to your three separate Google Sheets — without changing any of your existing apps (`FINORA-Living-World`, `GrowingTogether`, `YUTORI`).

---

## Step 1 — Preview on Your Computer (Optional, 30 sec)

Open [`preview.html`](preview.html) in any browser to inspect all 5 states (`Tight`, `On Pace`, `Visit Today`, `Overdue`, `All Clear`), time-of-day flips (`Morning` / `Midday` / `Dusk` / `Night`), **Mask ON/OFF**, and **Lock Screen ₹ ON/OFF**.

---

## Step 2 — Run Demo Mode on Your iPhone (2 min)

1. Install **Scriptable** from the iOS App Store.
2. Open [`Orbit.js`](Orbit.js) from GitHub (`asish312/YUTORI` → `orbit/Orbit.js` → **Raw** → **Select All → Copy**).
3. Open **Scriptable** on iPhone → tap **`+`** (top right) → paste the entire code → rename the script to **`Orbit`**.
4. Tap **▶** to open the **Orbit v3.3 Studio Menu** and preview all 4 widgets in demo mode.
5. Add widgets to your Home Screen: long-press wallpaper → **Edit → Add Widget → Scriptable**:

| Page / Slot | Size | Script | Parameter |
|---|---|---|---|
| **Page 1 (Top)** | **Medium** | `Orbit` | `finora` |
| **Page 1 (Left)** | **Small** | `Orbit` | `family` |
| **Page 1 (Right)** | **Small** | `Orbit` | `yutori` |
| **Page 2 or Smart Stack** | **Medium** | `Orbit` | `brief` |

> **Optional Lock Screen:** Long-press Lock Screen → **Customize → Add Scriptable** (Inline / Circular / Rectangular) with `finora`, `family`, `yutori`, or `brief`. Exact `₹` amounts are **hidden by default** on Lock Screen unless you explicitly append `:amounts`.

---

## Step 3 — Find Your 3 Google Sheet IDs (2 min)

Open each of your three private Google Sheets in a browser. Copy the long ID between `/d/` and `/edit` in the URL:

```text
https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID_HERE/edit
```

Note down:
1. **FINORA** Sheet ID
2. **GrowingTogether** Sheet ID
3. **YUTORI** Sheet ID

---

## Step 4 — Create the Read-Only `Orbit Widget Bridge` (5 min)

1. Open [script.google.com/home](https://script.google.com/home) (signed into the Google account that owns all 3 sheets).
2. Click **New project** → click *Untitled project* → rename to **`Orbit Widget Bridge`**.
3. Replace everything inside `Code.gs` with [`Bridge.gs`](Bridge.gs) → **Save** (`Ctrl+S`).
4. Click **Project Settings** (gear icon on the left) → check **Show "appsscript.json" manifest file in editor**.
5. Back in the **Editor** (`< >` icon), click `appsscript.json` and paste [`appsscript.json`](appsscript.json) *(strictly read-only Sheets scope)* → **Save**.
   - *(Only switch to [`appsscript.ai.json`](appsscript.ai.json) later if you enable Gemini micro-brief or `ntfy.sh` push alerts.)*
6. In **Project Settings → Script properties → Add script property**, add:

| Property | Required | Value |
|---|---|---|
| `FINORA_SHEET_ID` | Yes | FINORA Sheet ID |
| `FINORA_MONTHLY_CAP` | Recommended | Your monthly spending cap, e.g. `69000` |
| `FINORA_UNPAID_COMMITMENTS` | Optional | Unpaid fixed bills/EMIs left this month, e.g. `5600` |
| `FINORA_HIDE_INCOME` | Optional | `TRUE` to redact all `₹` amounts server-side |
| `FAMILY_SHEET_ID` | Yes | GrowingTogether Sheet ID |
| `CHILD_NAME` | Optional | Display name *(stored only in private Script Properties; auto-masked if `HIDE_PERSONAL_DATA=TRUE`)* |
| `FAMILY_HIDE_PERSONAL` | Optional | `TRUE` to redact name/age/vaccine details server-side |
| `YUTORI_SHEET_ID` | Yes | YUTORI Sheet ID |
| `YUTORI_GOAL` | Optional | Leave blank to auto-count enabled `Activity_Config` rows |
| `TZ` | Optional | `Asia/Kolkata` |
| `CACHE_TTL_SEC` | Optional | `600` *(10 min server cache)* |

---

## Step 5 — Verify & Generate Your Private Token (2 min)

In the Apps Script **Editor** toolbar dropdown:

1. Select **`verify`** → click **Run** → approve the **read-only Google Sheets** permission prompt.
   - Check the **Execution log**: confirm `finora.ok: true`, `family.ok: true`, `yutori.ok: true` *(no secrets or amounts are printed)*.
2. Select **`rotateKey`** → click **Run**.
   - Copy the **64-character hex `ORBIT_TOKEN`** printed in the log (store it safely; never commit it to GitHub).
3. *(Optional)* Select **`previewAlerts`** → click **Run** to dry-run alert logic safely.

---

## Step 6 — Deploy as a Web App (1 min)

1. Click **Deploy → New deployment**.
2. Gear icon next to *Select type* → choose **Web app**.
3. Settings:
   - **Description:** `Orbit Bridge v3.3`
   - **Execute as:** **`Me`**
   - **Who has access:** **`Anyone`** *(required so Scriptable can POST without browser OAuth; protected by constant-time POST-body `ORBIT_TOKEN` — never put the token in the URL)*
4. Click **Deploy** → copy the **Web app URL** (ends in **`/exec`**).

---

## Step 7 — Connect Your iPhone (1 min)

1. Open **Scriptable** on iPhone → run **`Orbit`**.
2. Tap **Connect / Edit Bridge Credentials**.
3. Paste:
   - **Bridge Web App URL:** your `/exec` URL
   - **ORBIT_TOKEN:** your 64-char hex key
   - **Optional app URLs:** your private `FINORA`, `GrowingTogether`, and `YUTORI` web app URLs *(tapping each widget opens its app)*
4. Tap **Save & Test** → you should see **`Connected! Responded in ...ms.`**
5. Return to your Home Screen — every Orbit widget now displays your live Obsidian Black data!

---

## Step 8 — Make It Feel “Real-Time” (3 min)

1. **Apps Script 15-min warm cache (critical for speed):**
   - Left sidebar → **Triggers (clock icon) → Add Trigger**:
     - Function: **`warmCache`**
     - Event source: **Time-driven** → **Minutes timer** → **Every 15 minutes** → **Save**.
   - Drops iPhone fetch times from ~6s cold starts to **~300–600ms**.
2. **iOS Shortcuts event-driven refresh:**
   - Follow [`SHORTCUTS.md`](SHORTCUTS.md) to hook **`Orbit` (`refresh`, Run In App: Off)** into the end of your existing **FINORA SMS capture Shortcut** + morning/evening automations (`brief-text`).

---

## Updating Later

- **When `Bridge.gs` changes:** Paste updated code → **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. *(Saving alone does not update `/exec`!)*
- **When `Orbit.js` changes:** Paste updated `Orbit.js` into your `Orbit` script in Scriptable — your Keychain credentials remain intact.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `UNAUTHORIZED` | Token mismatch or trailing space | Re-run `rotateKey`, re-paste exact 64-char hex in Scriptable |
| `BRIDGE_NOT_CONFIGURED` | `ORBIT_TOKEN` missing or `<24` chars | Run `rotateKey` in `Bridge.gs` |
| `NETWORK_TIMEOUT` | Cold Apps Script read > 8s | Add the 15-min `warmCache` trigger (Step 8) |
| GrowingTogether shows `All caught up` | Sheet name changed in workbook | Check `APP CONFIG` `C. SOURCE REGISTRY`, then run `verify` |
| Changes didn’t show up on iPhone | Old Web App deployment or iOS throttle | Deploy **New version**, then run `Orbit` → **Force Refresh Live Data** |
| Want to hide ₹ or child details everywhere | Shared/public viewing | Append `:private` to widget parameter, or set `FINORA_HIDE_INCOME=TRUE` / `FAMILY_HIDE_PERSONAL=TRUE` |
