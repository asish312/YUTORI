# YUTORI

[One Ordinary Day (The Story)](STORY.md) · [Plain-language guide](docs/GUIDE.md) · [Personal goals setup](docs/PERSONAL_GUIDE.md) · [Release checks](TODO.md) · [Three-app review](docs/RELEASE_REVIEW.md)

**A universe that grows with you.**

There is no predetermined ending. Only time, possibility and the life you choose to live.

**Make room for life.**

Time is finite. Attention is precious. YUTORI exists to help us act on what matters: a healthy body, an independent mind, meaningful relationships, the courage to learn and the discipline to return after setbacks.

Imagine traveling through your recorded days in a field of light. Configured life domains and actual observations become selectable evidence; time changes the perspective, not the truth of the records. The world is not a scorecard. It never punishes absence. Its purpose is to return your attention to real life.

[Explore the interactive preview](https://asish312.github.io/YUTORI/) · [The living-universe vision](docs/LIVING_UNIVERSE_JOURNAL.md)

## What you can do today

- [Open Today](https://asish312.github.io/YUTORI/?view=today) to skip the opening flight. Dust gathers around the lotus. Tap its centre to see what led to the suggestion, or review observations when no guide is available.
- Use **Explore today** to choose a domain or capture an activity. Press **C** for quick capture. An accepted entry sends a spark to the lotus. Retry reuses the original request if the connection drops.
- **Journey** connects capture, **Patterns**, **Life Desk** and **Journal**. Pick a recorded date in Patterns to inspect the source entries. A saved reflection lights a branch in Journal even while the flowers disperse.
- Use the star for guidance on each main page and the orbit icon for the Solar Atlas and Rewind. In Settings → Appearance, choose a 30-second flight, an 8-second flight or direct entry. Water, wind and performance includes butterfly colours, mandala, water and particles. The demo uses local rules for suggestions. Gemini remains optional in the private app.

The preview uses fictional, session-only records. Real-device and private workbook checks remain open.

## Connected ecosystem & timeline

One life, three focused apps — linked via the Galaxy Hub (`?intent=`), redacted owner-only `Life Pulse` signals (`WORLD_SYNC_EMAIL`), and shared design tokens (`universe/tokens.css`):

| Repo | Role | Canonical Owner | Release state |
| --- | --- | --- | --- |
| **[YUTORI](https://github.com/asish312/YUTORI)** | **HOW** — daily evidence, habits, patterns, reflection | Activity records, `universe/` Galaxy Hub & `tokens.css` | **Active (`main`)** · Guided Today, compact review, sky and water, 3D Journal |
| **[GrowingTogether](https://github.com/asish312/GrowingTogether)** | **WHY** — relationships, family care, memories | **`Life Threads`**, `FAMILY_MEMBERS`, `Shared_Moments`, `Ask Lumi` | **Active (`main`)** · Box-free Living Observatory, cell-to-tree growth story (`How we grow`), linked cards, proactive section `Ask Lumi` |
| **[FINORA](https://github.com/asish312/FINORA-Living-World)** | **FUEL** — ledger, budgets, transactions, integrity | Canonical financial ledger & ingestion API (`v1.0.0`) | **Frozen behind Gate 0** · Source finalized; live staging acceptance open |

**Next steps:** (1) Deploy `YUTORI/apps-script/` & `GrowingTogether/src/` to private Apps Script staging and verify real accounts + phones (`WORLD_SYNC_EMAIL`, `YUTORI_URL`, `GROWINGTOGETHER_URL`, `FINORA_URL`), (2) close FINORA Gate 0 before enabling its redacted `worldPulse_('finora')` emitter, (3) unify `GrowingTogether` CSS tokens onto `universe/tokens.css` and add inline edit for existing `FAMILY_MEMBERS`.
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
