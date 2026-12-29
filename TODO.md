# YUTORI — Backlog

Everything needed for everyday use is built and running. This file tracks optional future scalability and private setup checks only.

## Setup checklist (for a private copy)

- [ ] Deploy `apps-script/` to your Google Apps Script project with `OWNER_EMAIL`, `WORKBOOK_ID`, and optional `WORLD_SYNC_EMAIL`.
- [ ] Run `validateStagingWorkbook` before connecting live data; verify steps, sleep, digital discipline, and capture replay (confirm a retried request writes one record).
- [ ] Verify iPhone Safari contrast, swipe/pinch, reduced motion, and `Opening on next visit` timing.

## Backlog (future scalability)

- [ ] Optional `GEMINI_API_KEY` weekly reflections and draft inbox review (fictional evidence test first).
- [ ] Optional iPhone Shortcut / DataJar redacted captures and owner-only progress signal across YUTORI, Growing Together, and FINORA.
- [ ] Codebase formatting sweep for files currently flagged by `npm run format:check`.

## Checks & build

```sh
npm run build
npm test
npm run typecheck
npm run boundaries
```
