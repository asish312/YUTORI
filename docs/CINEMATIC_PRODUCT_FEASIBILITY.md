# YUTORI — cinematic experience and product-value feasibility

## Implementation update

The [connected views](UI_EXPERIENCE.md) now run inside the existing HTML build. Two embedded landscapes and two procedural views share the same data and selection. Canvas and native scrolling provide depth, light and reversible movement. A free-roaming 3D environment would need additional asset and device testing. This build has no external art host, extra workbook schema or new server routes.

The practical test is whether this reduces friction. Time a routine observation on an iPhone, then check whether a weekly comparison leads to a useful decision. The [pilot](architecture/PRODUCT-PILOT.md) sets targets of ten seconds per capture and one improved decision per week. Neither outcome has been measured. The proposal below records the earlier assessment.

## Product direction

A universe that grows with you. Make room for life.

YUTORI should turn accepted personal observations, commitments and reflections into a navigable history that helps the owner decide what matters next. Preserve the fast ordinary workspace. Add one optional cinematic Journey, not a collection of unrelated themes, planets, mascots or ornamental dashboards. No life score, streak punishment, diagnosis, invented correlation or simulated evidence presented as real.

## Experience hypothesis: Journey

One visual language: midnight ink, soft ivory, restrained domain-specific colors, luminous particles and a camera moving through an abstract field of time. Avoid an obligatory planet. A naturalistic scene can be evaluated later as a separate asset-driven experiment, not as a requirement for the first useful release.

- Arrival / Today: a quiet horizon behind a single next action, with Quick Add visible immediately. Optional first-visit entrance is skippable; repeat visits go directly to the workspace.
- Explore / Journey: scroll forward and backward to traverse explicitly ordered dates or chapter scales (today, recent week, 30 days, 90 days). Camera depth and color transition continuously; no forced scrolling or changing records on scroll. Explicit keyboard/touch/date controls mirror the scene.
- Observe / evidence: selecting a date or domain reveals the underlying accepted records and existing Observatory chart. Use one shared scene, not a new navigation tab for each chapter.
- Reflect / return: show a real reflection or commitment and one evidence-linked adjustment; user chooses whether to act. Return to ordinary UI immediately.

## Semantics and present data

Current contracts in src/contracts/api.mjs provide daily snapshots (configured dimensions, activity types, value/count, accepted events capped at 80, commitments, selected day) and a single numeric activity's 7/30/90-day dated series with null gaps. worldEvidence in src/frontend/widgets/living-horizon/index.mjs groups configured activities and counts activities with observations; this is coverage, not performance. Its current artistic clock fixes Asia/Kolkata; make timezone explicit/configurable before a broader release.

| Visual property | Mapping |
| --- | --- |
| Domain hue | Stable mapping keyed by configured domain ID/name; legend, not emotion inference |
| Evidence light | Recorded activity coverage (show numerator/denominator) or accepted per-date observation count in the explicitly selected series |
| Date depth | Ordered dates within loaded range; actual missing dates remain visible as unknown |
| Commitment marker | Explicit status and due date; no guessed completion |
| Reflection | User-written content shown only on deliberate selection |
| Ambient motion | Time/pointer response, clearly decorative and unrelated to personal outcomes |

Use seeded layouts, bounded density, and explicit aggregation for large counts; do not equate brightness with wellbeing. A zero-valued record is still recorded. A missing value is not zero. Do not encode exact event time where the contract lacks it. Cross-domain historical visualization requires a new bounded aggregate read model (not 500 sequential RPCs); postpone until user value is proven. No schema change is needed for a current-day scene or a single numeric history. Keep calculations deterministic, optional AI for explanation/draft proposals only.

## Technical feasibility and boundaries

1. Native CSS transforms, opacity and scroll progress (feature detection + passive scroll/rAF fallback); IntersectionObserver for scene visibility. No smooth-scroll dependency or capture-blocking loader. High feasibility with current bundler.
2. One isolated canvas renderer for particles, camera, depth and pointer influence. Canvas 2D fallback with CSS/static semantic evidence list; WebGL2 enhancement only on capable devices. Pointer events never cause backend calls or override touch scrolling. High feasibility, actual quality/performance unmeasured.
3. Scene consumes immutable presentation projection; never writes, requests AI, accesses sheets or stores sensitive text in graphics buffers. Lifecycle start/update/resize/dispose, stop on document hidden/offscreen, respect app motion toggle and OS reduced motion, recover on context loss.
4. Current scripts/module-bundle.mjs only accepts local named static ESM imports; bare npm imports and dynamic imports rejected. First prototype can use local modules. If physically based materials/GLTF are required, deliberately revise build with pinned vendored/browser bundle (e.g. Three.js), audited licenses, deterministic output and matching private/public artifacts. Do not paste CDN scripts or large models into production without validation.
5. Apps Script HTML service is iframe sandboxed; active resources require HTTPS. Public Pages demo remains synthetic. Preserve existing RPC authorization, idempotency, revision checks, manual workflow and AI approval. No public access to workbook. Private deployment remains owner-only until real tests pass.
6. Cinematic realistic Earth, water, trees, volumetric atmospheres and fully animated ecosystems are technically possible but high art/asset/performance effort. Do not promise reference-level fidelity from a basic shader, stock still, or a screenshot. Use original or appropriately licensed art with credits; if prototype fails visual gate, do not integrate.

Technical sources: [MDN scroll timelines](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations/Timelines), [Chrome scrollytelling](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/scrollytelling), [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices), [Three.js renderer](https://threejs.org/docs/pages/WebGLRenderer), [Apps Script restrictions](https://developers.google.com/apps-script/guides/html/restrictions).

## Value roadmap in order

- P0: prove quick capture, reliable commitments, useful daily action and 30-day voluntary use. Reuse the [product pilot](architecture/PRODUCT-PILOT.md).
- P1: isolated visual prototype on the sole primary branch, not a production route by default. One synthetic data-driven scene with reversible scroll, meaningful selection and mobile fallback. Test the same data in a plain list and scene; keep only if it improves comprehension or recall.
- P2: integrate approved scene behind optional Journey entry. Add current day evidence projection and one metric's time journey. No new data tracking burden. Stable domains, keyboard/screen-reader equivalent, reduced motion.
- P3: deterministic weekly review with denominators and an optional user-approved action; recurring commitment and recovery logic only after schema, recurrence, timezone, replay and authorization review. AI explanations require consent, evidence references and no autonomous writes.
- P4: investigate approved low-friction integrations/portable export; multi-domain history only with bounded reads, caching and tests. Keep FINORA and Growing Together ownership boundaries; no copying entire datasets.
- P5: commercial discovery: local/owner-controlled edition first, optional paid hosted convenience or integrations only after repeat usefulness and willingness to pay. Current GPL-3.0-only code is not a proprietary moat; respect distribution obligations. A hosted product needs tenant isolation, authentication, quotas, deletion/export, privacy, secure billing, support, cost model and operational readiness. Do not market a staged Apps Script pilot as SaaS.

## Gates (proposed targets, not measured results)

- Visual: actual live desktop and iPhone Safari review with supplied references; coherent typography, depth, fluid reversible motion, no overlap, cheap-looking placeholder or hidden essential controls. Owner accepts the live prototype; screenshots and CI alone cannot prove art quality.
- Performance: usable action before optional renderer; no additional RPC per animation frame; target 60 fps desktop and 30 fps on supported mobile while animating, profile frame times/thermal and battery behavior on real devices; adapt resolution/density, stop loops in hidden tabs. No mandatory loading animation. No regressions in capture friction.
- Accessibility: keyboard and touch date navigation, semantic evidence list and labels, contrast, reduced motion, no pointer-only interactions or scroll trapping.
- Data: null vs zero, exact evidence mapping, empty/partial/stale snapshots, stable ordering, 80-event cap, context loss, re-render/disposal, no writes from scene.
- Build: format, typecheck, boundaries, tests, browser smoke, deterministic regeneration of apps-script/Gateway.gs, apps-script/Index.html and docs/index.html. Never hand-edit generated outputs.
- Product: typical capture <=10 seconds, daily burden <=2 minutes, at least one useful decision/caught responsibility per week, voluntary continued use on day 30. These are hypotheses; measure with consenting pilot participants, not screen-time engagement.
- Release policy: only the repository's existing main branch (no new branches). Small reversible commits. No production deployment or live workbook mutation until gates are met.

First decision: build the isolated abstract, time-driven scene and compare it with the reference quality on real devices before any runtime integration. If it cannot meet visual quality or improve usefulness, keep the plain workspace; do not expand features just to justify the project.
