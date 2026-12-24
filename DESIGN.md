# YUTORI — DESIGN.md

Design system inspired by **Apple** (spatial restraint, alternating full-bleed clarity, museum-grade pacing) and **Raycast** (obsidian command speed, frosted pill chrome, zero-clutter keyboard flow), anchored to [`universe/tokens.css`](universe/tokens.css).

## 1. Visual Theme & Atmosphere
- **Role:** HOW — daily evidence, reflection, habits, and the shared Solar Atlas hub.
- **Mood:** Calm obsidian observatory lit by *First Light*. Space breathes; UI chrome recedes so daily intent takes center stage.
- **Zero-dependency rule:** Use pure CSS, Canvas 2D, and WebGL2 inside Apps Script `HtmlService` and static previews—no external CDN animation frameworks (`Three.js`, `GSAP`, `p5.js`).

## 2. Color Palette & Roles
- **Canvas:** `#050914` (`--y-bg`), deep cosmic slate gradients rather than flat `#000`.
- **Glass Surfaces:** `rgba(8, 13, 26, 0.72)` (`--y-glass`) with `rgba(255, 255, 255, 0.14)` border (`--y-glass-border`).
- **Hairlines:** `rgba(255, 255, 255, 0.09)` (`--y-hairline`) and soft `rgba(255, 255, 255, 0.055)`.
- **World Chapter Accents (RGB tokens):**
  - Sun / YUTORI: `245, 200, 107` (Gold)
  - Earth / GrowingTogether: `120, 200, 255` (Sky) & `75, 227, 181` (Emerald)
  - Saturn / FINORA: `247, 178, 103` (Amber)
  - Reflection / Rewind: `194, 155, 255` (Violet)

## 3. Typography & Hierarchy
- **Display:** Editorial serif (`Georgia, serif`) / tight tracking (`-0.035em`) for celestial headings and solar titles.
- **UI & Body:** `system-ui, -apple-system, sans-serif` with crisp contrast and generous `1.55` line height.
- **Numeric Precision:** Use `tabular-nums` for distances, travel times, dates, and streak/observation counts.

## 4. Layout & Motion Choreography
- **Scroll Chapter Tour (Meng To pattern):** Scroll progress glides smoothly through solar chapters (`Sun → Earth → Saturn → Moon`) with a subtle frosted vertical chapter rail and click-to-focus handoff.
- **Algorithmic Atmosphere (seeded, honest):** Dust motes, solar corona wisps, and orbital rhythms use deterministic math—never decorative fake stats.
- **Accessibility:** Always honor `prefers-reduced-motion: reduce`, keyboard navigation, and `>= 44px` interactive targets.
