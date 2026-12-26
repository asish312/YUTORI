# A personal practice for today

YUTORI holds one individual's goals. Give each adult a private workbook copy and an owner-only project. Keep child activity in [Growing Together](https://github.com/asish312/GrowingTogether/blob/main/docs/FAMILY_JOURNAL.md).

1. Use the existing private staging setup with `OWNER_EMAIL`, `WORKBOOK_ID` and `STAGING_ONLY=TRUE`. Keep real records out of public or link-accessible files. Install all matching Apps Script files.
2. Run `setupPersonalGuide_` in the editor. It creates a missing **Personal_Guide** tab or validates existing headers. It preserves previous records.
3. Pick one principle row. Enter a goal, a small next step and optionally an enabled activity ID from **Activity_Config**. Set **active** to TRUE. The first active goal wins. An explicit next step takes precedence and costs no Gemini request. The practice column provides local wording when no next step is set.
4. Open Today and tap the lotus or Why this. For a reading goal you might choose **practice**, enter “Try one idea from my book” and link `READING` if configured. The guide shows how many distinct days have a log in the past week. Once you record today's activity, it invites reflection. Missing data carries no penalty. Past dates never request advice.

## Optional AI

Local guidance works without a key. To add one Gemini suggestion on the first eligible Today read each day, set `DAILY_GUIDANCE_CONSENT=TRUE` and `GEMINI_API_KEY` in Script Properties. Configure `GEMINI_ENABLED`, `GEMINI_MODEL` and a positive `GEMINI_MAX_DAILY_CALLS` in Control_Center. The normal staging write gates must be open. This consumes the shared Gemini quota. AI capture remains a separate choice.

The daily request uses one standard principle, a time window, recent activity counts, change from the prior week, due totals, digital review counts and a same-day family memory flag. The latter can be true only with the optional [private bridge](WORLDS.md). Goals, activity names, next steps, child notes, raw records, exact dates and identities stay out of this request. Local code combines the response with your plan. A changed signal, failed request or exhausted quota falls back to local guidance. Remove consent to stop further calls and remove `YUTORI_DAILY_PRACTICE` to clear the latest cached advice. Advice cannot edit an activity or goal.

## What can be tuned

Use Activity_Config columns `schedule_start_minute`, `schedule_end_minute`, `grace_period_minutes` and `applicable_days` (Monday 1 through Sunday 7). Times use the workbook clock. A window ending within an hour can take priority over other work. An overdue or P1 commitment takes precedence over a routine without urgency. Previous recorded days help rank the remaining options. An empty log never means a confirmed miss. When the grace period expires the user can still log manually.

In Control_Center, `DAILY_GUIDANCE_PROMPT` tunes the daily suggestion, `PERSPECTIVE_PROMPT` tunes the optional second view and `AI_CAPTURE_PROMPT` tunes draft interpretation. Treat prompts as instructions sent to the provider. Keep them free of private details. The application retains validation, quota and approval controls.

The star on each main page shows local help immediately. In the private app, **Another perspective** uses the same guidance consent and daily budget. It sends the page question, time band, counts of approved activities and recorded days, and a due total. An unchanged answer can be reused for one hour. This is separate from optional free-text capture. Capture sends the text you choose to submit and the allowed activity definitions. A draft is never an accepted record.
