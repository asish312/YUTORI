# Gemini — one workbook, existing Manual_Entry tab

 Use your original YUTORI/PLIS workbook, preserve all sheets, and deploy manual logging first. When ready, enable GEMINI_ENABLED and AI_CAPTURE_ENABLED in Control_Center and set ai_access=TRUE for selected Activity_Config rows. In-app Gemini additionally requires its private API key. No second workbook, new tab or extra script property is required.

For external Gemini chat or eligible scheduled tasks, ask Gemini to append only to the existing Manual_Entry tab:
- entry_id: stable unique ID (8–100 safe characters)
- activity_id: an AI-enabled configured ID
- local_date: actual YYYY-MM-DD date
- value_number OR value_text (according to input type), unit: exact configured target_unit
- notes: explicit owner report/source evidence (max 500 characters)
- source: GEMINI_DRAFT
- submission_status: DRAFT
- leave all validation/receipt fields blank.

Use App Settings → Gemini draft inbox to review and approve. YUTORI validates the reviewed revision, writes the canonical event once and updates the Manual_Entry row to SUBMITTED. Gemini rows are excluded from generic READY intake. Never edit Raw_Events, configurations, formulas or existing submitted entries with Gemini. Same-account Gemini access is not a security sandbox: review permissions, opt in only appropriate information and retain a backup.

Suggested prompt: "Use only Manual_Entry in my designated YUTORI workbook. Draft explicit confirmed observations using the fields above. Never invent missing observations, change existing records, or write other tabs. If no observation is confirmed, do nothing. Keep status DRAFT for my review." No scheduler installed; enable later after manual trial and verify Google account capabilities.
