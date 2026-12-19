# YUTORI

[Set up personal goals and daily guidance](docs/PERSONAL_GUIDE.md)

[Progress and TODO](TODO.md)

**A universe that grows with you.**

There is no predetermined ending. Only time, possibility and the life you choose to live.

**Make room for life.**

Time is finite. Attention is precious. YUTORI exists to help us act on what matters: a healthy body, an independent mind, meaningful relationships, the courage to learn and the discipline to return after setbacks.

Imagine traveling through your recorded days in a field of light. Configured life domains and actual observations become selectable evidence; time changes the perspective, not the truth of the records. The world is not a scorecard. It never punishes absence. Its purpose is to return your attention to real life.

[Explore the interactive preview](https://asish312.github.io/YUTORI/) · [The living-universe vision](docs/LIVING_UNIVERSE_JOURNAL.md)

## What you can do today

- [Open Today](https://asish312.github.io/YUTORI/?view=today) and select a light to see the activities behind it. Tap open sky to hide or reveal the controls. Press Tab to bring them back.
- Tap a clear spot near the bottom edge of the quiet scene or press **C** to open Capture. The bottom dock also offers Capture and configured shortcuts.
- Pick an activity and choose a preset or enter the exact amount. The date and optional note are tucked under the date label. Review the value before saving.
- If a save loses its connection, use **Retry** in the same dialog. It resends the original request ID and values.
- Select the tree for Journal, the central lotus for Goals, or Week for dated records. Life Desk holds commitments and Observatory shows patterns.

The preview uses fictional, session-only records. The [previous views](docs/UI_EXPERIENCE.md) remain available through direct links. Real-device and private workbook checks remain open. Adaptive recovery, Living Strata and Light Echoes remain evolving directions.
## The experience

One home, one useful next action, a clear way back to life. A transparent context lens explains why a suggestion appears. Observation coverage measures available evidence, never personal worth. The larger universe is open to discovery, while navigation and essential controls remain predictable and accessible.

[Experience design](docs/UI_EXPERIENCE.md) · [Progress](PROGRESS.md)

## Connected worlds

[Open the galaxy](https://asish312.github.io/YUTORI/) or read the [navigation, privacy and deployment guide](docs/WORLDS.md). Select Earth for GrowingTogether, the golden ringed world for FINORA, or the Moon for Rewind.

## Deploy privately

Copy everything inside [apps-script/](apps-script/) to your Apps Script project, including generated Index.html and Gateway.gs. Use your existing Google Sheets workbook; there is no second deployment folder or required schema redesign. Optional Gemini uses Manual_Entry. Private deployment remains an owner-only staging pilot; validate access and compatibility before enabling writes or AI.

[Deployment guide](docs/DEPLOYMENT.md) · [Gemini workflow](docs/GEMINI_DRAFT_WORKFLOW.md)

## Development

| Folder | Purpose |
| --- | --- |
| apps-script/ | Private deployment artifacts and backend domain files |
| src/ | Modular source, shared contracts and fictional preview runtime |
| docs/ | Public preview and documentation |
| scripts/ | Build and boundary checks |
| tests/ | Automated validation |

`npm install` · `npm run format` · `npm run build` · `npm run validate`

Edit authored source, then rebuild apps-script/Index.html, apps-script/Gateway.gs and docs/index.html together. The old /next/ URL redirects to the current preview. Pinned Prettier enforces source formatting; CI checks generated consistency. Never commit private records or secrets.

[Product storyline](docs/LIVING_UNIVERSE_JOURNAL.md) · [GPL-3.0-only](LICENSE).
