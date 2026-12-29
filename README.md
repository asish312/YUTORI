# YUTORI · ゆとり

**Make room for life.**

*A universe that grows with you.*

Time is finite. Attention is precious. YUTORI exists to help you act on what matters — a healthy body, a calm mind, meaningful relationships, the courage to learn, and the discipline to return after setbacks.

There is no predetermined ending. No streak shaming. No endless dashboard to babysit. Your days simply become quiet evidence — light over water, a clear suggestion when you need one, and a gentle way back to real life.

[**Explore the interactive preview**](https://asish312.github.io/YUTORI/) · [**Jump straight to Today**](https://asish312.github.io/YUTORI/?view=today) · *Zero sign-in · fictional data · runs in your browser*

[**Try the Orbit widgets**](https://asish312.github.io/YUTORI/orbit/) · [Screenshots and setup for iPhone](orbit/README.md)

## One evening with Mira

[![YUTORI at twilight with Mira’s next activity and daily progress](docs/screenshots/today.jpg)](https://asish312.github.io/YUTORI/?view=today)

Mira has a few minutes before dinner. On **Today**, she can check **Why this?**, decide whether she has time for a walk and log what actually happened.

| **Journey** | **Patterns** |
| --- | --- |
| [![Journey connects Capture, Patterns, Life Desk and Reflect](docs/screenshots/journey.jpg)](https://asish312.github.io/YUTORI/) | [![Life Patterns activity history with gaps for days without a record](docs/screenshots/patterns.jpg)](https://asish312.github.io/YUTORI/) |
| Follow the walk from a single entry to the week’s patterns, open commitments and an evening reflection. | Choose **Movement** and tap a light to revisit that day. Hollow lights are days without a record. |

---

## A walk through your day

Open the preview and begin with a **60-second cosmic Opening Voyage** (configurable in Settings: `60s`, `30s`, `15s`, `8s`, or `Off` — click **Skip / Enter YUTORI** anytime). Five calm spaces live along the bottom bar:

| Space | What you see & why it matters |
|---|---|
| **Today** | *One quiet next step.* Time-of-day sky, glowing lotus/mandala over water, one explainable suggestion (**Why this?**), **Log activity** (`Completed` / `Missed` + note), **Explore today** domain rings and quick-capture chips, and **Review day** (8 lenses: `Insight`, `Vitals & Screen`, `Observations`, `Focus`, `Reflections`, `Domains`, `Records`, `Week`). |
| **Journey** | *The whole loop in one glance.* Connects **01 Capture → 02 Patterns → 03 Life Desk → 04 Reflect** so a first-time visitor immediately understands how the day flows. |
| **Life Desk** | *Calm commitments.* Priority-ranked focus queue (`Next up` + due groups) with honest carry-over age, time-boxed nudges (`Try 10 min`), and one-tap completion. |
| **Patterns** | *Your days in motion — without streak guilt.* Switch between **Reading**, **Focused work**, and **Movement** across **7d / 30d / 90d**. Toggle between the glowing **Timeline** wave and the **Calendar & review** coverage grid with observed averages and day-level evidence. |
| **Journal** | *Close the day with stillness.* Moonlit tree scene with **Write reflection**, optional **Reflect with AI**, and **Look back** (`1 day`, `1 week`, `365 days` earlier, or any date). |

### Always nearby (top bar)
- **YUTORI Universe (orbit button)** — Step back to the living solar system linking **YUTORI** (Sun), **Growing Together** (Earth), **FINORA** (Saturn), and the **Moon** (`Rewind your memories`). Includes the **Solar Atlas** (inner planets through the Kuiper Belt and Oort Cloud), **Rewind your year** day-of-year slider, **Zen mode**, and **NASA space facts**.
- **Search** — Find activities, records, pages, or **Describe your day** with an AI draft.
- **Guide**, **Date strip**, & **Settings** — Contextual page guidance, 7-day date browsing, and four clean Settings sections (`Appearance`, `Life & intelligence`, `Data & Gemini`, `World links`).

---

## Connected ecosystem

One life, three focused worlds — linked from the orbit button:

| World | Focus |
|---|---|
| **[YUTORI](https://github.com/asish312/YUTORI)** | **HOW** — daily evidence, habits, patterns, reflection |
| **[Growing Together](https://github.com/asish312/GrowingTogether)** | **WHY** — family care, memories, shared growth |
| **[FINORA](https://github.com/asish312/FINORA-Living-World)** | **FUEL** — calm money clarity, reserves, evidence-backed ledger |

Read the companion story: [One Ordinary Day](STORY.md)

---

## Run locally or make it your own

```sh
npm ci
npm run build
npm test
python3 -m http.server 8000 --directory docs
```

For your private copy (Google Sheets + Apps Script): copy everything inside [apps-script/](apps-script/) into your Apps Script project, connect your Google Sheet, and follow [Deployment](docs/DEPLOYMENT.md) · [Plain-language guide](docs/GUIDE.md) · [Personal goals setup](docs/PERSONAL_GUIDE.md) · [Connected worlds](docs/WORLDS.md) · [Backlog](TODO.md).

## Publishing the demo

Set [Pages → Source](https://github.com/asish312/YUTORI/settings/pages) to **GitHub Actions**. Run [Public demo](https://github.com/asish312/YUTORI/actions/workflows/check-demo.yml) on `main` for the first release. Changes to the demo source trigger future builds.

The workflow checks the build at desktop and phone widths before publishing. It then tests the public URL and saves three screenshots in the `demo-screenshots` artifact. To update this gallery, review the images and copy them into [docs/screenshots](docs/screenshots/).

## License

See [LICENSE](LICENSE). Third-party assets and fonts retain their own terms.
