# Orbit Shortcuts (`v1.0`)

Apple controls automatic widget refresh timing. These optional iOS Shortcuts add event-driven refreshes, spoken/notification summaries, and quick capture.

---

## 1. Silent Refresh (`Orbit Refresh`)

1. **Shortcuts → +** → name it **`Orbit Refresh`**.
2. Add **Scriptable → Run Script**:
   - **Script:** `Orbit`
   - **Parameter:** `refresh`
   - **Run In App:** `Off`
3. *(Optional)* Add **`Run Shortcut → Orbit Refresh`** at the end of your existing **FINORA SMS/Email Capture** Shortcut, or trigger it when closing a banking/wallet app.

---

## 2. Morning / Evening Summary (`brief-text`)

1. **Shortcuts → +** → add **Scriptable → Run Script**:
   - **Script:** `Orbit`
   - **Parameter:** `brief-text` *(or `brief-text:private` to mask amounts and child details)*
   - **Run In App:** `Off`
2. Add **Show Notification** (Title `Orbit`, Body `Script Result`) and optionally **Speak Text**.
3. Attach to a daily **Personal Automation** (e.g. `08:00 AM` / `09:00 PM`, **Run Immediately**).

---

## 3. One-Tap Smart Capture (`capture`)

Requires [CaptureGateway.gs](CaptureGateway.gs) deployed (see [Setup.md Step 4](Setup.md#step-4--deploy-orbit-capture-gateway-optional-quick-inputs)).

1. **Shortcuts → +** → add **Scriptable → Run Script**:
   - **Script:** `Orbit`
   - **Parameter:** `capture`
   - **Run In App:** `On` *(shows AI preview & mandatory Confirm dialog)*
2. Assign to the iPhone **Action Button** or Back Tap.

---

## 4. Connected Daily Flow (`YUTORI Sync` — Habits + Notes + Night Reset)

One Shortcut connects **Apple Reminders (`Habits`)**, **one pinned Apple Note (`ToDo | Today`)**, and your optional **Data Jar `app_*` buffer** to **YUTORI** + **Orbit** using `action: "yutori_day_sync"` in [CaptureGateway.gs](CaptureGateway.gs).

### One-time setup
1. **Reminders (`Habits` list):** keep your 4 daily recurring habits (`Morning Reset`, `MidMorning Reset` — set to morning instead of 9:59 PM, `Workout`, `Night Reset`) with tags matching `Activity_Config` (`#MorningReset`, `#MiddayReset`, `#Workout`, `#NightReset`).
2. **Apple Notes:** keep **one pinned note** named `ToDo | Today` (no daily renaming needed). Write tasks normally under `TODAY'S PRIORITIES`, `DAILY ROUTINE`, and `CARRY FORWARD`.
   - *Option 1 (native `○` circles):* keep using Apple Notes circles; at night the Shortcut asks once with a multi-select checklist of which lines you finished.
   - *Option 2 (`- [ ]` / `- [x]` text):* zero prompts — the gateway parses done vs open automatically.
3. **Optional `Routine Template` note:** store your recurring study/career block (`GH 300 certification (1hr) — https://...`, `AI 103 certification (1hr)`, `Job Interview (1hr)`) once so the nightly reset restores it automatically.
4. **Data Jar cleanup:**

| Data Jar Key | Role |
|---|---|
| `daily_summaries`, `Today`, `DAY_NUMBER` | **Retire** — YUTORI Sheet (`Raw_Events`, `Commitments`) replaces these with history & charts |
| `DailyHydration` | **Optional → Retire** — Orbit Quick Log (`+500 ml`) writes straight to `Raw_Events` |
| `app_counts`, `app_dates`, `app_first_open`, `app_last_open`, `app_logs` | **Rolling buffer only** — flush nightly via `digital: [...]` into `Digital_Discipline`, then clear so Data Jar stays small |
| `sms_sanitizer` | **Keep untouched** (separate FINORA pipeline) |

### Single Shortcut (`YUTORI Sync`) — 2 modes
- **Daytime (tap anytime, empty input or `sync`):**
  1. Find **Reminders** in list `Habits` due today (completed + incomplete).
  2. Get text of **Note** `ToDo | Today`.
  3. Show one summary popup: `Completed` vs `Not done`.
  4. POST `{ token, action: "yutori_day_sync", requestId, localDate, mode: "sync", habits, tasks }` to your Capture Gateway URL (up to `32 KB`).
  5. Run **`Orbit Refresh`**.
- **Night Automation (`10:30 PM`, input `close`):**
  1. Same steps 1–2 (optionally show a 1-tap multi-select if using native `○` circles, and read today's `app_*` metrics into `digital`).
  2. POST with `mode: "close"` → receives `{ ok, partial, summary, carryForwardTitles }`.
  3. *(Only if `ok: true`)*:
     - Bump any uncompleted daily `Habits` Reminder due date to **Tomorrow** (fresh morning slate, zero overdue badges; YUTORI leaves unlogged habits honestly as *not observed*).
     - Replace `ToDo | Today` with `Routine Template` + `carryForwardTitles`.
     - Trim flushed `app_*` keys in Data Jar (never clear before `ok: true`!).
  4. Run **`Orbit Refresh`**.

### Edge cases handled by `CaptureGateway.gs` + `Bridge.gs`
- **Re-running anytime is safe:** habits deduplicate by `(local_date, activity_id, status)`; open tasks deduplicate by normalized title; `Digital_Discipline` upserts by `(local_date, app)`.
- **Honest states:** `DONE` (`ACTIVITY_OBSERVATION`), `MISSED` (`ACTIVITY_MISSED`), and `SKIPPED` (`ACTIVITY_EXEMPT`, counted as neither done nor missed in Orbit). Completing a habit later the same day clears an earlier `MISSED`.
- **Apple Notes noise ignored:** blanks, `----` dividers, `TODAY'S PRIORITIES` (including curly apostrophe `’`), `DAILY ROUTINE`, `CARRY FORWARD`, `#Todo #Daily`, and empty `- [ ]` lines.
- **Rich task lines preserved:** URLs move into `notes`, durations like `(1hr)` / `(45m)` populate `estimated_minutes`, and carry-forward suffixes (`|01-01`, `|12-30` with Dec→Jan year rollover) populate `carried_forward_from` while keeping titles clean.
- **Unseen completed tasks:** checking off a task before it was ever synced as `OPEN` auto-creates it directly as `COMPLETED`.
- **Safety:** strict calendar date check (rejects `2027-02-30`), formula-injection neutralization (`= + - @`), batch caps (30 habits / 50 tasks / 30 digital), and partial-failure reporting so one bad line never blocks the rest of the day.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| Background Shortcut fails | Set **Run In App: `Off`** (`refresh` and `brief-text` only) |
| Empty `Script Result` | Verify latest `Orbit.js` is pasted in Scriptable and run once in-app |
| Slow refresh (>8s) | Enable the 15-min `warmCache` trigger in `Orbit Widget Bridge` |
| Amounts visible in summary | Use `brief-text:private` or set `FINORA_HIDE_INCOME=TRUE` |
