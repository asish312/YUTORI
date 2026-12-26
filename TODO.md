# YUTORI · Release checks

The public preview uses fictional records. The private build reads Google Sheets. Keep the workbook and provider credentials out of the repository.

[Three-app findings, priorities and acceptance criteria](docs/RELEASE_REVIEW.md)

## Before enabling private writes

1. Deploy `apps-script/` to an owner-restricted staging project. Set `OWNER_EMAIL`, a staging copy for `WORKBOOK_ID`, `STAGING_ONLY=TRUE` and the intended `WORLD_SYNC_EMAIL`. Run `validateStagingWorkbook` before and after changes.
2. On a configured copy, use `alignStagingActivities` only if dimensions or test exclusions need alignment. Inspect unresolved IDs and verify the original 12 rows. Rerunning setup can reset feature switches.
3. Compare recorded steps, sleep, digital discipline and newspaper deliveries with the workbook. Check missed deliveries separately from extension credits. Verify the subscription ID, end date and the supported extension column.
4. On iPhone Safari, check outdoor contrast, frame pacing, swipe, pinch, rotation, keyboard input, reduced motion and the horizontal capture strip. Try a lost response and confirm that retry creates only one record. Check the greeting, date navigation, lotus and Journal against accepted entries.

## When enabling optional integrations

- For Gemini, keep `GEMINI_API_KEY` in Script Properties. Leave `GEMINI_ACTIVITY_IDS` blank to preserve grants. A nonempty list replaces existing grants. Test rejection, approval, replay and weekly reflection with fictional evidence first.
- Verify an owner inbox tick, duplicate protection, and the NASA response in Settings → Data & Gemini. See [Worlds](docs/WORLDS.md).
- Validate redacted iPhone Shortcut and DataJar payloads before automatic capture. Verify the shared, owner-only progress signal after both YUTORI and Growing Together are deployed. Keep FINORA changes behind its existing release gate.

## Regression checks

Use Node 22+ and `npm ci`. Run `npm run build` after source edits, then `npm run validate`. Run `node tests/browser-smoke.mjs` and `node tests/pilot-browser.mjs` with Playwright and Chromium. Set `CHROMIUM_PATH` for a local executable. Check `node scripts/universe.mjs --family` when synchronising the sibling Growing Together checkout.
