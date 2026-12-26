# Orbit v3.3 — Obsidian Black iOS Widget Suite

Decision-first, true OLED `#000000` iOS widgets and a read-only Google Apps Script connector for:
- **FINORA-Living-World** — *How much can I safely spend today?* (`safe/day` hero, gap-shaded burn-down curve, delta pill, unreviewed badge)
- **GrowingTogether** — *What care step do I prepare next?* (`Name · 6w`, grouped visit + weekday, `Prep` / `Booked` / `Visit today` state, 14-dose OLED segments)
- **YUTORI** — *Which 1–2 habits finish tonight?* (exact remaining habits, time-aware hero flip, 5-segment checklist bar, tucked real lunar phase)
- **ORBIT · NEXT UP** — Deterministic top-3 cross-world action queue (for Smart Stack / Page 2 — zero duplicated KPIs, zero LLM filler)

No existing app, spreadsheet, or release gate is modified.

## Files

| File | Purpose |
|---|---|
| [`Orbit.js`](Orbit.js) | Single Scriptable script for Home Screen, Lock Screen, Studio Menu & Shortcut refresh |
| [`Bridge.gs`](Bridge.gs) | Read-only Google Apps Script connector (`verify`, `rotateKey`, `warmCache`, `previewAlerts`, `checkAlerts`) |
| [`appsscript.json`](appsscript.json) | Default minimal manifest (`spreadsheets.readonly` only) |
| [`appsscript.ai.json`](appsscript.ai.json) | Optional manifest adding `script.external_request` for Gemini micro-brief or `ntfy.sh` alerts |
| [`Setup.md`](Setup.md) | Complete **from-scratch** setup, deployment, Keychain & troubleshooting guide |
| [`SHORTCUTS.md`](SHORTCUTS.md) | Copy-ready iOS Shortcut & Automation recipes for practical real-time refresh |
| [`preview.html`](preview.html) | Standalone Obsidian Black OLED interactive preview studio |
| [`TODO.md`](TODO.md) | Live rollout checklist + deferred native **SwiftUI / WidgetKit** roadmap |
| [`tests/verify-orbit.cjs`](tests/verify-orbit.cjs) | Automated verification suite (portable — uses live `GrowingTogether` fixture if present, synthetic fallback otherwise) |

## Verify

```powershell
node orbit/tests/verify-orbit.cjs
```
