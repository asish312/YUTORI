# YUTORI progress and next steps

[Try the fictional preview](https://asish312.github.io/YUTORI/) · [Experience guide](docs/UI_EXPERIENCE.md) · [README](README.md)

Continue on `main`. Keep the public demo session-only and the private app connected to the existing workbook. Update this list when a change ships. Leave an item open until its check has actually run.

## Approved Ecosystem Plan · 2026-12-20 (Start Here)

**Architecture:** One Life, Three Connected Layers — open straight into **YUTORI Today** (`HOW`: daily activity evidence), with **GrowingTogether** (`WHY`: how we live & relationships) and **FINORA** (`FUEL`: resources sustaining life) connected via privacy-safe owner-only signals and allowlisted deep links. The **Galaxy Hub** (`YUTORI/universe/`) becomes a 1-click **Zoom Out** view + **Rewind** timeline instead of a mandatory launcher click.

**Visual rules (non-negotiable):**
- Pure procedural WebGL2 cosmic/atmospheric light and living particles (`YUTORI/universe/` + `horizonClock`). **Zero** shipped reference paintings, **zero** cartoon/2D-game sprites, **zero** deity or wallpaper product tabs (`Shiva`, `Lotus`, `Horizon`, `Valley` are NOT navigation items).
- Keep the default surface **calm and clutter-free**: minimal `YUTORI` mark, meaningful navigation (`Today`, `Life Desk`, `Observatory`, `Journal`, collapsed `Settings`), one dismissible focus line, clear `+ Capture` (`C`).
- Never freeze ambient motion on scroll stop, missing data, or missed commitments. Never punish absence.

### Phase 0 — Cleanup & Build Hygiene
- [x] Removed isolated reference-baked prototype (`docs/continuum-3d.html`, `docs/assets/3d/`, `scripts/bake-3d-assets.ps1`) and stopped local preview server.
- [ ] Resolve pre-existing drift flagged by `node scripts/build.mjs`: `Stale universe in apps-script/Repository.gs` vs. `universe/access.gs`.
- [ ] Confirm and plan retirement of legacy static AI-painted backdrop plates and invisible hotspot buttons (`garden.mjs` / `willow.mjs`) from the default `Today` critical path to shrink embedded `apps-script/Index.html`.

### Phase 1 — Pure Procedural Living World (Data-Driven, Zero Clutter)
- [ ] Replace default static backdrop in `Today` with one continuous pure-procedural WebGL2 atmosphere driven by three independent clocks: **Cosmic Time** (`horizonClock`, device TZ default + optional coarse lat/lon, no hardcoded IST), **Living Time** (always-running wind/drift/particles), and **Personal Time** (accepted `Activity_Config` evidence only).
- [ ] Add **calm, truthful environmental signals driven by real accepted records** (never fake scores, streaks, or health diagnoses; missing = unknown/quiet, zero = valid faint observation, never punish/decay on absence):
  - **Consistent sleep** → steadier, clearer atmospheric depth / serene dawn horizon luminance.
  - **Daily walking / movement** → gentle rhythmic forward current / trail clarity.
  - **Water intake** → subtle lucid surface shimmer / calm ripple clarity.
  - **Mindful / healthy meals** → restrained warm nourishment glow near the day's core anchor.
  - **New configured activities** (via `Activity_Config`) automatically map deterministically with hue, capture path, and history view — zero code changes per activity.
- [ ] Show a restrained convergence pulse **only** after a write/ingestion is confirmed (never on clicks, retries, or app opens).
- [ ] Upgrade shared `YUTORI/universe/` Galaxy Zoom-Out hub purely procedurally (AgX solar plasma, deeper volumetric FBM nebula, 3D ring dust, smooth camera flight) and sync to siblings via `node scripts/universe.mjs --siblings --write`.

### Phase 2 — Owner-Only "Life Pulse" Bridge & Deep Links
- [ ] Extend `universe/bridge/Code.gs` (strictly owner-matched `WORLD_SYNC_EMAIL`, **zero** currency amounts, merchants, notes, or child identities; child/secondary accounts never receive cross-world signals):
  - `YUTORI` → `habitDates[]`
  - `GrowingTogether` → `memoryDates[]`, optional `careDueSoon: boolean`
  - `FINORA` → `status: 'calm' | 'watch' | 'review'`, `reviewCount: number`, `reserveHitDates[]`
- [ ] Render those three quiet signals as one subtle 3-layer morning pulse inside `YUTORI` (Action · Meaning · Resources) linking directly to the owning app via allowlisted deep-link intents (e.g., review commitment → `FINORA`, family moment → `GrowingTogether`).
- [ ] Enhance **Rewind** (Moon in Galaxy Zoom-Out) so scrubbing any date displays factual multi-world date dots (`habit`, `memory`, `win`) without leaking private records.

### Phase 3 — Proactive Gemini & Agentic Evolution (Approval-Gated)
- [ ] Keep Gemini optional, read-only/draft-first, reusing `Manual_Entry` and existing approval receipts. No autonomous writes, fabricated evidence, or medical diagnoses.
- [ ] Build evidence-grounded proactive metrics: practical weekly blocker analysis, cue + manageable minimum alternative, recovery after misses, and **Transparent Context Lens** (*one contextual action + short "Why?" explanation*).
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
