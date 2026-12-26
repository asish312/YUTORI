# Orbit — Roadmap & TODO

## Now (Built — Scriptable v2.0)
- [x] Read-only Google Apps Script connector (`Bridge.gs`) matching actual `FINORA-Living-World`, `GrowingTogether`, and `YUTORI` schemas
- [x] Minimal read-only manifest (`appsscript.json`) and opt-in AI/alerts manifest (`appsscript.ai.json`)
- [x] Single Scriptable widget (`Orbit.js`) with 4 worlds (`finora`, `family`, `yutori`, `brief`), Lock Screen accessories, `:private` masking, Keychain storage, and iCloud stale-while-revalidate caching
- [x] Honest FINORA downward spending burn-down curve + dashed ideal pace line + month-elapsed notch + pending review badge
- [x] Config-driven GrowingTogether `APP CONFIG` reader + DOB age + grouped vaccine visits + overdue priority
- [x] YUTORI `acceptedActivityEvents_` rules + `Health_Daily_Metrics` bridge + `Commitments` + live time-of-day sky + honest 7-day rhythm wave
- [x] Optional 2×/day privacy-safe Gemini micro-brief inside `warmCache()`
- [x] iOS Shortcuts recipes (`SHORTCUTS.md`) & interactive browser preview (`preview.html`)
- [x] Automated Node verification suite (`tests/verify-orbit.cjs`)

## Verify Live (After First Setup)
- [ ] Create `Orbit Widget Bridge` Apps Script project, enter Script Properties, run `verify` and `rotateKey`
- [ ] Deploy as Web App and connect `Orbit.js` on iPhone via **Connect / Edit Bridge Credentials**
- [ ] Add 15-minute `warmCache` trigger and verify sub-second response in **Orbit → Diagnostics**
- [ ] Add `Orbit` (`refresh`) step to existing FINORA SMS capture Shortcut + morning/evening automations
- [ ] Optional: configure `appsscript.ai.json`, `GEMINI_API_KEY`, and `NTFY_TOPIC_URL` for `checkAlerts`
- [ ] Use daily on iPhone for 1 week and capture friction notes (spacing, font sizes, refresh feel)

## Later — Native SwiftUI / WidgetKit App (Deferred)
Only graduate from Scriptable to native SwiftUI/WidgetKit after 1+ week of real daily use proves the value.

- [ ] Native **WidgetKit** extension with shared App Group cache & tighter Apple layout polish
- [ ] **Interactive App Intents** directly on the Home Screen (e.g. one-tap “Log YUTORI habit” or “Mark FINORA review opened” without launching the full app)
- [ ] **Live Activities / Dynamic Island** for active timed focus blocks or upcoming same-day care visit countdown
- [ ] **Background `BGAppRefreshTask`** + silent APNs push updates for near-real-time refreshes
- [ ] **Apple Watch complications** mirroring Lock Screen `accessoryCircular` / `accessoryInline` states
- [ ] **Biometric / Face ID** gate before unmasking `PFIS_HIDE_INCOME` or child details inside the companion app
- [ ] **Custom bundled typography** (`Space Grotesk`, `Fraunces`, `Inter` with strict `tabular-nums`) matching all three `DESIGN.md` specs
- [ ] **Sign-in with Google** OAuth directly against Apps Script / Sheets API (eliminating static bearer token rotation)
