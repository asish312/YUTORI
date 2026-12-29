# YUTORI — Product priorities & implementation roadmap

**A personal intelligence experience for intentional living.**  
This is a design roadmap. See [release checks](TODO.md) for open work and [the pilot guide](docs/architecture/PRODUCT-PILOT.md) for implementation details.

YUTORI is the confirmed product and repository identity. Use it consistently in the app, documentation, deployment, configuration and future integrations. The old workbook name is legacy migration metadata only; do not expose it as a second product identity. Owner-approved tagline: Make room for life.

## 1. The promise

YUTORI is a quiet personal operating system that helps a person do what they intended, understand what actually happened and get back on track when life changes. It should be valuable even on days the app is never opened.

The aim is not to capture every possible metric. It is to remove avoidable mental overhead and make commitments visible, actionable and honest. Accountability means showing the difference between intention and evidence, not punishment, surveillance or artificial engagement.

**Non-negotiables**

- Capture once; reuse everywhere. Automatically collect only approved data that serves a clear purpose.
- One canonical ledger, one deterministic decision engine, one source of truth per kind of record.
- Manual effort is reserved for decisions and observations that cannot be inferred reliably.
- A user can change activities, schedules, targets, reminders, sources and AI settings without code changes. No personal IDs, goals or provider secrets in source.
- Accountability is explicit and opt-in: completed, missed (confirmed), not observed, deferred, exempt and upcoming are distinct states. Never fabricate completion or shame a user.
- A rich visual experience must reveal something useful, never compete with daily life.
- AI is optional; it interprets and proposes. The system remains fully usable without it.

## 2. The daily experience: three moments, not twelve forms

| Moment | Experience | User effort |
|---|---|---|
| Start | Quiet briefing: one chosen priority, upcoming commitments, relevant context, any actionable signal | Read or listen; optionally choose a priority |
| During | Automatic health sync; one universal voice/tap capture for commitments, completed routines, measurements and occasional events | Only when something actually needs capturing |
| Close | Reconcile only unresolved, important commitments and missing evidence; offer complete, defer, skip/exempt, or leave unknown | A short, optional batched check-in |

Target: under 60 seconds of *routine manual administration* per normal day, not including deliberate reflection or actual activities. Validate with a two-week real-use pilot; aim for a median below 60 seconds and at most two routine prompts/day by default. These are proposed targets, not measured results. Respect quiet hours, rest/travel/illness context and a pause switch. Do not backfill every missed check-in after an absence; resume from today.

**The accountability loop:** choose → do → observe → close or reschedule → learn. Carry a commitment forward with the same ID, expose age and deferrals, distinguish a planned date from a hard deadline, and suggest a smaller next action when something repeatedly slips. A missed observation is not a missed habit. Explicitly confirmed misses remain visible. The user chooses which commitments are important and whether reminders are firm; the app never blocks access to the phone or coerces disclosure.

## 3. Minimal storage: five active worksheets, no domain proliferation

Target five worksheets for a personal installation, not seventeen operational tabs. The private legacy workbook stays backed up and readable. Physical names and typed headers become final only with the implementation contract. Do not create separate tabs for every health metric, habit, device, vehicle or AI model.

| Sheet | Responsibility | Write ownership |
|---|---|---|
| Config | Versioned settings, activity/metric definitions, sources, rules, permissions, budgets and preferences | Validated owner/app configuration commands; never secrets |
| Ledger | Immutable accepted facts, explicit corrections, task transitions, context, reflections and audit events | Authenticated backend only |
| Commitments | Small, query-efficient current task/recurrence-instance projection | Backend; rebuild from ledger |
| Daily | One compact per-local-date derived summary with coverage, rule version, evidence references and optional review reference | Backend; rebuild from ledger and effective config |
| Inbox | Bounded untrusted manual/voice/AI submissions, proposals, exceptions and retryable work | Authorized submitters may stage; backend validates, claims, approves and records outcome |

No permanent duplicate Manual_Entry, Raw_Events, Activity_State, domain expense views, review or log sheets. No dashboard formula forest. Derive charts, activity status, vehicle/household views and data health using shared backend queries. Store only generated reflections explicitly accepted or useful, as distinct derived/narrative events with provenance; never confuse them with facts. Technical logs use redacted platform logging with bounded retention. Queue diagnostics may live in Inbox with typed records and retention. If later scale warrants a real job store/database, move it behind repository interfaces; do not squeeze unrelated semantics into unvalidated JSON.

**Contract sketch (not a deployed schema).** Config: kind, id, version, effective_from/to, enabled, typed definition, updated_at. Ledger: event_id, idempotency_key, schema_version, event_type, subject_id, source_id, source_record_id, occurred_at, received_at, local_date, timezone, quality, supersedes_event_id, typed payload. Commitments: stable id, title, state, planned_date, due_date, deferred_until, recurrence_parent, transition_version, last_event_id. Daily: local_date, input_revision, calculation_version, typed measures, outcomes/coverage, review_event_id, updated_at. Inbox: item_id, kind, status, source, created_at, expiry, validated payload, target/version, evidence, approval state, result reference. Define required/optional fields, type/unit constraints and enum schemas by record kind. Common columns are queryable; JSON payloads are schema-validated, not an arbitrary data dump. App settings provide a friendly editor; direct privileged sheet config edits must pass validation before becoming active. Sheets is not a transactional database: serialize mutations, recover/replay projections after partial failure, reject stale version conflicts and test crash recovery.

### Migration from the actual v1.0.0 workbook

The supplied workbook has 17 sheets, 30 settings, 12 configured activities and independent raw events. Keep its useful event-first design, activity IDs, provenance and feature flags. Its separate state and dashboard layers are not independent evidence.

| Existing workbook | Target disposition |
|---|---|
| Control_Center, Activity_Config, Reference_Data | Config: retain IDs, normalize typed rules, tracking modes, source policy and effective dates |
| Raw_Events | Ledger: import accepted observations preserving original IDs, timestamps, units, source and quality |
| Day_Context | Ledger: dated context events |
| Commitments | Ledger task creation/transitions + Commitments projection; preserve identities, mark imported snapshots |
| Activity_State, Daily_Review | Recompute Daily; preserve historical review text as labelled imported narrative if useful; no invented evidence |
| Digital_Discipline, Vehicle_Expenses, Household_Expenses | Ledger typed events, matching existing event IDs before importing; deduplicate rather than copy both raw and domain records |
| Manual_Entry, AI_Review_Queue, Command_Queue | Inbox: only unresolved actionable items, expired commands archived not executed |
| Automation_Log, Ingestion_Log | Archive diagnostics privately; retain necessary audit evidence, no routine duplicate records |
| Ops_Dashboard | Replace with application read views; archive original formulas for reference |

Preflight: inspect native formulas if available, reconcile contradictory statuses, missing raw references, dangling command IDs, partial schedules, duplicate IDs, fixed-range formulas and hardcoded integrity metrics. Mark imported/test/unverified records distinctly; never fabricate a missing event to make totals agree. Preserve original workbook privately, dry-run to a new staging workbook, report counts by source/type, collisions, ambiguous records and rejected rows; require explicit owner sign-off before cutover. Repeat import idempotently; test rollback to backup. Do not migrate private workbook data into Git.

## 4. What to track (and what not to)

Start with only three decision surfaces; the analytics may be rich, but capture must stay lean:

- **What matters today:** one priority and a small set of real commitments, recurring responsibilities and selected habits. Default suggestion is no more than three manually tracked routines; existing twelve definitions may be retained disabled or automatic until the owner chooses.
- **How life is going:** approved, automatically available Apple Health aggregates (start with sleep, steps and exercise; weight only if requested). No mandatory water, mood, meal, HRV, calorie or screen-time journal. A metric is enabled only when a user can name the decision it improves and a capture method is sustainable.
- **What needs attention:** occasional maintenance, household refill/vehicle records, intentional digital-use reflection, and a short optional note. Keep these event-driven, not daily chores. Finance stays in FINORA; link a transaction reference rather than duplicate the ledger. Growing Together remains independent.

Tracking modes: completion, accumulate, latest measurement, source-total snapshot, duration. Examples: weight means measured, not target 1 kg; cumulative water adds distinct entries; Apple Health steps updates replace the same source/date total rather than sum overlapping snapshots. Config defines unit, schedule, operator/target, rest-day policy, source precedence and correction rules. Use only supported capture sources; don't infer per-app Screen Time from nothing. Digital discipline can use a deliberate user check-in or optional verified screenshot extraction; do not pretend to monitor unrestricted iOS activity.

## 5. One capture path, multiple intelligence layers

```mermaid
flowchart LR
    A[Apple Health / Shortcuts] --> G[Authenticated capture gateway]
    B[Siri / on-device model] --> G
    C[App quick capture] --> G
    D[Gemini app / voice / schedules] --> I[Untrusted Inbox]
    I --> G
    G --> L[Canonical Ledger]
    L --> E[Deterministic life engine]
    E --> V[Today / Patterns / Life]
    E --> R[Bounded evidence packet]
    R --> AI[Optional Gemini API]
    AI --> I
```

| Layer | Use it for | Do not use it for |
|---|---|---|
| Siri + Apple Intelligence on-device model in Shortcuts | Natural language capture, extracting task/date/quantity, short local summaries, hands-free interaction | Assuming all Siri requests stay local; unvalidated writes; pretending a model sees Health or calendars without permission |
| Deterministic Shortcuts / Apps Script | Stable capture, sync, idempotency, schedule evaluation, reminders, data quality, projections, action permissions | Calling an LLM every time a fact is recorded |
| Gemini API (API key server-side) | Bounded structured classification, ambiguity resolution, evidence-grounded weekly reflection, natural-language questions, suggested corrections | Whole-ledger uploads, fabricated measurements, authoritative scores, arbitrary cell edits |
| Gemini app / Live voice | Conversational capture, calendar and task planning, optional scheduled briefing/review, drafting proposed configuration changes | A second ledger, unrestricted mutations, assuming it can call a custom API or edit a particular sheet without verified account capabilities |

Apple's Shortcuts supports an on-device model on compatible devices; explicitly choose it for local parsing when available. Siri is the invocation surface, not a guarantee that all processing is local. Deterministic fallback is dictation + tap or typed capture. Google Gemini app schedules/workflows and connected-app access depend on plan, region, settings and permissions; test the actual account before relying on them. Gemini API billing/quotas are separate from app access.

### Creative AI workflows that remove friction

1. **Voice to action.** “Move my workout to tomorrow, remember to service the car next week.” Extract two proposed actions, preview interpreted dates and existing matching commitments, then commit through the gateway. If the local model is unavailable, ordinary voice dictation still works.
2. **Adaptive morning brief.** Optional Gemini app schedule reads an authorized minimal summary plus calendar context and gives one practical priority. Calendar remains authoritative for events. If the Gemini app cannot read the summary, use a safe copy/share flow or backend-generated brief; never make its availability a dependency.
3. **Ledger reconciliation.** Deterministic checks identify duplicate keys, contradictions, missing source data, unit issues and stale commitments. Gemini API or Gemini app reviews only flagged, minimal evidence and drafts structured corrections with source references. It must never invent a missing Health measurement or silently replace a recorded fact.
4. **Context-aware recovery.** “I'm travelling for three days.” Propose dated schedule/notification exceptions, preserve original defaults, resume automatically on expiry. Never retroactively excuse commitments without explicit correction.
5. **Weekly clarity.** Generate one observation supported by data, one useful adjustment or experiment, and one question if needed. Retrieve bounded evidence and label uncertainty. No generic AI motivational speech or speculative medical conclusions.

### Authority and correction protocol

- Read/query tools return bounded, evidence-linked aggregates; minimize disclosure. Model outputs are untrusted, schema-validated proposals.
- Low-risk explicit capture may commit after validation (e.g., “log 20 minutes meditation”); ambiguous dates/units or duplicate intent require a preview. Destructive actions, goal/schedule changes, exports and ledger corrections require scoped explicit approval bound to proposal ID, payload/version and expiry.
- Original observations are immutable. A correction is a new event referencing the prior event, with reason, evidence, source, timestamp and actor. Deterministic projections replay the correction. Undo uses a compensating event. Exact duplicate replay is a no-op; conflicting duplicate payloads are exceptions.
- The agent cannot certify its own guess as fact. Deterministic repair of rebuildable projections can be automated; uncertain source-level repairs stay in Inbox for review.
- Direct Gemini spreadsheet interaction, if supported, is limited to a separate staging interface/export or Inbox-only access via a scoped bridge. A protected or hidden tab alone is not security. If the app has broad workbook access, do not grant it the canonical workbook; use a separate private staging workbook as an optional integration boundary, not a second source of truth. No custom agent API/connector assumed available until tested.
- One scheduler owns each responsibility. Apps Script owns core ingestion, reconciliation and due-work evaluation; iOS automations own device-side capture; optional Gemini schedules own advisory briefings only. Leases, idempotency and expiry prevent duplicate jobs, not assumptions of exact trigger timing.

### Cost, privacy and operational policy

Default AI off, health/finance sharing off, provider/model configurable, API key in Script Properties. Separate flags for local capture, external classification, scheduled reflection and agent writes. Prefer deterministic routing; AI only on ambiguity or meaningful review. Use configurable token/call/output limits and per-day budget, compact evidence packets, timeout, bounded retries with backoff, deduplicated jobs and graceful no-AI fallback. Never guarantee free API use; check provider data-use terms before transmitting personal data. Store no unnecessary raw voice/audio or screenshots; redact identifiers. Health remains authoritative in Apple Health. Owner-only web app where supported, revocable per-source credentials, least privilege, encrypted transport, no secrets in URLs, sheet cells or public repo. Allow export, pause, retention and deletion; deletion requires controlled purge of originals/derived data and backup retention handling. Archive only after verified backup/export, preserve replayability and correction references. Monitor Apps Script quotas and bounded batch reads; no full-sheet scan per click; partition/archive as usage grows, migrate repository adapter if justified.

## 6. A visually rich experience with minimal navigation

**Three main destinations** (plus unobtrusive settings): Today, Patterns, Life. A persistent universal capture/voice button; optional contextual Ask AI, never another mandatory chat page.

- **Today — the living canvas:** one priority, a time-aware day ribbon, a compact commitment queue, automatic signals and a single meaningful next action. State changes animate subtly; the visual rhythm reflects real evidence, not decorative activity. Missing/stale data is distinct from zero.
- **Patterns — the life rhythm:** weekly/monthly calendar heatmap, personal-baseline trend with coverage, meaningful routine consistency and planned vs observed timeline. Filter by context (work/rest/travel), tap to see why and source evidence. Show fewer charts with actual insight; no universal life score or guessed causation.
- **Life — commitments and care:** persistent commitments, recurring responsibilities, optional household/vehicle records, chosen goals and reflections. Domain detail opens only when useful. A small “needs attention” queue surfaces repairable data problems and aging commitments.
- **Settings:** one clear control surface for modules, schedules, permissions, sources, reminders, AI budget, themes, motion, data export and diagnostics. Not a fourth daily chore.

Visual direction: calm, premium, atmospheric depth and restrained light, responsive mobile-first portrait and complete desktop layouts; purposeful transitions, accessible contrast and reduced-motion support. Rich data-driven visualizations, not a spreadsheet in a costume. No mandatory animated mascot; optional genuine 3D companions are deferred to [The Little World research backlog](docs/THE_LITTLE_WORLD.md). No rewards currency, daily compulsory streak, infinite feed or generic AI chatbot. A quiet visual acknowledgement of real follow-through is welcome. Optional weekly progress and personal bests must not punish rest or missing data. Test capture in one or two interactions and useful review within seconds.

### Signature experience: depth without clutter

The design goal is **minimal interaction, rich understanding**. Minimalism means reducing competing choices and manual input, not removing useful analytics. The home surface is calm and immediately actionable; deeper analysis is one tap away. Use the same design system across every view, not a collection of unrelated dashboards.

- **Living Day:** a real time-based ribbon of observed events and planned commitments; planned and observed lanes are visually distinct. Where only daily totals are available, show them as totals, never invent event times or interpolate an activity timeline.
- **Life Rhythm:** a week/month/year calendar showing evidence-backed outcomes, rest/exempt days and unknown coverage. Select any date to inspect the day's story, actual observations and open commitments.
- **Commitment Flow:** show the movement of commitments from planned to completed, deferred, overdue or cancelled using a compact flow diagram or Sankey when enough transitions exist. Count distinct commitments or transitions explicitly; avoid double-counting tasks carried across dates. A tap reveals aging, repeated postponement and the next action.
- **Personal Observatory:** interactive trend explorer with 7/30/90-day or custom ranges, personal baseline bands, like-for-like context comparisons, source freshness, units and sample size. Small multiples and synchronized date selection reveal patterns without adding daily tracking work.
- **Life Signals:** ranked, evidence-backed changes worth attention: meaningful improvement, persistent friction, approaching responsibility or missing source. Each signal explains why it matters and offers one action, dismissal or investigation. Don't manufacture alerts when nothing warrants attention.
- **Review in moments:** an optional weekly narrative connects intention, observed outcomes and one realistic adjustment. Use deterministic summaries when AI is off; AI adds explanation rather than new facts.

### Analytics contract and prioritization

| Priority | Visualization / analysis | Question answered | Computation and safeguards |
|---|---|---|---|
| Core | Plan vs actual timeline, daily rhythm | What happened and what still needs attention? | Event timestamps only where known; planned and observed distinct |
| Core | Calendar heatmap / matrix | Am I following through on what I chose? | Applicable scheduled instances; completed, confirmed missed, deferred, exempt, unknown separate; show denominators |
| Core | Commitment flow, age and deferral | Where do my commitments get stuck? | Stable IDs, transition history, distinct-task counts, explicit date cohort; no duplicated carry-forward |
| Core | Baseline trends and comparisons | What changed in rest, movement or selected routines? | Source-aware daily aggregates, rolling median/mean as defined, sample count, coverage and comparable context |
| Core | Data trust and freshness | Can I trust these signals? | Reconciliation exceptions, source availability, duplicates, missing observations and last successful sync; drill down to evidence |
| Conditional | Household / vehicle rhythm | What needs attention soon? | Existing event history, interval distributions and validated full-tank economy; estimates visibly labelled |
| Later | Cross-signal explorer / experiments | Which patterns are worth testing? | User-chosen variables, paired observations, minimum sample threshold, context and confounders; correlation is not causation |

Every chart must have a named question, a deterministic metric definition, units, date range, coverage, accessible alternative, and an actionable interpretation or a legitimate reason to be shown. Do not add a chart just because a library supports it. No single life score, fake precision, empty 3D dashboards, or unobserved time-allocation estimates. Data-driven motion, optional reduced-motion mode, fast transitions, neutral empty states and responsive chart sizing are requirements. Default Today should load a compact summary; fetch detailed views lazily with bounded queries. Use shared metric definitions and cached/rebuildable projections, not additional per-chart worksheets. The user may pin, hide and reorder supported analytical modules through Config, with safe defaults. AI may explain a chart or propose an experiment, but the same numbers and visuals must work without any model call.

### Visual design language

Modern, understated and distinctive: editorial typography, generous breathing room, layered depth, adaptive light/dark themes, deliberate accent color and soft data-driven motion. Build a coherent visual grammar for evidence, commitments, uncertainty and positive progress. Avoid a rigid collection of generic cards; prefer a narrative composition with one focal visualization and progressive disclosure. Mobile portrait first, desktop expands the same information hierarchy into a richer analytical canvas. The signature components must be keyboard/touch accessible and usable with reduced motion; measure performance on the actual target device. Design with synthetic fixtures before exposing personal records. Visual and interaction choices are proposals to validate in prototypes, not implemented screens.

## 7. Priorities and gates — execute one phase at a time

| Priority | Deliverable | Exit gate |
|---|---|---|
| P0 — now | Approve YUTORI product direction; freeze minimal schema and migration mapping; inventory real sources and current Shortcuts; choose pilot activities; prototype the signature visual experience using synthetic data | Owner signs off on five-tab model, data collection policy and visual direction; no speculative tabs |
| P1 — trust | Create staging workbook via additive/mapped migration; build authenticated event gateway, typed config, deduplication, correction/replay, minimal projections, read-only data audit and tests | Retry/late/out-of-order/multiple-source tests pass; duplicate & contradictory fixtures reconcile without invented facts; rollback demonstrated; no real AI required |
| P2 — effortless capture & accountability | One reusable Submit shortcut, local voice parsing with deterministic fallback, approved Health sync, commitment lifecycle, due/expiry/quiet-hour logic, optional daily close | Real iPhone capture works, one task identity survives deferrals, missing ≠ missed, no duplicated notifications, offline/retry behaviour verified |
| P3 — living app | Today, Patterns, Life, universal capture, settings, Living Day, Life Rhythm, commitment flow, Personal Observatory, data trust, accessibility and feedback | Same API/ledger on every surface; fixture-verified analytics; usable phone/desktop, reduced motion; initial two-week pilot measures manual burden and usefulness |
| P4 — AI leverage | Gemini API adapter and reviewed ledger corrections; optional Gemini app voice/briefing and calendar/task workflows through tested integrations | AI-off experience passes; provider outage/cost cap safe; proposals audited; permissions and real account capabilities validated; no unauthorized write |
| P5 — improve only from evidence | Retain useful insights, remove unused metrics, optional integrations and experiments | Demonstrable reduction in work or better follow-through; no expansion purely for novelty |

P2 can include local model capture without enabling external AI. Build the core and visible daily experience together in small vertical slices, not months of invisible backend work; avoid a full UI before the data contract. At every phase maintain setup instructions, tests and a rollback path. Acceptance targets are proposals, not claims of existing functionality. The pilot should assess capture time, missed/duplicate submissions, useful reminders, recurring manual burden, and whether the user actually wants to keep using it. No metric collection just to measure engagement.

## 8. Stop list

Not in v1: new per-domain worksheets, giant daily forms, mandatory scores, automatic health judgments, AI-written facts, replacing Apple Health/calendar/FINORA, vector databases, multi-user SaaS, multiple agent frameworks, arbitrary automation of device actions, always-on AI, and visually decorative features that slow capture. Add only after a clear use case, consent and demonstrated value.

## 9. References and status

- Existing private v1.0.0 legacy workbook (migration source; not included in repository).
- Previous project designs: recoverable from Git history before this consolidation. Earlier single-row daily ingestion, conflicting analytics/memory tab plans and AI-generated global scores are superseded.
- Apple Shortcuts model selection: https://support.apple.com/guide/shortcuts/use-apple-intelligence-in-shortcuts-tpg3vrvwmclv/ios
- Gemini scheduled actions: https://support.google.com/gemini/answer/16316416?hl=en-IN
- Gemini tasks/workflows and connected apps: https://support.google.com/gemini/answer/17094507
- Gemini Developer API: https://ai.google.dev/gemini-api/docs
- Gemini pricing: https://ai.google.dev/gemini-api/docs/pricing

Capabilities, costs, iOS background execution and access permissions must be tested on the owner's actual device/account at implementation. This plan does not authorize migration, scheduling, API use, deployment or external data transmission.
