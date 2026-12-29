# Deploy YUTORI — one folder

Use your existing PLIS/YUTORI workbook design. Keep a private backup and use a copy of that workbook for the first trial; do not create a new schema or extra Gemini workbook.

## 1. Install all files

Open the existing YUTORI project at script.google.com. For a first installation only, create a standalone project. Copy **all files** in [apps-script/](../apps-script/), using the same names. All .gs files are Script files; Index.html is an HTML file named Index. Show appsscript.json in Project Settings and replace its contents with the supplied manifest.

Do not copy src/, scripts/, docs/ or tests/. No npm, CLI or build is needed for this manual installation. Generated Index.html and Gateway.gs are already present. If upgrading an older project, remove the obsolete NextIndex HTML file and replace existing script files rather than duplicate functions.

## 2. Project settings

- Time zone: Asia/Kolkata (spreadsheet must match).
- V8 runtime. Default Google Cloud project.
- Script Properties: OWNER_EMAIL = your Google account; WORKBOOK_ID = private trial workbook ID; STAGING_ONLY = TRUE.
- No Gemini key, additional flags, triggers or Advanced Services needed initially. NEXT_UI_ENABLED is no longer used.

## 3. Prepare and validate

Run prepareStagingWorkbook once on the private trial copy. Authorize as the owner. This adds compatibility metadata and default activity definitions, clears the invalid legacy 1 kg target, disables writes and AI, and leaves the other sheets intact. Re-running resets safety flags.

Run validateStagingWorkbook. Stop on errors or unexpected counts. Review activity input types, aggregation, units, targets and enabled features before enabling writes. Legacy Activity_State, Daily_Review and Ops_Dashboard are not rebuilt by the app; formula parity still needs live validation.

## 4. Deploy and try

Deploy > New deployment > Web app. Execute as **User accessing the web app**, access **Only myself**. If unavailable, stop instead of widening access. Open the private /exec URL as owner.

Test read-only launch first. Then, only on the trial workbook, set SYSTEM_ENABLED TRUE and DRY_RUN_MODE FALSE in Control_Center. Keep Gemini disabled. Log an activity, confirm the new Raw_Events row, view history, correct an observation, create/complete/reopen a commitment and reload. If a save response is uncertain, inspect the ledger before retrying a new request.

For updates, replace all changed files from the same commit, then Deploy > Manage deployments > Edit > New version. Roll back to a previous matching Apps Script version if necessary. This does not roll back spreadsheet data; preserve backups. The retired UI is available in Git history at 03c48682090612c766b9d606708673c6837c2bb4.

### Check the opening after an update

For the rotating stories, update **Index.html** and **Service.gs** together from the same revision of `apps-script/`. Keep the existing deployment URL by editing the deployment and selecting a new version. There are no extra properties, textures, API keys or libraries to install for the animation. Avoid running setup again for a visual update.

1. Open the ordinary `/exec` URL. Each 30-second opening rotates to the next story on that browser. The cycle covers light, gravity and our place in the Milky Way. Tap **Skip** or press Escape to go directly to Today.
2. For one browser, choose **Settings → Appearance → Opening on next visit → Off**. Choose **Short** for an 8-second eclipse. A previously saved 60-second choice now plays 30 seconds. For all users of a private deployment, set the optional Script Property `SHOW_OPENING` to `FALSE`. Remove the property or set it to `TRUE` to restore individual choices.
3. To test a story on demand, use **Replay full opening** or `/exec?view=cinema`. The old `?view=light` link also plays 30 seconds. These explicit requests bypass automatic-opening settings for one visit. Motion preferences still apply. Use `/exec?view=today` for a direct link without playback.

## Optional automation

Set Script Property `INBOX_INTERVAL_MINUTES` to 5, 10, 15 (default) or 30. Run `configureInboxSchedule` once as owner in the editor and authorize the clock. Run it again after changing the interval. Set it to 0 and rerun to pause. Installation replaces only the owner's YUTORI inbox clock. No trigger is installed by opening the app.

The clock uses the existing write checks, batch limit and idempotency keys. Only manual rows marked READY are processed. Accepted rows become SUBMITTED and invalid rows become NEEDS_REVIEW. [Gemini drafts](GEMINI_DRAFT_WORKFLOW.md) still need explicit approval. Check Settings → Data & Gemini after a tick. Leave the generated YUTORI_INBOX_TRIGGER and YUTORI_INBOX_STATUS properties alone.

Use [Personal guidance](PERSONAL_GUIDE.md) for Gemini and [Worlds](WORLDS.md) for NASA. Keep these keys out of HTML and the workbook. Review [all three release paths](RELEASE_REVIEW.md) before updating private versions.

## Development and public preview

Run npm run build to regenerate the four artifacts; npm run validate checks types, boundaries, behavior and artifact parity. GitHub CI also runs Chromium browser smoke tests. For GitHub Pages, use main /docs. The single demo is https://asish312.github.io/YUTORI/ and the previous /next/ URL redirects there. The public preview cannot access private Sheets.

Actual owner authentication, live workbook formula behavior and iOS Safari still need private trial verification. STAGING_ONLY is a guard, not proof that the workbook is a copy.

## Dashboard remains blank although RPC logs OK

Update both Gateway.gs and Index.html from the same commit, save, and deploy a new version. The private transport now uses yutoriRpcJson and parses JSON in the browser. If loading fails, the screen shows a safe error code and, where available, the correlation ID; UI_RENDER_FAILED means data arrived but rendering failed. Do not rerun workbook preparation or alter access permissions to address a browser response failure. Private transport tests simulate Google callbacks; real Apps Script acceptance still requires the owner to open the deployed app.
