# One day across three worlds

Reviewed 26 December 2026 against YUTORI `5bdb9dc`, Growing Together `b91e129` and FINORA `135b908`. Source checks and browser tests use fictional data. A private release still needs account and workbook tests.

## Design direction

Open on a living sky. Let a moving planet take the visitor to a different world only when they choose it. On Today, one suggestion should explain why it matters, open the right action and leave the decision to the user. Dust converges on the lotus, a confirmed reflection lights the tree and a shared family moment lights the family sky. Use quiet transitions and local time to connect the pages. Keep balances, identities and notes in the app that owns them.

A caregiver should be able to go straight to a due visit. In FINORA an unexplained balance deserves more attention than an animation. The same visual language can serve different jobs. Keep urgent information legible when every effect is switched off.

## Confirmed issues and acceptance checks

| Priority | Finding | Change or release condition | Pass when |
| --- | --- | --- | --- |
| P0 | FINORA computes a reconciliation gap using live balance less anchored closing in MobileDataService.gs. applyWaterfallToIntegrity_ uses that gap for integrity status. The existing Gate 0 checklist flags the mismatch of periods. | Leave the accounting release on hold. Compare like-for-like dates and independent evidence before changing how integrity is reported. | A fixture with a valid later transaction has no false historical discrepancy. A genuine same-date discrepancy remains visible. Validate on a private copy with the engine and mobile preflight suites. |
| P0 | Public previews, private Apps Script bundles and optional ingestion have different entry points. A Git push alone cannot verify private access. | Use the deployment map below. Retain the installed version and backup first. | Owner can open the intended copy, unauthorized users see no records, child views hide adult-only information, and a repeated save after a lost response creates one record. |
| P1 | Two open handlers could bring the map back after dismissal. The 30-second opening could not be shortened in Appearance. | Fixed in YUTORI. Choose full, short or direct entry. | Escape, Enter and reduced motion all reach Today. The map stays closed until requested. |
| P1 | The count could lead to a hidden list. A stacked review left unused scroll space. Journey repeated workbook diagnostics. | Fixed in YUTORI. The count opens domains and the lotus explains the recommendation. Review replaces the scene. Diagnostics stay in Settings. | Today fits the viewport at normal zoom. Review, back, page controls and saved records work at phone and desktop widths. Content stays reachable with larger text. |
| P1 | A general focus principle could appear when no goal was active. Key presence did not establish that Gemini produced a response. | Local time, schedules, records and due dates now drive the default. Display the actual source. | A closed or confirmed missed window is skipped. A missing key or exhausted quota leaves a working action. No note or task title goes to the perspective endpoint. |
| P1 | Multiple reads of the same health/digital sheets and repeated rendering during a save. | Reuse reads within a request and retain the mounted view until acknowledgment and refresh. | Verify one record and a clear receipt. Measure median and slowest save across ten comparable trials on the private workbook before claiming a speedup. |
| P1 | The manual inbox needed intervention and an APOD outage left a vague 503 message. | Optional owner clock for READY manual entries. APOD server errors try the asteroid feed once. | Two clock ticks process each manual row once and leave Gemini drafts alone. Diagnostics identify a working alternate feed or show the outage. |
| P1 | Growing Together skipped the saved pulse outside fullscreen. Its shared-star browser test timed out. | Fixed in Growing Together `06b7052`. | Parent and child story tests pass. An unlinked entry without a self thread lights the shared star, never a friend. Reduced motion stays still. |

## Proposed improvements

| Priority | Proposal | Acceptance criterion |
| --- | --- | --- |
| P2 | Use shared visual tokens for the three orbit controls, focus states and typography while keeping each app's own data hierarchy. | Screens at 320, 390 and 1440 pixels show one orbit entry, one settings entry, one clear primary action and no overlapping text. |
| P2 | Offer a contextual shortcut between apps only for a verified, authorized signal. | A family reminder opens Care. Links carry only an allowed intent. Missing permission leaves the current app functional. No FINORA signal before Gate 0. |
| P2 | Tune motion to device performance and real use. | Verify frame pacing, text contrast and keyboard dismissal on iPhone Safari. No background frame loop in a hidden tab. No forced introduction. |

## Deployment map

| Project | Source for the existing Apps Script project | Keep separate |
| --- | --- | --- |
| [YUTORI](DEPLOYMENT.md) | All files directly inside `apps-script/`, including the matched Index.html, Gateway.gs and manifest | `docs/` is the fictional GitHub Pages build. `src/` is development source. Orbit and ingestion are separate integrations. |
| [Growing Together](https://github.com/asish312/GrowingTogether/blob/main/docs/DEPLOYMENT.md) | `src/` with all matching HTML partials. On the reviewed base only Journal.html changed. | Never copy the generated public demo into the private project. Verify parent and child views separately. |
| [FINORA](https://github.com/asish312/FINORA-Living-World/blob/main/docs/deployment.md) | Separate mobile project from `src/mobile-app/` and transaction project from `src/transaction-engine/` | Do not mix the two Code entry points or redeploy ingestion for a visual change. |

For updates, edit the existing deployment and select a new version to preserve its URL. Keep the previous version for rollback. Rolling back code cannot undo writes already made to Sheets.
