# YUTORI — Now & Next

**Role:** **HOW** — daily activity evidence, `First Light` + `Living Continuum` on `Today`, and shared `universe/` hub.
**Verify locally:** `npm run validate` and `node scripts/universe.mjs --family` (bundler forbids bare npm imports, CDNs, `export ... from`, and `import { a as b }`).
**Boundaries:** Google Sheets stays source of truth · Pure procedural visuals only (no cartoons, deity tabs, or static AI paintings) · Missing days ≠ failure · Gemini stays optional & approval-gated.

## Now (what we have)
- **Today (`First Light` + `Living Continuum`)**: procedural ringed planet, calm twilight sky, perspective lake shimmer, one floating lantern per recorded activity, dynamic 1-row quick-capture bar (`snapshot.activities` + `+ More`), dark-mode `<select>` styling, and Canvas 2D fallback (reduced-motion & hidden-tab safe).
- **Shared `universe/` hub**: `tokens.css`, Galaxy Zoom-Out, multi-world `Rewind` SVG timeline, and owner-only `worldPulse_()` bridge (`yutori`, `family`, `finora` stub).
- **Standalone Ingestion Engine (`ingestion/`, v2.4.0)**: receives iPhone Shortcut JSON (`walking_steps` hourly string → total/active_hours/peak_hour/peak_steps, `sleep_log` timestamps, `habit_log`, `digital_discipline` with case-insensitive keys, `meal_log`, `task_commitment`), deduplicates safely, neutralizes `=+@-` formulas, and passes `node tests/ingestion.test.cjs`.
- **Core views & Stardust Sanctuary**: `Today` (3D particle sphere & lotus + collapsible capsule & pill tray), `Journey` (4-chapter visual constellation + collapsible `Workbook` status chips), `Life Desk`, `Patterns` (Radial Balance Mandala + Evidence Calendar), `Journal` (stippled Tree of Life + SVG halo), collapsed `Settings`, quick `+ Capture` (`C`), and minimalist `✦` intelligence badge.
- One canonical Solar Atlas / Universe trigger (`[data-worlds]` orbit button in top bar) with live `Care soon` / `FINORA` ecosystem status mirrored onto it; duplicate top-right `✦ Flow · 2` drawer, duplicate header logo Universe click, hero `sky-replay` click, and `Galaxy` horizon bead removed.
- One procedural Today scene. The nine WebP plates have been retired.
- Life Desk reads optional time estimates, time spent, carry source and notes. Observatory shows the seven days ending on the selected date, independent of chart range.
- Commit the lockfile alongside dependency changes. Use Node 22+ and `npm ci` for clean installs.
- Cross-repo ecosystem links to `GrowingTogether` (`?intent=threads`) and `FINORA` (deferred behind Gate 0).

- The first entry countdown and the stardust transition are confined to the opening map. The Journal tree lights branches for saved reflections.
- The private app has a fresh NASA check under Settings → Data & Gemini. See [WORLDS.md](docs/WORLDS.md) for the key priority and the optional owner greeting.

## Next (what we will build & finish)
- **Cross-app deduplication follow-up**:
  1. Review the remaining navigation/action overlaps inside `Explore today` (`nexusArc` buttons `Life Desk`, `Patterns`, `Journal` mirror the persistent bottom dock, and `Present` / `+ Capture` / `Daily observations` `+ Log activity` overlap) and decide whether `nexusArc` should show only domain orbs + direct quick capture.
  2. Review `Today` collapsible hero capsule (`✦ ... Go`) vs `Today` tray (`✦` tab `Take challenge` & `✦` button) vs optional floating `✦` companion FAB (`app/index.mjs`) so there is zero duplicated AI entry point.
  3. Visually verify all updated screens (`Today`, `Journey`, `Patterns`, `Journal`, `Life Desk`, `Settings`) in Playwright/browser after the `✦` and single-Solar-Atlas cleanup (plus run `tests/browser-smoke.mjs` with Playwright in CI or locally).
- **Private deployment & staging**:
- On the private deployment, check the NASA property name and a verified response, then confirm the owner greeting and switch between dates to review activity lanterns.
1. **Live staging & phone check** — verify 1-row capture, retry, outdoor contrast, reduced motion, and frame pacing on a private Apps Script deployment & physical phone.
2. **Private workbook acceptance** — set Script Properties `OWNER_EMAIL`, `WORKBOOK_ID` (staging copy), `STAGING_ONLY=TRUE` and `WORLD_SYNC_EMAIL`. Confirm the deployment is restricted to the owner. Run `validateStagingWorkbook` before and after staging changes. On an existing configured copy, use `alignStagingActivities` to fill blank dimensions from known domains and enable test exclusion. Inspect unresolved IDs and verify the original 12 rows. Avoid rerunning the full setup on configured copies because it resets feature switches.
   - Leave `GEMINI_ACTIVITY_IDS` blank to preserve permissions. Only after explicit selection, use a comma-separated allowlist of activity IDs. A nonempty list replaces existing grants. Keep `GEMINI_API_KEY` in Script Properties. Test draft rejection, approval and replay with fictional evidence.
   - Check the subscription ID and end date in `Newspaper_Subscriptions` and confirm the extension column (`extension_days`, `missed_day_extension_count` or `missed_days_extension`). Verify missed deliveries separately from credits. Check valid `Digital_Discipline` rows and `Health_Daily_Metrics` against the Sheet.
   - On iPhone Safari verify dawn and daylight legibility, swipe, pinch, tilt permission, reduced motion and Atlas opt-in.
3. **Verify iPhone Shortcut / DataJar ingestion** — validate redacted payload contracts before enabling automated capture.
4. **Live Gemini approval flow** — verify provider permissions, draft-first capture receipts, and weekly evidence-grounded reflection.
5. **Connect confirmed daily progress pulse** — reflect real `YUTORI` progress calmly inside `GrowingTogether` once both live web apps are deployed.
