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

## Troubleshooting

| Symptom | Fix |
|---|---|
| Background Shortcut fails | Set **Run In App: `Off`** (`refresh` and `brief-text` only) |
| Empty `Script Result` | Verify latest `Orbit.js` is pasted in Scriptable and run once in-app |
| Slow refresh (>8s) | Enable the 15-min `warmCache` trigger in `Orbit Widget Bridge` |
| Amounts visible in summary | Use `brief-text:private` or set `FINORA_HIDE_INCOME=TRUE` |
