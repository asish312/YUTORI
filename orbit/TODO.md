# Orbit — Checklist & Roadmap

## Verified Locally
`node orbit/tests/verify-orbit.cjs` passes (`Bridge.gs`, `CaptureGateway.gs`, `Orbit.js`, `ORBIT_DEFAULTS`, `CAPTURE_DEFAULTS`, quiet hours, Outbox ring buffer, privacy masking, and Cinema renders).

## Live Setup Remaining
- [ ] [Install or update Orbit](Setup.md#lock-screen), choose **Preview Lock Screen** and place the rectangle and optional circle on an iPhone.
- [ ] Add the optional Home Screen widget in Scriptable (`Parameter`: `cinema`, `When Interacting`: `Run Script`)
- [ ] Paste latest [Bridge.gs](Bridge.gs) into **`Orbit Widget Bridge`** → deploy **New version** (optional: `QUIET_HOURS_ENABLED=TRUE`, `initDefaultProperties`)
- [ ] Optional: deploy [CaptureGateway.gs](CaptureGateway.gs) + [appsscript.capture.json](appsscript.capture.json) as separate **`Orbit Capture Gateway`** project → connect in Scriptable via **`Connect Quick Capture`**
- [ ] Optional: configure [SHORTCUTS.md](SHORTCUTS.md) (`refresh`, `brief-text`, `capture`)
- [ ] Use daily on iPhone for 1 week and log friction notes

## Deferred — Native SwiftUI / WidgetKit
- [ ] WidgetKit extension with App Group cache
- [ ] Interactive App Intents on Home Screen
- [ ] Live Activities / Dynamic Island
- [ ] `BGAppRefreshTask` + silent APNs refresh
- [ ] Apple Watch complications
- [ ] Face ID gate for masked fields
- [ ] Direct Google OAuth (replacing static bearer tokens)
