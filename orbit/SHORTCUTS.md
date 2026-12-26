# Orbit v2.0 — iOS Shortcuts & Real-Time Refresh Recipes

Apple throttles automatic WidgetKit refreshes (`refreshAfterDate` asks for 30 min, iOS may delay). These four **zero-cost** iOS Shortcuts turn Orbit into a practical, event-driven “real-time” system while keeping your credentials inside Scriptable’s iOS Keychain.

---

## Recipe 1 — Silent Background Refresh (`Orbit Refresh`)

Reusable helper shortcut called by your automations below.

1. Open **Shortcuts** → **+** → name it **`Orbit Refresh`**.
2. Add action: **Scriptable → Run Script**
   - **Script:** `Orbit`
   - **Parameter:** `refresh`
   - **Run In App:** `Off` *(critical — keeps it silent!)*
3. *(Optional)* Add **Get Dictionary Value** for key `ok` if you want to inspect success while testing.

---

## Recipe 2 — Hook Into Your Existing FINORA SMS Capture Shortcut *(Biggest Win)*

Whenever you log an expense/income SMS, your FINORA widget updates immediately instead of waiting for iOS.

1. Open your existing **FINORA SMS/Email Capture** Shortcut.
2. Scroll to the **very bottom** (after the backend confirms the transaction write).
3. Add action: **Run Shortcut** → **`Orbit Refresh`**.
   - *(Alternative without Recipe 1: add **Scriptable → Run Script** → `Orbit`, Parameter `refresh`, Run In App: `Off`.)*

> **Tip:** Also add a **Personal Automation** → **App → When [Wallet / Bank App] Is Closed → Run Immediately** → **`Orbit Refresh`**.

---

## Recipe 3 — Morning Orbit Brief *(Spoken or Notification Summary)*

Uses `Orbit.js` parameter **`brief-text`**, which fetches a fresh snapshot and outputs a crisp, privacy-aware 1–2 line summary (honoring `PFIS_HIDE_INCOME` and `HIDE_PERSONAL_DATA`).

1. Create a new Shortcut named **`Morning Orbit Brief`**.
2. Add **Scriptable → Run Script**:
   - **Script:** `Orbit`
   - **Parameter:** `brief-text` *(or `brief-text:private` to mask amounts & child details)*
   - **Run In App:** `Off`
3. Add **Show Notification**:
   - **Body:** `Script Result`
   - **Title:** `Orbit Brief`
4. *(Optional)* Add **Speak Text** → `Script Result` (nice while getting ready).
5. In **Shortcuts → Automation → +**:
   - Trigger: **Time of Day → 08:00 AM** *(or **Wake Up**)* · **Repeat Daily** · **Run Immediately**.
   - Action: **`Morning Orbit Brief`**.

---

## Recipe 4 — Evening YUTORI Wind-Down Check

Refreshes all widgets at night and gently prompts you only if your daily rhythm is quiet.

1. Create a Shortcut named **`Evening Orbit Sync`**.
2. Add **Scriptable → Run Script**:
   - **Script:** `Orbit`
   - **Parameter:** `brief-text:private`
   - **Run In App:** `Off`
3. Add **Show Notification** → Title `Evening Orbit`, Body `Script Result`.
4. Add **Automation → Time of Day → 09:00 PM** (or **Wind Down / Sleep Focus turns on**) → **Run Immediately** → **`Evening Orbit Sync`**.

---

## Recipe 5 — Optional `ntfy.sh` Push Alerts (Independent of Widgets)

For time-sensitive events (vaccine due in ≤3 days or overdue, 3+ FINORA review items, over-cap spend):

1. Install **ntfy** (free, open-source) on iPhone and subscribe to a **random hard-to-guess private topic** (e.g. `orbit-9x2k7m4p...`).
2. In your `Orbit Widget Bridge` Apps Script project:
   - Switch manifest to [`appsscript.ai.json`](appsscript.ai.json) *(adds `script.external_request`)*.
   - Set Script Property `NTFY_TOPIC_URL` = `https://ntfy.sh/<your-random-topic>`.
   - Run **`previewAlerts`** first in the Apps Script Editor to verify what would fire (read-only dry run, zero push sent).
   - Add a **daily Apps Script Trigger** for **`checkAlerts`** between **08:00–09:00 AM IST**.

---

## Troubleshooting Shortcuts

| Symptom | Cause | Fix |
|---|---|---|
| “Scriptable could not run in background” | `Run In App` left `On` or iOS locked Keychain | Set `Run In App: Off`; note Scriptable may wait if phone is strictly locked before first unlock |
| Empty `Script Result` | Old script version cached in Scriptable | Open Scriptable, verify `Orbit.js` includes `brief-text`, run once in-app |
| Refresh takes > 8s | Cold Google Apps Script read | Enable the 15-minute `warmCache` trigger in Apps Script |
| Amounts appear in Morning Brief | Used `brief-text` instead of masked mode | Use `brief-text:private`, or set `FINORA_HIDE_INCOME=TRUE` server-side |
