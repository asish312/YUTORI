# YUTORI progress and next steps

> **START HERE (Fresh Session Handoff — no chat history needed)**
> - Continue on `main`. Use the [shared Phase 2 progress log](https://github.com/asish312/GrowingTogether/blob/main/TODO.md#ecosystem-phase-2) for commits, tests and remaining release checks.
> - **Three-repo ecosystem:** **YUTORI** = `HOW` (daily activity records, pure-procedural `Living Continuum` default `Today` view); **GrowingTogether** = `WHY` (family, `Life Threads`, `One Family Home`); **FINORA-Living-World** = `FUEL` (strictly frozen `v1.0.0` behind Gate 0 — **do not edit**).
> - Private staging and physical device checks remain open. Keep legacy assets until the owner approves retirement. [Living Human Threads and Living Relationships](https://github.com/asish312/GrowingTogether/blob/main/TODO.md#living-relationships) share the same log.
> - Run `npm install --ignore-scripts` and `npm run validate`. After changing shared code, regenerate with `npm run build` and `node scripts/universe.mjs --family --write`. Verify with `node scripts/universe.mjs --family`. See [Worlds](docs/WORLDS.md).
> - **Bundler rule:** `scripts/module-bundle.mjs` forbids bare npm imports, CDNs, `export ... from`, and `import { a as b }`. Use plain static named imports/exports. No cartoons, deity/wallpaper tabs, or static AI paintings.

[Try the fictional preview](https://asish312.github.io/YUTORI/) · [Experience guide](docs/UI_EXPERIENCE.md) · [README](README.md)

Continue on `main`. Keep the public demo session-only and the private app connected to the existing workbook. Update this list when a change ships. Leave an item open until its check has actually run.

## First Light on Today

- [x] Draw the ringed planet and lake procedurally, with a skippable entrance, replay and a Canvas fallback. Route the trail through observed domains and respond to hover and keyboard focus.
- [x] Check Appearance controls, reduced motion and replay in Chromium. Keep Settings accessible after Escape. Restore procedural sky scenes in Garden and Weave without adding retired images to the build.
- [ ] Check frame pacing on physical phones and confirm the opening on a private Apps Script deployment.

## Approved Ecosystem Plan · 2026-12-20 (Start Here)

**Architecture:** One Life, Three Connected Layers — open straight into **YUTORI Today** (`HOW`: daily activity evidence), with **GrowingTogether** (`WHY`: how we live & relationships) and **FINORA** (`FUEL`: resources sustaining life) connected via privacy-safe owner-only signals and allowlisted deep links. The **Galaxy Hub** (`YUTORI/universe/`) becomes a 1-click **Zoom Out** view + **Rewind** timeline instead of a mandatory launcher click.

**Visual rules (non-negotiable):**
- Pure procedural WebGL2 cosmic/atmospheric light and living particles (`YUTORI/universe/` + `horizonClock`). **Zero** shipped reference paintings, **zero** cartoon/2D-game sprites, **zero** deity or wallpaper product tabs (`Shiva`, `Lotus`, `Horizon`, `Valley` are NOT navigation items).
- Keep the default surface **calm and clutter-free**: minimal `YUTORI` mark, meaningful navigation (`Today`, `Life Desk`, `Observatory`, `Journal`, collapsed `Settings`), one dismissible focus line, clear `+ Capture` (`C`).
- Never freeze ambient motion on scroll stop, missing data, or missed commitments. Never punish absence.

### Phase 0 — Cleanup & Build Hygiene
- [x] Removed isolated reference-baked prototype (`docs/continuum-3d.html`, `docs/assets/3d/`, `scripts/bake-3d-assets.ps1`) and stopped local preview server.
- [x] Resolved Windows CRLF false drift in `scripts/universe.mjs` and synced `apps-script/Repository.gs` (`fddef1e`, `d4a4d24`).
- [x] Retired unused legacy deity plates (`vishnu.webp`, `shiva.webp`, `confluence.webp`) from embedded `scripts/build.mjs` (`apps-script/Index.html` shrank **3,819 KB → 3,268.8 KB**, −550 KB; `vision.mjs` skips gracefully when absent).
- [x] Created shared `universe/tokens.css`, added celestial drafting-star boot overlay (`shell.html`), box-free open editorial chapters (`Life Desk`, `Life Patterns`, `Journal`, `Settings`), and floating bottom celestial pill dock (`9c133b0` + left-column alignment fix verified live at `1280×800`, `0` console errors).

### Phase 1 — Pure Procedural Living World (Data-Driven, Zero Clutter)
- [x] Built `universe/continuum-core.js` (pure-procedural WebGL2 + Canvas 2D fallback, zero external deps, DPR <= 1.75, hidden-tab pause, reduced motion) — `fddef1e`.
- [x] Built `src/frontend/widgets/living-horizon/signals.mjs` (deterministic sleep/movement/water/meals + dynamic `Activity_Config` domains; unknown ≠ zero ≠ confirmed miss; `natureBaseline === 1`) + unit tests in `tests/presentation.test.mjs` — `fddef1e`.
- [x] Wired `src/frontend/widgets/living-continuum/index.mjs` as default `Today` (`d4a4d24`), verified live at `1280×720` and `390×844` (`0` console errors, `0` overflow, Capture & Galaxy zoom-out verified).
- [x] Wired confirmed-write convergence pulse inside `Living Continuum` (`MutationObserver` on `data-bloom` — triggers strictly on accepted non-duplicate writes).
- [x] Top bar immediately visible on fresh load (`data-revealed` on mount) and duplicate bottom-right `+ Capture` FAB removed (verified live `1280×720`, `0` console errors, `captureCount: 1`, sky transitioned `DUSK` → `NIGHT · MOON 84%` automatically).
- [x] Keep Today’s sky visible into Daily review and allow the guide to expand on narrow screens. Legacy assets still follow Phase 0.
- [x] Added procedural nebula layers and camera tracking to Galaxy in YUTORI and GrowingTogether. Future FINORA sync remains gated.

### Phase 2 — Owner-Only "Life Pulse" Bridge & Deep Links

[Current progress and verification](https://github.com/asish312/GrowingTogether/blob/main/TODO.md#ecosystem-phase-2) · Original milestones below.
- [x] Extended `universe/bridge/Code.gs` + `universe/access.gs` with strictly redacted owner-only `publishPulse(world, raw)` / `worldPulse_()` (`yutori`, `family`, `finora`) + PII-stripping tests in `universe/bridge.test.mjs` — `fddef1e`.
- [x] Rendered quiet 3-layer `Life Pulse` bar (`Action · YUTORI` · `Meaning · GrowingTogether` · `Resources · FINORA`) inside `Living Continuum` Today (`d4a4d24`).
- [x] Wired live `worldPulse_()` emission from `YUTORI/apps-script/Today.gs` (`e7e92cc`) and `GrowingTogether/src/DataService.gs` (`86068e7`), plus HTTPS-validated allowlisted deep-link intents (`?intent=memories`, `?intent=review`) in `living-continuum/index.mjs` (falls back cleanly to `Galaxy` zoom-out when unconfigured). `FINORA` emission remains deferred behind Gate 0.
- [x] Enhanced **Rewind** (`universe/scene.html` + `universe/controls.js`): added multi-lane inline SVG year timeline (`Habit` amber / `Memory` cyan / `Win` gold) with vertical day marker, legend, factual breakdown text (`X habit · Y memory · Z win`), and zero horizontal scrollbar (verified live at `1280×720`, `0` console errors).

### Handoff Checkpoint (2026-12-20)
- `YUTORI` commits: `dbffc83` (TODO plan) → `fddef1e` (bridge + signals + WebGL2 core) → `d4a4d24` (default `Continuum` Today) → `cdf6b36` (confirmed-write pulse + immediate top bar) → `e7e92cc` (live `yutori` `worldPulse_` + smooth scroll fold) → `b9e2355` (Life Pulse deep-link intents + Rewind multi-world timeline) → `57cfa81` (starlight filament) → `5565be4` (Transparent Context Lens) → `d414f19` (honor `Settings` location & `particles` prefs in `Living Continuum`).
- `GrowingTogether` commits: `04960d4` (TODO plan) → `bdc33af`/`4b1bcdf`/`c34d36b` (fullscreen `Life Threads` constellation) → `55e630b` (sheet link + universal row editing + first-run banner) → `fcb996d` (`FAMILY_MEMBERS` sheet registry) → `86068e7` (owner-only `family` `worldPulse_`) → `8d090f5` (unified role-scoped `Family Log` drawer & `One Family Home` shortcuts) → `e9ce32f` (Rewind sync + child-safe `?intent=`) → `55d5d73` (WebGL2 volumetric FBM nebula) → `0ade5d7`/`642bc9c`/`922fc3c`/`81eb4af` (header width, color picker, caption scrim, mobile nav, calm ambient lines + opaque fullscreen backdrop).
- `FINORA-Living-World` commits: `a822007` (deferred ecosystem notes behind Gate 0 — feature freeze respected).

### Phase 3 — Proactive Gemini & Agentic Evolution (Approval-Gated)
- [ ] Keep Gemini optional, read-only/draft-first, reusing `Manual_Entry` and existing approval receipts. No autonomous writes, fabricated evidence, or medical diagnoses.
- [x] Added quiet, collapsed-by-default, dismissible **Transparent Context Lens** (`Next step … Why?`) inside `src/frontend/widgets/living-continuum/index.mjs` + `world.css` (renders strictly when `snapshot.guide` exists; expands concise `why` + action + `Log this` + `Dismiss`; stays completely hidden when empty/demo).
- [ ] Build evidence-grounded proactive metrics: practical weekly blocker analysis, cue + manageable minimum alternative, recovery after misses.
- [ ] Help the user learn faster and act independently outside the app (*"The rest happens out there."*).

### Phase 4 — Real-World Verification Gates (Still Open)
- [ ] Physical phone & private staging workbook capture/retry test (confirm 1 saved row, outdoor contrast, keyboard, reduced motion).
- [ ] Redacted iPhone Shortcut / DataJar payload verification before enabling automated ingestion.
- [ ] Real parent vs. child account isolation tests on staging copy + owner-only bridge consent check.
- [ ] Live Gemini provider permission & approval receipt test.
- [ ] Measure desktop & iOS/Android Safari frame pacing, thermal/battery impact, and embedded vs. static client bundle size.

---

## Current handoff · earlier baseline

- [x] Open the lake with controls hidden. Tap empty space for navigation, the upper sky for Vishnu, Shiva and Confluence, or the lotus for Capture. Animate the flowering canopy, wings, mist, falling water and reflections. Keep the four earlier views on direct links.

### Earlier releases

- [x] Place the tree, light field and touch targets in the same scrolling stage. Use time for camera movement and particle motion.
- [x] Restrict domain navigation to Orbit. Give Canopy journal actions, Horizon commitments and capture, and Weave a breath guide and dated comparisons. Keep controls hidden until interaction.
- [x] Separate versioned preview artwork and test a scoped IndexedDB queue on a synthetic origin. Run `node tests/pilot-browser.mjs` with Playwright. The test covers offline enqueue, reload, another user, a lost response, retry, conflict quarantine and correction. The public demo remains session-only.
- [x] Review GrowingTogether and FINORA against their existing evidence views. See [the review](docs/UI_EXPERIENCE.md#cross-app-review) for decisions and remaining acceptance work.


- [x] Shipped in `3e96dea`. Removed the repeated Today measurements, demo reading goal and visible Cinematic labels. Added view-specific shortcuts and compact capture with presets, exact values and same-request retry. Tap near the bottom of the quiet scene or press C.
- [ ] Verify capture on physical phones and a private staging workbook. Check discoverability, outdoor contrast, keyboard access, reduced motion, and a dropped response followed by retry. Confirm one saved row.
- [x] Recorded [data ownership, consent and shared household boundaries](docs/WORLDS.md). Keep legacy data in place pending reconciliation.
- [x] Added daylight contrast for Capture, one-tap check and undo, and optional sleep duration from local clocks. Added Canopy lighting, Horizon river and blossom motion, Orbit goal map and Weave’s living lotus. See the [interaction guide](docs/UI_EXPERIENCE.md).
- [x] Added date-specific memory recall and paired evidence with sample and effect-size rules. Verified the map, dated journal and comparisons at 390 and 1340 CSS pixels using fictional data.
- [x] Ran the family app validation and story shell tests, FINORA companion checks and the demo and transaction suites. No changes to either workbook.
- [ ] Verify real parent and child accounts on a private staging copy. A child must receive only shared moments. Check owner-only bridge consent and raw transaction evidence using separate test accounts.
- [ ] Compare the embedded Apps Script build with a static, authenticated client. Measure first interaction, transferred bytes, frame times, heat and idle work on actual phones. The fictional preview now loads separate assets. Validate server-authenticated replay and shared-device privacy before enabling any real offline storage.

## Natural Living Continuum

- [x] Natural Sky remains available in settings. Use a local observer clock, transparent terrain, changing sunlight, twilight, Moon, seasonal star groups, moving clouds and approximate planetary positions.
- [x] Keep the ringed world and compressed orbits in Cinematic Universe and Orbit. Replace the permanent domain icons with subtle lights. Keep the stationary list for every configured domain.
- [x] Link water highlights to the sky. Add touch ripples, wind-driven petals, mist and waterfall currents. Remove the animal reward rules. Branches reflect text entries on the selected date.
- [x] Separate appearance, sky, motion, water, organic effects, particle density and quality preferences.
- [x] Follow a trace into its dated evidence and return. Verify corrections, confirmed saves and retries.
- [x] Give commitments, analytics and memories distinct paths to their sources.
- [ ] Check the private deployment, Gemini provider permissions and approval receipts with owner data.
- [ ] Verify a redacted Shortcut/DataJar request and its destination before changing ingestion.
- [ ] Test sustained rendering, touch, daylight contrast and battery on iOS and Android hardware. Wildlife stays out until natural locomotion and habitat occlusion can be demonstrated.

## Earlier checkpoints

### First living home

- [x] Separate the natural sky from the selected date. Use device time, optional rounded coordinates and approximate solar elevation and lunar phase. Default the interface to Auto and preserve manual choices.
- [x] Continue movement in the weekly passage when scroll stops. Keep the Journal river flowing regardless of activity and retain the guide’s recovery prompt.
- [x] Rebuild Today around one full-screen lake with portrait and landscape compositions. Project a rotating cloud texture onto a shaded globe, draw rings at two depths and move the lights and touch targets together.
- [x] Add moving spray, accelerating waterfall streams, glints and drifting sparks. Keep the light current moving between the day view and the week.
- [x] Collapse navigation, perspective controls, focus and logging. Reveal a domain by choosing an orbiting light or the stationary Explore control. Follow the selected domain to its recent source records.
- [x] Verify the orbit and camera in the [desktop and phone captures](docs/UI_EXPERIENCE.md). Fix touch navigation so the matching record opens after scrolling to its heading.
