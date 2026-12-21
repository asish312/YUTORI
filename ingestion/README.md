# YUTORI Ingestion API (`v2.4.0`)

Standalone **Google Apps Script Web App** that receives JSON events from **iPhone Shortcuts** (automations, 1-tap widgets, or voice) and stores clean, validated facts into the YUTORI Google Sheet.

> Deploy this folder as its **own** Apps Script project (separate from `YUTORI/apps-script/`, because both expose `doGet()`).
> Set Script Property `YUTORI_INGEST_SECRET` (never commit secrets).

---

## What was fixed in `v2.4.0`
1. **Removed duplicate shadowed functions** in `DynamicIngestionHelpers.gs` (`applyRegistryDefaults_`, `validatePayload_`, `findDateColumn_`) — previously the older copies overwrote the newer ones, breaking `type: "timestamp"` validation and failing to skip `_derive`.
2. **Added deterministic `_derive.hourly_steps` parser** — converts raw Apple Health strings like `"00: 12,01: 31,14: 1916"` into `steps` (exact total), `active_hours`, `peak_hour`, `peak_steps`, and normalized `hourly_json` with zero AI cost.
3. **Case-insensitive field normalization (`_aliases` + automatic match)** — `"App"`, `"Purpose"`, `"Worth"`, `"Notes"` map cleanly to lowercase `app`, `purpose`, `worth`, `notes`.
4. **Neutralized `-` formula prefix** in `sanitizeCell_` (`/^[=+@-]/`).
5. **Passed `ctx.timeZone` consistently** to `formatRecordValue_` (no silent `'Asia/Kolkata'` fallback).

---

## Low-effort daily capture on iPhone (practical flow)

| Event | Zero-typing / 1-tap iOS Shortcut strategy |
|---|---|
| `walking_steps` | **Automatic (0 taps):** Personal Automation at `22:30` daily → *Find Health Samples (Steps, grouped by Hour)* → format `HH: count` → POST to `/exec`. `UPSERT_BY_KEY` + `KEEP_MAX` means you can also run it at `14:00` and `22:30` safely. |
| `sleep_log` | **Automatic (0 taps):** Automation when *Wake Up* alarm stops → read *Sleep Samples* → POST `sleep_start` + `sleep_end` → backend derives `duration_hours` and `local_date`. |
| `water_intake` / `newspaper_delivery` | **1 tap:** Action Button / Lock Screen menu → POST directly (`APPEND_IDEMPOTENT` cooldown stops accidental double-taps). |
| `habit_log` | **1-tap evening check-in (batch!):** One Shortcut asks only incomplete habits (`DONE` / `MISSED` / `SKIPPED`) and POSTs all of them in a single `events: [...]` batch. |
| `meal_log` | **Speak once (5 sec):** *Dictate Text* → Apple Intelligence / on-device prompt extracts `meal_type`, `description`, rough `calories` JSON → POST. |
| `task_commitment` | **Speak once:** `"Remind me to cancel ChatGPT Go tomorrow at 10:50"` → extract `title`, `domain`, `priority`, `due_time` → POST. |
| `digital_discipline` | **1-tap before bed:** Pick top distracting app from a 5-item menu + Screen Time minutes + `Worth: Yes/No` (or batch from a quick dictation). |

---

## `Ingestion_Registry` `field_rules_json` examples

### `walking_steps` (`UPSERT_BY_KEY`, key: `local_date`)
```json
{
  "local_date": { "type": "date" },
  "steps": { "type": "int", "min": 0, "max": 100000, "merge": "KEEP_MAX" },
  "active_hours": { "type": "int", "min": 0, "max": 24 },
  "peak_hour": { "type": "string" },
  "peak_steps": { "type": "int", "min": 0 },
  "hourly_json": { "type": "string" },
  "steps_hourly_json": { "type": "string" },
  "_derive": {
    "hourly_steps": {
      "source": "steps_hourly_json",
      "total_target": "steps",
      "active_hours_target": "active_hours",
      "peak_hour_target": "peak_hour",
      "peak_steps_target": "peak_steps",
      "json_target": "hourly_json"
    }
  }
}
```

### `digital_discipline` (`APPEND_IDEMPOTENT`, key: `local_date|app`)
```json
{
  "local_date": { "type": "date" },
  "app": { "type": "string" },
  "duration_minutes": { "type": "number", "min": 0, "max": 1440 },
  "purpose": { "type": "string" },
  "worth": { "type": "enum", "values": ["Yes", "No", "Mixed"] },
  "notes": { "type": "string" },
  "open_count": { "type": "int", "min": 0 },
  "first_seen_at": { "type": "string" },
  "last_seen_at": { "type": "string" },
  "classification_source": { "type": "string" }
}
```
*(Uppercase `"App"`, `"Purpose"`, `"Worth"`, `"Notes"` normalize automatically to lowercase columns.)*

### Verify locally (no Apps Script required)
```bash
node tests/ingestion.test.cjs
```
