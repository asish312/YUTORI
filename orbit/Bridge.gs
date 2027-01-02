/**
 * Orbit Widget Bridge — Read-Only Google Apps Script Connector (v1.0)
 *
 * Connects your three separate Google Sheets safely WITHOUT modifying any
 * repository, sheet, or existing web-app release gate:
 *   - FINORA-Living-World  (Monthly Summary + Transaction Log + Config)
 *   - GrowingTogether      (APP CONFIG + IMMUNISATION_SCHEDULE + DOB + MASTER TIMELINE + MEMORIES)
 *   - YUTORI               (Control_Center + Activity_Config + Raw_Events + Health_Daily_Metrics + Commitments)
 *
 * Security model:
 *   - Credentials arrive in the HTTP POST JSON body (`token`), never in URL query strings.
 *   - Constant-time token comparison against Script Property `ORBIT_TOKEN`.
 *   - Read-only Sheets scope by default (`appsscript.json`).
 *   - Honors `PFIS_HIDE_INCOME` and `HIDE_PERSONAL_DATA` privacy flags server-side.
 *   - Caches compact snapshots to avoid repeating workbook reads.
 *   - Optional daily Gemini micro-brief runs ONLY in `warmCache()` (never on widget render),
 *     respecting all privacy flags.
 */

const ORBIT_CACHE_KEY = 'ORBIT_SNAPSHOT_V6';
const ORBIT_DEFAULTS = Object.freeze({
  TZ: 'Asia/Kolkata',
  CACHE_TTL_SEC: 2700,           // 45 minutes (prevents misses between 15–30 min warmCache runs)
  QUIET_HOURS_ENABLED: false,    // Set TRUE to skip overnight warmCache() runs
  QUIET_START_HR: 23,
  QUIET_END_HR: 6,
  GEMINI_ENABLED: false,         // Opt-in; also requires GEMINI_API_KEY
  GEMINI_MODEL: 'gemini-2.5-flash',
  FINORA_MONTHLY_CAP: 0,         // 0 = derive cap from sheet (alias: LIMIT)
  FINORA_UNPAID_COMMITMENTS: 0,  // Remaining fixed bills/EMIs this month
  FINORA_HIDE_INCOME: false,     // Never weakens sheet PFIS_HIDE_INCOME=TRUE
  CHILD_NAME: 'Little one',      // Auto-masked when privacy flags are active
  FAMILY_HIDE_PERSONAL: false,   // Never weakens sheet HIDE_PERSONAL_DATA=TRUE
  CARE_TAB: 'Immunisation Schedule',
  YUTORI_GOAL: 0                 // 0 = auto-count enabled Activity_Config rows (alias: GOAL)
});
// Note: FINORA_EXCLUDE_TXN_IDS is intentionally omitted from ORBIT_DEFAULTS because
// Apps Script Project Settings does not allow saving empty values. Leave unset when unused
// (or set to NONE / - if entering a placeholder).
const ORBIT_CACHE_TTL_SEC = ORBIT_DEFAULTS.CACHE_TTL_SEC;
const ORBIT_BRIEF_KEY = 'ORBIT_AI_BRIEF_V2';
const ORBIT_SCHEMA_VERSION = '1.0';

// ============================================================================
// Web App Entry Points
// ============================================================================

/**
 * Intentionally exposes zero private data and performs no secret checks in URL.
 * Use POST with JSON body { action: "snapshot", world: "all", token: "..." }.
 */
function doGet() {
  return jsonOut_({
    ok: true,
    service: 'orbit-bridge',
    version: ORBIT_SCHEMA_VERSION,
    message: 'Use HTTP POST with JSON body { action: "snapshot", token: "..." }.'
  });
}

function doPost(e) {
  const started = Date.now();
  try {
    // Reject ambiguous inputs before any workbook reads. Never log request bodies.
    const raw = e && e.postData && e.postData.contents;
    if (typeof raw !== 'string' || !raw || raw.length > 4096) {
      return jsonOut_({ ok: false, error: 'INVALID_REQUEST' });
    }
    let body;
    try { body = JSON.parse(raw); }
    catch (_) { return jsonOut_({ ok: false, error: 'INVALID_JSON' }); }
    const allowed = ['token', 'action', 'world', 'force', 'private'];
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        Object.keys(body).some(key => !allowed.includes(key)) ||
        typeof body.token !== 'string' || body.token.length > 512 ||
        ['action', 'world'].some(k => k in body && typeof body[k] !== 'string') ||
        ['force', 'private'].some(k => k in body && typeof body[k] !== 'boolean')) {
      return jsonOut_({ ok: false, error: 'INVALID_REQUEST' });
    }
    const action = body.action === undefined ? 'snapshot' : body.action.toLowerCase();
    const requestedWorld = body.world === undefined ? 'all' : body.world.toLowerCase();
    if (!['ping', 'brief', 'snapshot'].includes(action) ||
        !['all', 'finora', 'family', 'yutori'].includes(requestedWorld) ||
        (action !== 'snapshot' && requestedWorld !== 'all') ||
        (action !== 'brief' && body.private === true)) {
      return jsonOut_({ ok: false, error: 'INVALID_REQUEST' });
    }

    // Apps Script services are synchronous. Read settings once per request.
    const settings = PropertiesService.getScriptProperties().getProperties();
    const props = { getProperty: key => settings[key] ?? null };
    const expectedToken = String(props.getProperty('ORBIT_TOKEN') || '').trim();
    if (!expectedToken || expectedToken.length < 24) {
      return jsonOut_({ ok: false, error: 'BRIDGE_NOT_CONFIGURED' });
    }

    const providedToken = String(body.token || '').trim();
    if (!safeEquals_(providedToken, expectedToken)) {
      return jsonOut_({ ok: false, error: 'UNAUTHORIZED' });
    }

    if (action === 'ping') {
      return jsonOut_({
        ok: true,
        version: ORBIT_SCHEMA_VERSION,
        ms: Date.now() - started,
        ts: new Date().toISOString()
      });
    }

    const forceFresh = body.force === true;
    const snapshot = getOrbitSnapshot_(props, forceFresh);

    if (action === 'brief') {
      const mask = body.private === true;
      return jsonOut_({
        ok: true,
        version: snapshot.version,
        generatedAt: snapshot.generatedAt,
        cached: snapshot.cached,
        brief: mask ? undefined : snapshot.brief,
        text: formatOrbitBriefText_(snapshot, mask),
        ms: Date.now() - started
      });
    }

    if (['finora', 'family', 'yutori'].includes(requestedWorld)) {
      return jsonOut_({
        ok: true,
        version: snapshot.version,
        generatedAt: snapshot.generatedAt,
        cached: snapshot.cached,
        tz: snapshot.tz,
        [requestedWorld]: snapshot[requestedWorld],
        ms: Date.now() - started
      });
    }

    return jsonOut_(Object.assign({ ok: true, ms: Date.now() - started }, snapshot));
  } catch (err) {
    console.error('ORBIT_POST_ERROR ' + safeCode_(err));
    return jsonOut_({ ok: false, error: 'INTERNAL_ERROR' });
  }
}

// ============================================================================
// Editor & Trigger Helpers (Run from Apps Script Editor / Triggers UI)
// ============================================================================

/** Generates and saves a fresh 256-bit hex secret in ORBIT_TOKEN. */
function rotateKey() {
  const bytes = [];
  for (let i = 0; i < 4; i++) {
    const chunk = Utilities.getUuid().replace(/-/g, '');
    bytes.push(chunk);
  }
  const token = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    bytes.join('') + ':' + Date.now()
  )
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); })
    .join('');
  PropertiesService.getScriptProperties().setProperty('ORBIT_TOKEN', token);
  // Retrieve the new value in Script Properties. Logs can outlive token rotation.
  console.log('ORBIT_TOKEN updated. Copy it from Script Properties into Scriptable.');
}

/**
 * Optional one-click editor helper: seeds missing non-secret default flags into
 * Script Properties so every flag is visible in Project Settings.
 * Never overwrites existing values and never touches Sheet IDs, tokens, or API keys.
 */
function initDefaultProperties() {
  const store = PropertiesService.getScriptProperties();
  const existing = store.getProperties();
  const seeded = [];
  const kept = [];
  const skippedEmpty = [];
  Object.keys(ORBIT_DEFAULTS).forEach(function (key) {
    const raw = existing[key];
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      const value = typeof ORBIT_DEFAULTS[key] === 'boolean'
        ? (ORBIT_DEFAULTS[key] ? 'TRUE' : 'FALSE')
        : String(ORBIT_DEFAULTS[key]).trim();
      // Apps Script Project Settings does not allow saving empty strings.
      if (!value) {
        skippedEmpty.push(key);
        return;
      }
      store.setProperty(key, value);
      seeded.push(key);
    } else {
      kept.push(key);
    }
  });
  console.log(JSON.stringify({ seededCount: seeded.length, seeded: seeded, keptCount: kept.length, skippedEmpty: skippedEmpty }));
  return { seeded: seeded, kept: kept, skippedEmpty: skippedEmpty };
}

/**
 * Validates spreadsheet connections & headers without printing secrets, IDs, or private data.
 */
function verify() {
  const props = PropertiesService.getScriptProperties();
  const tz = getTz_(props);
  const usingDefaults = Object.keys(ORBIT_DEFAULTS).filter(function (key) {
    if (hasPropValue_(props, key)) return false;
    if (key === 'FINORA_MONTHLY_CAP' && hasPropValue_(props, 'LIMIT')) return false;
    if (key === 'YUTORI_GOAL' && hasPropValue_(props, 'GOAL')) return false;
    return true;
  });
  const report = {
    tz: tz,
    tokenConfigured: String(props.getProperty('ORBIT_TOKEN') || '').trim().length >= 24,
    aiEnabled: getBoolProp_(props, 'GEMINI_ENABLED', ORBIT_DEFAULTS.GEMINI_ENABLED),
    quietHoursEnabled: getBoolProp_(props, 'QUIET_HOURS_ENABLED', ORBIT_DEFAULTS.QUIET_HOURS_ENABLED),
    usingDefaults: usingDefaults,
    finora: verifyFinora_(props, tz),
    family: verifyFamily_(props, tz),
    yutori: verifyYutori_(props, tz)
  };
  console.log(JSON.stringify({ finora: { ok: report.finora.ok }, family: { ok: report.family.ok }, yutori: { ok: report.yutori.ok }, usingDefaultsCount: usingDefaults.length }));
  return report;
}

function isQuietHours_(props, now, tz) {
  if (!getBoolProp_(props, 'QUIET_HOURS_ENABLED', ORBIT_DEFAULTS.QUIET_HOURS_ENABLED)) return false;
  const start = getIntProp_(props, 'QUIET_START_HR', ORBIT_DEFAULTS.QUIET_START_HR, 0, 23);
  const end = getIntProp_(props, 'QUIET_END_HR', ORBIT_DEFAULTS.QUIET_END_HR, 0, 23);
  if (start === end) return false;
  const hr = Number(formatDate_(now || new Date(), tz || getTz_(props), 'H'));
  return start > end ? (hr >= start || hr < end) : (hr >= start && hr < end);
}

/**
 * Schedule this on a 15-minute time-driven trigger so iPhone WidgetKit
 * can reuse a recent snapshot without opening each spreadsheet.
 * Also refreshes the optional daily AI micro-brief (max 2x/day).
 * Set QUIET_HOURS_ENABLED=TRUE (default 23:00–06:00) to skip overnight runs.
 */
function warmCache() {
  const props = PropertiesService.getScriptProperties();
  const tz = getTz_(props);
  const now = new Date();
  if (isQuietHours_(props, now, tz)) {
    console.log('Orbit cache skipped: {"skipped":true,"reason":"QUIET_HOURS"}');
    return { skipped: true, reason: 'QUIET_HOURS' };
  }
  const snapshot = buildOrbitSnapshot_(props, true);
  if (getBoolProp_(props, 'GEMINI_ENABLED', ORBIT_DEFAULTS.GEMINI_ENABLED)) maybeRefreshAiBrief_(props, snapshot);
  putCachedSnapshot_(snapshot, props);
  console.log('Orbit cache warmed: ' + JSON.stringify({
    finoraOk: snapshot.finora.ok,
    familyOk: snapshot.family.ok,
    yutoriOk: snapshot.yutori.ok,
    briefSource: snapshot.brief.source
  }));
  return { skipped: false, briefSource: snapshot.brief.source };
}

function formatOrbitBriefText_(snapshot, forcePrivate) {
  const f = snapshot.finora || {};
  const g = snapshot.family || {};
  const y = snapshot.yutori || {};
  const b = snapshot.brief || {};
  const actions = Array.isArray(b.actions) && b.actions.length ? b.actions : buildActionQueue_(f, g, y);

  const fDays = Math.max(1, Number(f.daysLeft) || 1);
  const fSafe = Number(f.safeToSpend);
  const fOverCap = !Number.isFinite(fSafe) || fSafe <= 0 || !(Number(f.dailyAllowance) > 0);
  const fCushion = fOverCap ? 0 : Math.round(fSafe * 0.20);
  const fMindfulDaily = fOverCap ? 0 : Math.max(0, Math.round((fSafe - fCushion) / fDays));

  if (!actions.length) {
    const safePart = (!forcePrivate && f.ok && !f.hidden && f.dailyAllowance !== null)
      ? (fOverCap ? 'FINORA Pause optional spend' : ('₹' + fMindfulDaily.toLocaleString('en-IN') + '/d mindful'))
      : (f.ok ? ('FINORA ' + (f.moodLabel || 'on pace')) : '');
    const yPart = y.ok ? (y.completedToday + '/' + y.dailyGoal + ' habits') : '';
    const gPart = g.ok && typeof g.daysUntil === 'number' ? ('Visit in ' + g.daysUntil + 'd') : '';
    return 'All clear — ' + [safePart, yPart, gPart].filter(Boolean).join(' · ');
  }

  const lines = ['Next up (' + actions.length + ' action' + (actions.length === 1 ? '' : 's') + '):'];
  if (y.ok) {
    const rem = !forcePrivate && Array.isArray(y.remainingActivities) && y.remainingActivities.length ? (' (' + y.remainingActivities.slice(0, 2).join(', ') + ')') : '';
    if (y.completedToday < y.dailyGoal || y.dueTodayTasks > 0) {
      lines.push('• YUTORI: ' + (y.dailyGoal - y.completedToday > 0 ? (y.dailyGoal - y.completedToday) + ' left' + rem : 'Goal hit') + (y.dueTodayTasks > 0 ? (' · ' + y.dueTodayTasks + ' task due') : '') + ' · ' + y.completedToday + '/' + y.dailyGoal);
    }
  }
  if (f.ok) {
    if (forcePrivate || f.hidden || f.safeToSpend === null) {
      lines.push('• FINORA: ' + (f.moodLabel || f.paceState) + (f.pendingReviewCount ? (' · Review ' + f.pendingReviewCount + ' txns') : ''));
    } else {
      const overStr = (typeof f.projectedDelta === 'number' && f.projectedDelta < 0)
        ? (' · ₹' + Math.abs(Math.round(f.projectedDelta)).toLocaleString('en-IN') + ' proj. over')
        : '';
      const paceNote = fOverCap
        ? 'Pause optional spend'
        : ('₹' + fMindfulDaily.toLocaleString('en-IN') + '/d mindful · keeps ₹' + fCushion.toLocaleString('en-IN'));
      lines.push('• FINORA: ' + (f.pendingReviewCount ? ('Review ' + f.pendingReviewCount + ' txns · ') : '') + f.moodLabel + ' (' + paceNote + overStr + ')');
    }
  }
  if (g.ok && (g.overdueCount > 0 || (typeof g.daysUntil === 'number' && g.daysUntil <= 7))) {
    const dueLabel = g.overdueCount > 0 ? 'overdue' : ('in ' + g.daysUntil + 'd');
    lines.push('• GROWING: ' + (forcePrivate || g.hidden ? ('Care visit ' + dueLabel) : (g.nextTitle + ' (' + (g.nextDayShort || g.nextDateShort) + ', ' + dueLabel + ') — ' + (g.prepAction || 'confirm prep'))));
  }
  return lines.join('\n');
}

// ============================================================================
// Snapshot Caching & Orchestration
// ============================================================================

function getOrbitSnapshot_(props, forceFresh) {
  if (!forceFresh) {
    const cached = getCachedSnapshot_(props);
    if (cached) {
      cached.cached = true;
      return cached;
    }
  }
  const fresh = buildOrbitSnapshot_(props, false);
  putCachedSnapshot_(fresh, props);
  return fresh;
}

function buildOrbitSnapshot_(props, allowBriefRead) {
  const tz = getTz_(props);
  const now = new Date();
  const finora = safeWorld_(function () { return readFinora_(props, tz, now); }, 'finora');
  const family = safeWorld_(function () { return readFamily_(props, tz, now); }, 'family');
  const yutori = safeWorld_(function () { return readYutori_(props, tz, now); }, 'yutori');

  const deterministicBrief = buildDeterministicBrief_(finora, family, yutori, tz, now);
  let brief = deterministicBrief;
  if (allowBriefRead !== false && getBoolProp_(props, 'GEMINI_ENABLED', ORBIT_DEFAULTS.GEMINI_ENABLED)) {
    const stored = readStoredAiBrief_(props, tz, now);
    if (stored && !finora.hidden && !family.hidden) brief = Object.assign({}, deterministicBrief, stored);
  }

  return {
    version: ORBIT_SCHEMA_VERSION,
    generatedAt: now.toISOString(),
    cached: false,
    tz: tz,
    finora: finora,
    family: family,
    yutori: yutori,
    brief: brief
  };
}

// Scope the server cache to the connected workbooks and privacy configuration.
// Only this internal envelope contains identifiers. Return the snapshot alone.
function cacheScope_(props) {
  return ['FINORA_SHEET_ID', 'FINORA', 'FAMILY_SHEET_ID', 'FAMILY', 'YUTORI_SHEET_ID',
    'YUTORI', 'FINORA_HIDE_INCOME', 'FAMILY_HIDE_PERSONAL', 'GEMINI_ENABLED', 'TZ']
    .map(key => props.getProperty(key) || '').join('|');
}

function getCachedSnapshot_(props) {
  try {
    const raw = CacheService.getScriptCache().get(ORBIT_CACHE_KEY);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (entry.scope !== cacheScope_(props) || !entry.snapshot) return null;
    const tz = getTz_(props);
    const generated = new Date(entry.snapshot.generatedAt);
    if (!Number.isFinite(generated.getTime()) ||
        formatDate_(generated, tz, 'yyyy-MM-dd') !== formatDate_(new Date(), tz, 'yyyy-MM-dd')) return null;
    return entry.snapshot;
  } catch (e) {
    return null;
  }
}

function putCachedSnapshot_(snapshot, props) {
  try {
    const ttl = getIntProp_(props, 'CACHE_TTL_SEC', ORBIT_DEFAULTS.CACHE_TTL_SEC, 60, 21600);
    const text = JSON.stringify({ scope: cacheScope_(props), snapshot });
    if (text.length < 95000) {
      CacheService.getScriptCache().put(ORBIT_CACHE_KEY, text, ttl);
    }
  } catch (e) {
    // Cache failure must never break snapshot responses.
  }
}

function safeWorld_(fn, name) {
  try {
    return fn();
  } catch (err) {
    console.warn('ORBIT_WORLD_ERR ' + name + ': ' + safeCode_(err));
    return { ok: false, error: safeCode_(err) };
  }
}

// ============================================================================
// 1. FINORA-Living-World Reader (Real Schema & Burn-Down Semantics)
// ============================================================================

function readFinora_(props, tz, now) {
  const sheetId = String(props.getProperty('FINORA_SHEET_ID') || props.getProperty('FINORA') || '').trim();
  if (!sheetId) return { ok: false, error: 'NOT_CONFIGURED' };

  const ss = SpreadsheetApp.openById(sheetId);
  const todayIso = formatDate_(now, tz, 'yyyy-MM-dd');
  const period = todayIso.slice(0, 7);
  const parts = period.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const daysInMonth = new Date(year, month, 0).getDate() || 30;
  const dayOfMonth = Math.max(1, Math.min(daysInMonth, Number(todayIso.slice(8, 10))));
  const daysLeft = Math.max(1, daysInMonth - dayOfMonth + 1);
  const monthLabel = formatDate_(now, tz, 'MMMM');

  // Either privacy setting can restrict output. A property cannot weaken a sheet restriction.
  const config = ss.getSheetByName('Config');
  const rows = config && config.getLastRow() >= 2 ? config.getDataRange().getValues() : [];
  const cfgHide = rows.some(row => String(row[0] || '').trim().toUpperCase() === 'PFIS_HIDE_INCOME' && isTrue_(row[1]));
  const hideIncome = cfgHide || getBoolProp_(props, 'FINORA_HIDE_INCOME', ORBIT_DEFAULTS.FINORA_HIDE_INCOME);

  // Use the same Config read for reminders. Never include a payee or amount in a reminder.
  const nextPayment = hideIncome ? '' : nextFinoraPayment_(rows, todayIso, tz) ||
    paymentDateIso_(getStrProp_(props, 'FINORA_NEXT_PAYMENT_DATE', ''), tz);
  const paymentInDays = nextPayment && nextPayment >= todayIso ? diffDays_(todayIso, nextPayment) : null;
  const monthlyCapOverride = hasPropValue_(props, 'FINORA_MONTHLY_CAP')
    ? getNumProp_(props, 'FINORA_MONTHLY_CAP', ORBIT_DEFAULTS.FINORA_MONTHLY_CAP, 0)
    : getNumProp_(props, 'LIMIT', ORBIT_DEFAULTS.FINORA_MONTHLY_CAP, 0);
  const unpaidCommitments = getNumProp_(props, 'FINORA_UNPAID_COMMITMENTS', ORBIT_DEFAULTS.FINORA_UNPAID_COMMITMENTS, 0);
  const excludeIdsRaw = getStrProp_(props, 'FINORA_EXCLUDE_TXN_IDS', '');
  const excludeIdSet = {};
  if (excludeIdsRaw && !/^(none|off|-)$/i.test(excludeIdsRaw)) {
    excludeIdsRaw.split(/[,;\s]+/).forEach(function (id) {
      const k = String(id || '').trim().toUpperCase();
      if (k) excludeIdSet[k] = true;
    });
  }

  // Read Monthly Summary for canonical totals & category breakdown
  const msInfo = readFinoraMonthlySummary_(ss, period, tz);
  // Read Transaction Log for honest MTD burn-down curve + pass-through isolation + income/SIP/EMI
  const txInfo = readFinoraTransactions_(ss, period, daysInMonth, dayOfMonth, tz, excludeIdSet);

  const monthIncome = txInfo.hasAnyRows ? txInfo.mtdIncome : (msInfo ? (msInfo.budgetIncome || msInfo.income || 0) : 0);
  const monthInvestments = txInfo.mtdInvestments || 0;
  const monthDebtService = txInfo.mtdDebtService || 0;

  // Determine effective PERSONAL spending pool:
  // Priority 1: Explicit FINORA_MONTHLY_CAP override
  // Priority 2: Disposable pool = Budget Income − Investments/SIPs − Debt Service/EMIs (only if not hidden)
  let budgetCap = 0;
  let capSource = 'none';
  if (monthlyCapOverride > 0) {
    budgetCap = monthlyCapOverride;
    capSource = 'cap';
  } else if (!hideIncome && monthIncome > 0) {
    budgetCap = Math.max(0, round2_(monthIncome - monthInvestments - monthDebtService));
    capSource = 'disposable_income';
  }

  // Prefer live Transaction Log MTD personal spend (net of refunds & pass-throughs)
  let spent = 0;
  if (txInfo.hasRows) {
    spent = txInfo.mtdConsumption;
  } else if (msInfo) {
    spent = msInfo.budgetExpenses !== null ? msInfo.budgetExpenses : msInfo.expenses;
  }
  spent = round2_(Math.max(0, spent));

  // Track open pass-through / reimbursable gap separately (e.g. paid on behalf of family minus repayments & refunds)
  const passThroughOpen = round2_(Math.max(0, txInfo.passThroughOut - txInfo.passThroughIn));
  const effectiveOut = round2_(spent + unpaidCommitments);
  const safeToSpend = budgetCap > 0 ? round2_(budgetCap - effectiveOut) : 0;
  const usedPct = budgetCap > 0 ? Math.max(0, Math.round((effectiveOut / budgetCap) * 100)) : 0;
  const expectedPct = Math.round((dayOfMonth / daysInMonth) * 100);
  const dailyAllowance = budgetCap > 0 ? Math.round(Math.max(0, safeToSpend) / daysLeft) : 0;

  // Pace state: deterministic & NEVER lies to peripheral vision!
  const remainingPct = budgetCap > 0 ? Math.max(0, 100 - usedPct) : 0;
  const expectedRemainingPct = Math.max(0, 100 - expectedPct);
  const burnDeltaPct = budgetCap > 0 ? (expectedPct - usedPct) : 0;
  const avgDailySpend = dayOfMonth > 0 ? Math.round(spent / dayOfMonth) : 0;
  const projectedMonthEnd = dayOfMonth > 0 ? Math.round((spent / dayOfMonth) * daysInMonth + unpaidCommitments) : Math.round(effectiveOut);
  const projectedDelta = budgetCap > 0 ? Math.round(budgetCap - projectedMonthEnd) : 0;
  const runwayDays = (!hideIncome && avgDailySpend > 0 && safeToSpend > 0)
    ? Math.min(99, Math.floor(safeToSpend / avgDailySpend))
    : null;

  let paceState = 'calm';
  let moodLabel = 'On pace';
  if (budgetCap > 0 && (effectiveOut > budgetCap || projectedDelta < -budgetCap * 0.08)) {
    paceState = 'over';
    moodLabel = 'Over pace';
  } else if (budgetCap > 0 && (projectedDelta < 0 || usedPct > expectedPct + 3)) {
    paceState = 'watch';
    moodLabel = 'Tight';
  } else if (txInfo.pendingReviewCount >= 3) {
    paceState = 'review';
    moodLabel = 'Review';
  } else if (budgetCap > 0 && burnDeltaPct >= 8) {
    moodLabel = 'Ahead';
  }

  // Downward spending burn-down curve (personal living spend only!)
  const burnSeries = [];
  const idealSeries = [];
  if (!hideIncome && budgetCap > 0) {
    let cum = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const ideal = Math.max(0, budgetCap * (1 - d / daysInMonth));
      idealSeries.push(Math.round(ideal));
      if (d <= dayOfMonth) {
        if (txInfo.hasRows) {
          cum += txInfo.dailySpend[d] || 0;
        } else {
          cum = (spent * d) / dayOfMonth;
        }
        burnSeries.push(Math.round(budgetCap - cum));
      } else {
        burnSeries.push(null);
      }
    }
  }

  const topCategory = txInfo.topCategory || (msInfo ? msInfo.topCategory : null);
  const prevTopAmt = (topCategory && msInfo && msInfo.prevCats && msInfo.prevCats[topCategory.name]) || 0;
  const topCategoryDeltaPct = (!hideIncome && topCategory && prevTopAmt > 0)
    ? Math.round(((topCategory.amount - prevTopAmt) / prevTopAmt) * 100)
    : null;
  const overCapBy = (!hideIncome && budgetCap > 0 && safeToSpend < 0)
    ? Math.abs(Math.round(safeToSpend))
    : 0;

  return {
    ok: true,
    hidden: hideIncome,
    period: period,
    monthLabel: monthLabel,
    daysInMonth: daysInMonth,
    dayOfMonth: dayOfMonth,
    daysLeft: daysLeft,
    capSource: capSource,
    budgetCap: hideIncome ? null : round2_(budgetCap),
    income: hideIncome ? null : round2_(monthIncome),
    investments: hideIncome ? null : round2_(monthInvestments),
    debtService: hideIncome ? null : round2_(monthDebtService),
    spent: hideIncome ? null : spent,
    passThroughOpen: hideIncome ? null : passThroughOpen,
    passThroughCount: txInfo.passThroughCount || 0,
    unpaidCommitted: hideIncome ? null : unpaidCommitments,
    paymentInDays: paymentInDays,
    paymentDueToday: paymentInDays === 0,
    safeToSpend: hideIncome ? null : safeToSpend,
    overCapBy: hideIncome ? null : overCapBy,
    dailyNet: hideIncome || !txInfo.hasRows ? null : Array.from({length: daysInMonth}, (_, i) =>
      i < dayOfMonth ? round2_(txInfo.dailySpend[i+1] || 0) : null),
    usedPct: hideIncome ? null : usedPct,
    remainingPct: hideIncome ? null : remainingPct,
    expectedPct: expectedPct,
    expectedRemainingPct: expectedRemainingPct,
    burnDeltaPct: hideIncome ? null : burnDeltaPct,
    avgDailySpend: hideIncome ? null : avgDailySpend,
    projectedMonthEnd: hideIncome ? null : projectedMonthEnd,
    projectedDelta: hideIncome ? null : projectedDelta,
    runwayDays: runwayDays,
    dailyAllowance: hideIncome ? null : dailyAllowance,
    paceState: paceState,
    moodLabel: moodLabel,
    pendingReviewCount: txInfo.pendingReviewCount,
    unreviewedIncludedInSpent: false,
    topCategory: hideIncome ? null : topCategory,
    topCategoryDeltaPct: topCategoryDeltaPct,
    recentTxns: hideIncome ? [] : (txInfo.recentTxns || []),
    burnSeries: burnSeries,
    idealSeries: idealSeries,
    txCount: txInfo.mtdCount,
    hasLiveCurve: txInfo.hasRows
  };
}

// Reject impossible dates and ambiguous text before deriving a recurring schedule.
function paymentDateIso_(value, tz) {
  if (typeof value === 'string' && !/^(?:\d{4}-\d{2}-\d{2}|\d{1,2}[\/-]\d{1,2}[\/-]\d{4})$/.test(value.trim())) return '';
  if (typeof value === 'number' && !(value > 20000 && value < 90000)) return '';
  if (!(value instanceof Date) && typeof value !== 'string' && typeof value !== 'number') return '';
  const iso = toIsoDate_(value, tz);
  const ms = Date.parse(iso + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === iso ? iso : '';
}

// Keep the original day, so a Jan 31 schedule returns to the 31st after February.
function nextScheduledDate_(anchor, cadence, from) {
  if (anchor >= from) return anchor;
  const intervals = { monthly: 1, quarterly: 3, annual: 12, annually: 12, yearly: 12 };
  if (!Object.prototype.hasOwnProperty.call(intervals, cadence)) return '';
  const interval = intervals[cadence];
  const [year, month, day] = anchor.split('-').map(Number);
  const gap = (Number(from.slice(0, 4)) - year) * 12 + Number(from.slice(5, 7)) - month;
  const offset = Math.ceil(gap / interval) * interval;
  function occurrence(n) {
    const lastDay = new Date(Date.UTC(year, month + n, 0)).getUTCDate();
    return new Date(Date.UTC(year, month - 1 + n, Math.min(day, lastDay))).toISOString().slice(0, 10);
  }
  const next = occurrence(offset);
  return next >= from ? next : occurrence(offset + interval);
}

function nextFinoraPayment_(rows, today, tz) {
  if (rows.length < 2) return '';
  // FINORA Config has three side-by-side tables. Only R:AC contains commitments.
  const headers = rows[0].slice(17, 29);
  const idx = buildHeaderIndex_(headers);
  const col = aliases => findCol_(idx, aliases, -1, headers.length);
  const name = col(['merchant / obligation', 'merchant / commitment', 'commitment', 'obligation', 'recurring commitment', 'recurring item', 'merchant', 'name', 'description']);
  const cadence = col(['cadence', 'frequency']);
  const date = col(['next payment date', 'next date']);
  const status = col(['verification status', 'status']);
  const start = col(['start date']);
  const end = col(['end date']);
  if ([name, cadence, date, status].includes(-1)) return '';
  let earliest = '';
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i].slice(17, 29);
    const label = String(row[name] || '').trim();
    const frequency = String(row[cadence] || '').trim().toLowerCase();
    if (!label || !frequency || /\b(subtotal|total|summary|pipeline|runway|capacity|pending alert)\b/i.test(label)) continue;
    if (String(row[status] || '').trim().toUpperCase() !== 'CONFIRMED') continue;
    const anchor = paymentDateIso_(row[date], tz);
    if (!anchor) continue;
    const first = paymentDateIso_(row[start], tz);
    const last = paymentDateIso_(row[end], tz);
    if ((row[start] && !first) || (row[end] && !last)) continue;
    const due = nextScheduledDate_(anchor, frequency, first > today ? first : today);
    if (due && (!last || due <= last) && (!earliest || due < earliest)) earliest = due;
  }
  return earliest;
}

function readFinoraMonthlySummary_(ss, period, tz) {
  const sheet = ss.getSheetByName('Monthly Summary');
  if (!sheet || sheet.getLastRow() < 2) return null;
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idx = buildHeaderIndex_(headers);
  const n = headers.length;
  const cMonth = findCol_(idx, ['month', 'period', 'budget month'], 0, n);
  const cInc = findCol_(idx, ['income', 'total income', 'eligible income'], 1, n);
  const cExp = findCol_(idx, ['expenses', 'total expenses', 'net consumption'], 2, n);
  // Real Monthly Summary schema: Col 24 = Budget Month Salary, Col 25 = Budget Month Other Income, Col 26 = Total Budget Income
  const cBudInc = findCol_(idx, ['total budget income', 'budget income', 'budgeted income', 'budget month income', 'income budget'], n > 26 ? 26 : (n > 24 ? 24 : -1), n);
  const cBudExp = findCol_(idx, ['budget expenses', 'budget expense', 'budgeted expenses', 'budget month expenses', 'expense budget'], -1, n);

  const catCols = [
    { name: 'Housing', aliases: ['housing & utilities', 'housing'], fallback: 5 },
    { name: 'Dining', aliases: ['food & dining', 'dining', 'food'], fallback: 6 },
    { name: 'Shopping', aliases: ['shopping'], fallback: 7 },
    { name: 'Bills', aliases: ['bills & subscription', 'bills'], fallback: 8 },
    { name: 'Transport', aliases: ['transportation', 'transport'], fallback: 9 },
    { name: 'Health', aliases: ['healthcare', 'health'], fallback: 10 },
    { name: 'Cash', aliases: ['cash'], fallback: 12 },
    { name: 'Misc', aliases: ['miscellaneous', 'misc'], fallback: 13 }
  ];

  const pParts = period.split('-');
  const pYear = Number(pParts[0]);
  const pMonth = Number(pParts[1]);
  const prevYear = pMonth === 1 ? pYear - 1 : pYear;
  const prevMonth = pMonth === 1 ? 12 : pMonth - 1;
  const prevPeriod = prevYear + '-' + ('0' + prevMonth).slice(-2);
  let curRow = null;
  let prevCats = {};

  for (let r = 1; r < values.length; r++) {
    const p = formatPeriod_(cMonth !== -1 ? values[r][cMonth] : null, tz);
    if (p === prevPeriod) {
      catCols.forEach(function (cc) {
        const col = findCol_(idx, cc.aliases, cc.fallback, n);
        if (col !== -1) {
          const val = parseNum_(values[r][col]);
          if (val > 0) prevCats[cc.name] = round2_(val);
        }
      });
    }
    if (p !== period) continue;
    let topCat = null;
    catCols.forEach(function (cc) {
      const col = findCol_(idx, cc.aliases, cc.fallback, n);
      if (col !== -1) {
        const val = parseNum_(values[r][col]);
        if (val > 0 && (!topCat || val > topCat.amount)) {
          topCat = { name: cc.name, amount: round2_(val) };
        }
      }
    });
    curRow = {
      income: cInc !== -1 ? parseNum_(values[r][cInc]) : 0,
      expenses: cExp !== -1 ? parseNum_(values[r][cExp]) : 0,
      budgetIncome: cBudInc !== -1 ? parseNum_(values[r][cBudInc]) : 0,
      budgetExpenses: cBudExp !== -1 && values[r][cBudExp] !== '' ? parseNum_(values[r][cBudExp]) : null,
      topCategory: topCat
    };
  }
  if (!curRow) return null;
  curRow.prevCats = prevCats;
  return curRow;
}

// Local ledger dates are wall times. Convert only absolute instants to the sheet zone.
// Use the complete clock for ordering, even when the displayed time omits seconds.
function transactionStamp_(value, tz) {
  const isDate = Object.prototype.toString.call(value) === '[object Date]';
  let raw = isDate ? '' : String(value || '').trim();
  if (isDate || (/^\d{4}-\d\d-\d\d[T ]/.test(raw) && /(?:Z|[+-]\d\d:?\d\d)$/i.test(raw))) {
    const instant = isDate ? value : new Date(raw);
    if (!Number.isFinite(instant.getTime())) return { day: '', clock: '' };
    raw = formatDate_(instant, tz, 'yyyy-MM-dd HH:mm:ss');
  } else if (typeof value === 'number' && value > 20000 && value < 90000) {
    raw = new Date(Date.UTC(1899,11,30) + Math.round(value * 86400000)).toISOString().slice(0,19);
  }
  const day = toIsoDate_(raw,tz);
  const match = /[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i.exec(raw);
  if (!match) return { day, clock: '' };
  let hour = Number(match[1]);
  if (match[4]) hour = hour % 12 + (match[4].toUpperCase() === 'PM' ? 12 : 0);
  if (hour > 23 || +match[2] > 59 || +match[3] > 59) return { day, clock: '' };
  return { day, clock: ('0'+hour).slice(-2) + ':' + match[2] + ':' + (match[3] || '00') };
}

function readFinoraTransactions_(ss, period, daysInMonth, dayOfMonth, tz, excludeIdSet) {
  const sheet = ss.getSheetByName('Transaction Log');
  const empty = {
    hasRows: false,
    hasAnyRows: false,
    mtdConsumption: 0,
    mtdIncome: 0,
    mtdInvestments: 0,
    mtdDebtService: 0,
    passThroughOut: 0,
    passThroughIn: 0,
    passThroughCount: 0,
    dailySpend: {},
    pendingReviewCount: 0,
    topCategory: null,
    recentTxns: [],
    mtdCount: 0,
    catBreakdown: {},
    excludedReasons: {}
  };
  if (!sheet || sheet.getLastRow() < 2) return empty;

  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idx = buildHeaderIndex_(headers);
  const n = headers.length;
  const cId = findCol_(idx, ['transaction id', 'txn id', 'id'], 0, n);
  const cDate = findCol_(idx, ['datetime', 'date time', 'timestamp', 'date'], 1, n);
  const cAmt = findCol_(idx, ['amount', 'txn amount', 'signed amount'], 2, n);
  const cMerch = findCol_(idx, ['merchant', 'raw merchant'], 5, n);
  const cCat = findCol_(idx, ['category'], 6, n);
  const cNotes = findCol_(idx, ['user notes', 'notes', 'purpose'], 7, n);
  const cType = findCol_(idx, ['type', 'txn type', 'transaction type'], 8, n);
  const cIntTrans = findCol_(idx, ['is internal transfer', 'internal transfer'], 13, n);
  const cNeeds = findCol_(idx, ['needs review'], 14, n);
  const cRev = findCol_(idx, ['review status'], 19, n);
  const cFlag = findCol_(idx, ['validation flag'], 26, n);
  const cMerchClean = findCol_(idx, ['merchant cleaned', 'cleaned merchant'], 34, n);
  const cIsInv = findCol_(idx, ['is investment', 'investment'], 35, n);
  const cIsCardPay = findCol_(idx, ['is card payment', 'card payment'], 36, n);
  const cBudM = findCol_(idx, ['budget month'], 39, n);

  const exIds = excludeIdSet || {};
  const dailySpend = {};
  const catSums = {};
  const excludedReasons = {};
  const bump = function (k) { excludedReasons[k] = (excludedReasons[k] || 0) + 1; };
  let mtdConsumption = 0;
  let mtdIncome = 0;
  let mtdInvestments = 0;
  let mtdDebtService = 0;
  let passThroughOut = 0;
  let passThroughIn = 0;
  let passThroughCount = 0;
  let pendingReviewCount = 0;
  let mtdCount = 0;
  let hasAnyRows = false;
  const recentCandidates = [];
  const today = period + '-' + ('0'+dayOfMonth).slice(-2);

  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    if (!row || row.every(function (v) { return v === '' || v === null; })) continue;

    const txnId = cId !== -1 ? String(row[cId] || '').trim().toUpperCase() : '';
    const txnType = cType !== -1 ? String(row[cType] || '').trim().toLowerCase() : '';
    const revStatus = cRev !== -1 ? String(row[cRev] || '').trim().toUpperCase() : '';
    const flag = cFlag !== -1 ? String(row[cFlag] || '').trim().toUpperCase() : '';

    // Mirror FINORA MobileDataService.gs exact isExcluded rules!
    const isExcluded = txnType === 'void' || txnType === 'ignored' ||
      revStatus.indexOf('REJECTED') === 0 ||
      flag === 'DUPLICATE' || flag === 'DUPLICATE_REJECTED' ||
      flag === 'DUPLICATE_CANDIDATE' || flag === 'PROVISIONAL' ||
      flag === 'SOURCE_CONFLICT' || flag === 'REJECTED';

    // Count actionable pending items (including conflict/duplicate candidates)
    const needsRev = cNeeds !== -1 && isTrue_(row[cNeeds]);
    const isHardRejected = revStatus.indexOf('REJECTED') === 0 || flag === 'DUPLICATE_REJECTED' || flag === 'REJECTED' || txnType === 'void' || txnType === 'ignored';
    if (!isHardRejected && (needsRev || revStatus === 'PENDING' || flag === 'NEEDS_REVIEW' || flag === 'DUPLICATE_CANDIDATE' || flag === 'SOURCE_CONFLICT')) {
      pendingReviewCount++;
    }

    const rowBudPeriod = cBudM !== -1 ? formatPeriod_(row[cBudM], tz) : '';
    const stamp = transactionStamp_(row[cDate], tz);
    const rowDateIso = stamp.day;
    const rowPeriod = rowBudPeriod || (rowDateIso ? rowDateIso.slice(0, 7) : '');

    const catRaw = cCat !== -1 ? String(row[cCat] || '').trim() : '';
    const catKey = catRaw.toLowerCase();
    const merchRawClean = String((cMerchClean !== -1 && row[cMerchClean]) || (cMerch !== -1 && row[cMerch]) || '').replace(/\s+/g, ' ').trim();
    const merchTxt = /^(unspecified|unknown|n\/a|na|-+|none|null)$/i.test(merchRawClean) ? '' : merchRawClean;
    const notesTxt = cNotes !== -1 ? String(row[cNotes] || '') : '';
    const fullTxt = merchTxt + ' ' + notesTxt;
    const isCardPay = (cIsCardPay !== -1 && isTrue_(row[cIsCardPay])) || txnType === 'card_payment' || catKey === 'credit card payments';
    const hasNegatedTransfer = /\bnot\s+(?:an?\s+)?(?:self|internal|own[\s-]*account)\s*transfer\b/i.test(fullTxt);
    const isSelfTransferText = !hasNegatedTransfer && /\b(self\s*transfer|internal\s*transfer|own\s*account\s*transfer)\b/i.test(fullTxt);
    const isIntTrans = (cIntTrans !== -1 && isTrue_(row[cIntTrans])) ||
      isSelfTransferText ||
      catKey === 'transfers' || catKey === 'transfer' ||
      (txnType === 'transfer' && (!catKey || catKey === 'uncategorized' || catKey === 'transfers' || catKey === 'transfer' || catKey === 'opening balance'));
    const isOpeningBal = catKey === 'opening balance';

    // Collect compact recent transaction candidates (non-rejected, non-zero) across sheet
    // so the Last-3 widget stays informative even on the 1st of a new month.
    // The list shows actual ledger movements. Budget exclusions still apply below.
    if (!isExcluded && rowDateIso && rowDateIso <= today) {
      const rAmt = cAmt !== -1 ? parseNum_(row[cAmt]) : 0;
      const rNeeds = needsRev || revStatus === 'PENDING' || flag === 'NEEDS_REVIEW';
      if (rAmt !== 0 && (rNeeds || !isOpeningBal)) {
        const rCat = cCat !== -1 ? shortCategory_(row[cCat]) : '';
        const rMerch = (merchTxt || rCat || 'Transaction').slice(0, 26);
        const rPass = (txnId && Boolean(exIds[txnId])) || /\[(pass[\s-]*through|reimbursable)\]/i.test(notesTxt);
        recentCandidates.push({
          rowIdx: r,
          id: txnId.slice(0, 20),
          dateIso: rowDateIso,
          clock: stamp.clock,
          merchant: rMerch || 'Transaction',
          category: isCardPay ? 'Card payment' : isIntTrans ? 'Transfer' : rCat,
          amount: round2_(rAmt),
          type: txnType || (rAmt < 0 ? 'expense' : 'income'),
          needsReview: Boolean(rNeeds),
          passThrough: Boolean(rPass)
        });
      }
    }

    if (rowPeriod !== period) continue;

    if (isExcluded) { bump('flag_' + (flag || revStatus || txnType || 'excluded')); continue; }
    hasAnyRows = true;

    const amtRaw = cAmt !== -1 ? parseNum_(row[cAmt]) : 0;
    if (!amtRaw) continue;

    // Pass-through / reimbursable isolation: keeps CC liabilities intact in sheet while
    // keeping personal Living Spend & Safe/Day honest!
    // Trigger via Script Property FINORA_EXCLUDE_TXN_IDS OR [PASS-THROUGH] / [REIMBURSABLE] tag in User Notes.
    const isPassThrough = (txnId && Boolean(exIds[txnId])) || /\[(pass[\s-]*through|reimbursable)\]/i.test(notesTxt);
    if (isPassThrough) {
      if (amtRaw < 0) passThroughOut += Math.abs(amtRaw);
      else passThroughIn += Math.abs(amtRaw);
      passThroughCount++;
      bump('pass_through');
      continue;
    }

    // Mirror FINORA MobileDataService.gs classifyTransaction_ flags & category checks!
    if (isCardPay) { bump('card_settlement'); continue; }

    const isInv = (cIsInv !== -1 && isTrue_(row[cIsInv])) || txnType === 'investment' || catKey === 'investment & savings';
    if (isInv) {
      mtdInvestments += (amtRaw < 0 ? Math.abs(amtRaw) : -Math.abs(amtRaw));
      bump('investment');
      continue;
    }

    if (isIntTrans) { bump('internal_transfer'); continue; }

    if (txnType === 'income') {
      if (amtRaw > 0) mtdIncome += amtRaw;
      bump('income');
      continue;
    }

    // Expenses & refunds (matching MobileDataService.gs strictly!)
    let delta = 0;
    if (txnType === 'refund' || (txnType === 'expense' && amtRaw > 0)) delta = -Math.abs(amtRaw);
    else if (txnType === 'transfer' && amtRaw > 0) {
      // Repayment/reimbursement inflow (not tagged pass-through) stays outside income/consumption
      bump('other_inflow');
      continue;
    } else if (txnType === 'expense' || (txnType === 'transfer' && amtRaw < 0)) {
      if (catKey === 'debt service') {
        mtdDebtService += Math.abs(amtRaw);
        bump('debt_service');
        continue;
      }
      delta = Math.abs(amtRaw);
    } else {
      bump('other_type_' + (txnType || 'blank'));
      continue;
    }

    mtdConsumption += delta;
    mtdCount++;

    // Bucket into day-of-month (prior-month budget shifts land on Day 1)
    let dom = 1;
    if (rowDateIso && rowDateIso.slice(0, 7) === period) {
      dom = Math.max(1, Math.min(daysInMonth, Number(rowDateIso.slice(8, 10))));
    }
    if (dom <= dayOfMonth) {
      dailySpend[dom] = (dailySpend[dom] || 0) + delta;
    }

    if (catRaw && delta !== 0) {
      const sCat = shortCategory_(catRaw);
      catSums[sCat] = (catSums[sCat] || 0) + delta;
    }
  }

  let topCategory = null;
  Object.keys(catSums).forEach(function (name) {
    const val = round2_(catSums[name]);
    if (val > 0 && (!topCategory || val > topCategory.amount)) {
      topCategory = { name: name, amount: val };
    }
  });
  if (topCategory && mtdConsumption > 0) {
    topCategory.sharePct = Math.round((topCategory.amount / mtdConsumption) * 100);
  }
  const recentTxns = recentCandidates
    .sort(function (a, b) {
      return b.dateIso.localeCompare(a.dateIso) || b.clock.localeCompare(a.clock) || b.rowIdx - a.rowIdx;
    })
    .slice(0, 3)
    .map(function (t) {
      return {
        id: t.id,
        dateIso: t.dateIso,
        dateShort: formatShortDate_(t.dateIso, tz),
        timeShort: t.clock.slice(0, 5),
        merchant: t.merchant,
        category: t.category,
        amount: t.amount,
        type: t.type,
        needsReview: t.needsReview,
        passThrough: t.passThrough
      };
    });

  return {
    hasRows: mtdCount > 0,
    hasAnyRows: hasAnyRows,
    mtdConsumption: round2_(Math.max(0, mtdConsumption)),
    mtdIncome: round2_(Math.max(0, mtdIncome)),
    mtdInvestments: round2_(Math.max(0, mtdInvestments)),
    mtdDebtService: round2_(Math.max(0, mtdDebtService)),
    passThroughOut: round2_(passThroughOut),
    passThroughIn: round2_(passThroughIn),
    passThroughCount: passThroughCount,
    dailySpend: dailySpend,
    pendingReviewCount: pendingReviewCount,
    topCategory: topCategory,
    recentTxns: recentTxns,
    mtdCount: mtdCount,
    catBreakdown: catSums,
    excludedReasons: excludedReasons
  };
}

// Preserve the editor entry point without logging balances, names or row details.
function debugFinora() {
  const props = PropertiesService.getScriptProperties();
  const result = verifyFinora_(props, getTz_(props));
  console.log('FINORA verification: ' + (result.ok ? 'ready' : 'check configuration'));
  return result;
}

function shortCategory_(name) {
  const s = String(name || '').trim();
  if (/food|dining/i.test(s)) return 'Dining';
  if (/housing|util/i.test(s)) return 'Housing';
  if (/transport/i.test(s)) return 'Transport';
  if (/bill|subscr/i.test(s)) return 'Bills';
  if (/health|med/i.test(s)) return 'Health';
  if (/shop/i.test(s)) return 'Shopping';
  if (/misc/i.test(s)) return 'Misc';
  return s.split(/[&/]/)[0].trim().slice(0, 14);
}

function verifyFinora_(props, tz) {
  const id = String(props.getProperty('FINORA_SHEET_ID') || props.getProperty('FINORA') || '').trim();
  if (!id) return { ok: false, reason: 'Missing FINORA_SHEET_ID' };
  const ss = SpreadsheetApp.openById(id);
  const res = readFinora_(props, tz, new Date());
  return {
    ok: res.ok,
    sheetsFound: {
      monthlySummary: Boolean(ss.getSheetByName('Monthly Summary')),
      transactionLog: Boolean(ss.getSheetByName('Transaction Log')),
      config: Boolean(ss.getSheetByName('Config'))
    },
    capSource: res.capSource,
    hidden: res.hidden,
    hasLiveCurve: res.hasLiveCurve,
    txCount: res.txCount,
    pendingReviewCount: res.pendingReviewCount
  };
}

// ============================================================================
// 2. GrowingTogether Reader (Dynamic APP CONFIG + Grouped Visits + DOB)
// ============================================================================

function readFamily_(props, tz, now) {
  const sheetId = String(props.getProperty('FAMILY_SHEET_ID') || props.getProperty('FAMILY') || '').trim();
  if (!sheetId) return { ok: false, error: 'NOT_CONFIGURED' };

  const ss = SpreadsheetApp.openById(sheetId);
  const appCfg = readGrowingAppConfig_(ss);
  const effectiveTz = appCfg.settings.TIME_ZONE || tz;
  const todayIso = formatDate_(now, effectiveTz, 'yyyy-MM-dd');

  const hidePersonal = isTrue_(appCfg.settings.HIDE_PERSONAL_DATA) ||
    getBoolProp_(props, 'FAMILY_HIDE_PERSONAL', ORBIT_DEFAULTS.FAMILY_HIDE_PERSONAL);

  const childName = hidePersonal
    ? ORBIT_DEFAULTS.CHILD_NAME
    : getStrProp_(props, 'CHILD_NAME', String(appCfg.settings.CHILD_NAME || ORBIT_DEFAULTS.CHILD_NAME).trim() || ORBIT_DEFAULTS.CHILD_NAME);

  // Read central DOB from APP CONFIG (default SETUP & MASTER DATA!B6)
  const dobSheetName = appCfg.settings.DOB_SHEET || 'SETUP & MASTER DATA';
  const dobCell = appCfg.settings.DOB_CELL || 'B6';
  let dobIso = '';
  const dobSheet = resolveSheet_(ss, dobSheetName);
  if (dobSheet) {
    dobIso = toIsoDate_(dobSheet.getRange(dobCell).getValue(), effectiveTz);
  }
  const ageLabel = (!hidePersonal && dobIso) ? formatAgeLabel_(dobIso, todayIso) : '';

  // Read Immunisation Schedule via APP CONFIG Source Registry (zero hardcoded rows!)
  const immSource = appCfg.sources.IMMUNISATION_SCHEDULE || {
    sheetName: getStrProp_(props, 'CARE_TAB', ORBIT_DEFAULTS.CARE_TAB),
    headerRow: 11,
    firstDataRow: 12
  };
  const immRows = fetchHeaderRows_(ss, immSource.sheetName, immSource.headerRow, immSource.firstDataRow);
  const imm = summarizeImmunisations_(immRows, todayIso, effectiveTz, hidePersonal);

  // Read optional MASTER TIMELINE overdue/open count & MEMORIES count
  const tlSource = appCfg.sources.MASTER_TIMELINE || { sheetName: 'MASTER TIMELINE', headerRow: 4, firstDataRow: 5 };
  const tlRows = fetchHeaderRows_(ss, tlSource.sheetName, tlSource.headerRow, tlSource.firstDataRow);
  let timelineOpen = 0;
  let timelineOverdue = 0;
  tlRows.forEach(function (r) {
    const title = String(r['Task / Milestone'] || '').trim();
    if (!title) return;
    const st = String(r['🔒 Status'] || r.Status || '').trim().toLowerCase();
    if (st === 'done' || st === 'completed') return;
    timelineOpen++;
    if (st === 'overdue') timelineOverdue++;
  });

  const memSource = appCfg.sources.MEMORIES_MILESTONES || { sheetName: 'MEMORIES & MILESTONES', headerRow: 4, firstDataRow: 5 };
  const memRows = fetchHeaderRows_(ss, memSource.sheetName, memSource.headerRow, memSource.firstDataRow);
  const validMemories = memRows.filter(function (r) {
    return String(r['Milestone / Experience'] || '').trim() !== '';
  });
  const memoryCount = validMemories.length;
  const memoryDays = hidePersonal || !resolveSheet_(ss, memSource.sheetName) ? null : new Array(30).fill(0);
  let latestMemoryTitle = '';
  let daysSinceMemory = null;
  if (!hidePersonal && validMemories.length) {
    const dated = validMemories.map(function (r) {
      return {
        title: String(r['Milestone / Experience'] || '').trim(),
        iso: toIsoDate_(r.Date, effectiveTz)
      };
    }).sort(function (a, b) { return (b.iso || '').localeCompare(a.iso || ''); });
    if (memoryDays) dated.forEach(function (m) {
      const ago = diffDays_(m.iso, todayIso);
      if (Number.isInteger(ago) && ago >= 0 && ago < 30) memoryDays[29 - ago]++;
    });
    if (dated[0]) {
      latestMemoryTitle = dated[0].title.slice(0, 32);
      if (dated[0].iso) daysSinceMemory = diffDays_(dated[0].iso, todayIso);
    }
  }

  // Actionable care readiness state (prep vs booked vs post-care vs calm)
  const next = imm.nextVisit;
  let statusTone = 'calm';
  let careSeason = 'sanctuary';
  let prepStatus = 'calm';
  let prepAction = '';
  if (imm.overdueCount > 0) {
    statusTone = 'overdue'; careSeason = 'beacon'; prepStatus = 'overdue';
    prepAction = 'Book overdue visit';
  } else if (next && typeof next.daysUntil === 'number' && next.daysUntil === 0) {
    statusTone = 'soon'; careSeason = 'horizon'; prepStatus = 'visit_day';
    prepAction = 'Visit today · Post-care ready';
  } else if (next && (next.isDueSoon || (typeof next.daysUntil === 'number' && next.daysUntil <= 7))) {
    statusTone = 'soon'; careSeason = 'horizon';
    if (next.isBooked) {
      prepStatus = 'booked';
      prepAction = next.bookedHint ? ('Booked · ' + next.bookedHint) : 'Booked · Pack clinic file';
    } else {
      prepStatus = 'prep';
      prepAction = 'Prep: Book slot · Pack file';
    }
  } else if (!next && imm.total > 0) {
    careSeason = 'celebrate';
    prepStatus = 'complete';
    prepAction = 'All scheduled doses done';
  }

  return {
    ok: true,
    hidden: hidePersonal,
    childName: childName,
    ageLabel: ageLabel,
    ageShort: (!hidePersonal && dobIso) ? formatAgeShort_(dobIso, todayIso) : '',
    statusTone: statusTone,
    careSeason: careSeason,
    prepStatus: prepStatus,
    prepAction: hidePersonal ? (prepStatus === 'overdue' ? 'Action needed' : prepStatus === 'prep' ? 'Prep checklist' : 'On track') : prepAction,
    totalVaccines: imm.total,
    doneVaccines: imm.done,
    pctDone: imm.pct,
    overdueCount: imm.overdueCount,
    nextTitle: next
      ? (hidePersonal ? 'Care visit scheduled' : next.summaryTitle)
      : 'All caught up',
    nextStage: (next && !hidePersonal) ? next.ageStage : '',
    nextDateIso: next ? next.dueDateIso : '',
    nextDateShort: next ? formatShortDate_(next.dueDateIso, effectiveTz) : '',
    nextDayShort: next ? formatShortDateWithDay_(next.dueDateIso) : '',
    daysUntil: next ? next.daysUntil : null,
    nextVaccineCount: next ? next.count : 0,
    timelineOpen: timelineOpen,
    timelineOverdue: timelineOverdue,
    memoryCount: memoryCount,
    memoryDays: memoryDays,
    latestMemoryTitle: latestMemoryTitle,
    daysSinceMemory: daysSinceMemory
  };
}

function readGrowingAppConfig_(ss) {
  const result = { settings: {}, sources: {} };
  const sheet = resolveSheet_(ss, 'APP CONFIG');
  if (!sheet || sheet.getLastRow() < 2) return result;
  const rows = sheet.getDataRange().getValues();
  let mode = '';
  let srcHeaders = null;
  for (let r = 0; r < rows.length; r++) {
    const first = String(rows[r][0] || '').trim();
    if (/^A\.\s*APP SETTINGS/i.test(first)) { mode = 'settings'; continue; }
    if (/^B\.\s*SCREEN REGISTRY/i.test(first)) { mode = 'other'; continue; }
    if (/^C\.\s*SOURCE REGISTRY/i.test(first)) { mode = 'sources'; srcHeaders = null; continue; }
    if (/^[D-F]\.\s*/i.test(first)) { mode = 'other'; continue; }
    if (!first) continue;

    if (mode === 'settings') {
      if (/^Setting Key$/i.test(first)) continue;
      result.settings[first.toUpperCase()] = String(rows[r][1] === null || rows[r][1] === undefined ? '' : rows[r][1]).trim();
    } else if (mode === 'sources') {
      if (/^Source Key$/i.test(first)) {
        srcHeaders = rows[r].map(function (h) { return String(h || '').trim(); });
        continue;
      }
      if (!srcHeaders) continue;
      const obj = {};
      srcHeaders.forEach(function (h, i) { obj[h] = rows[r][i]; });
      const key = String(obj['Source Key'] || '').trim().toUpperCase();
      if (!key) continue;
      result.sources[key] = {
        sheetName: String(obj['Source Sheet Name'] || '').trim(),
        headerRow: parseInt(obj['Header Row'], 10) || 1,
        firstDataRow: parseInt(obj['First Data Row'], 10) || ((parseInt(obj['Header Row'], 10) || 1) + 1),
        enabled: obj['Enabled'] === '' ? true : isTrue_(obj['Enabled'])
      };
    }
  }
  return result;
}

function summarizeImmunisations_(rows, todayIso, tz, hidePersonal) {
  const items = [];
  for (let idx = 0; idx < rows.length; idx++) {
    const r = rows[idx];
    const doneColTxt = String(r['Done'] || '').trim();
    const name = String(r['Vaccine Name'] || r.Vaccine || '').trim();
    // Stop cleanly before the bottom "HYBRID VACCINATION ROADMAP" summary table!
    if (/hybrid vaccination roadmap|golden rule:|age milestone/i.test(doneColTxt) || /^🗺/.test(doneColTxt)) {
      break;
    }
    if (!name) continue;
    const rawStatus = String(r['🔒 Status'] || r.Status || '').trim();
    const stLower = rawStatus.toLowerCase();
    const optedLower = String(r['Opted Channel'] || '').trim().toLowerCase();

    // Mirror GrowingTogether/src/DataService.gs isImmunisationDone_ & isImmunisationInactive_ exactly!
    let done = isTrue_(r['Done']) || stLower === 'completed' || stLower === 'done' || stLower === 'given';
    if (!done && r['Given Date'] !== undefined && r['Given Date'] !== null && String(r['Given Date']).trim() !== '') {
      done = true;
    }
    if (!done) {
      if (
        stLower === 'superseded' || stLower === 'not in mode' || stLower === 'conditional' ||
        stLower === 'skipped / n/a' || stLower === 'skipped' || stLower === 'n/a' ||
        stLower === 'optional' || /inactive|not applicable/i.test(stLower) ||
        optedLower === 'skipped / n/a' || optedLower === 'skipped'
      ) {
        continue;
      }
    }

    const dueRaw = r['🔒 Due Date'] || r['Due Date'] || '';
    const dueIso = toIsoDate_(dueRaw, tz);
    const daysUntil = dueIso ? diffDays_(todayIso, dueIso) : null;
    const isOverdue = !done && (stLower === 'overdue' || (daysUntil !== null && daysUntil < 0));
    const isDueSoon = !done && !isOverdue && (stLower === 'due soon' || stLower === 'due' || (daysUntil !== null && daysUntil >= 0 && daysUntil <= 7));
    const notesStr = String(r['Notes / Reminders'] || r.Notes || '').trim();
    const isBooked = /\b(booked|confirmed|appointment|slot confirmed)\b/i.test(notesStr);
    const timeMatch = /\b(\d{1,2}:\d{2}\s*(?:am|pm)?)\b/i.exec(notesStr);
    const rawOff = r['Offset (Days)'];
    const offsetSort = (rawOff !== undefined && rawOff !== null && rawOff !== '' && Number.isFinite(Number(rawOff)))
      ? Number(rawOff)
      : null;

    items.push({
      vaccineName: shortVaccineName_(name),
      ageStage: hidePersonal ? '' : String(r['Age Stage'] || r['Stage'] || '').trim(),
      dueDateIso: dueIso,
      daysUntil: daysUntil,
      done: done,
      isOverdue: isOverdue,
      isDueSoon: isDueSoon,
      isBooked: isBooked,
      bookedHint: timeMatch ? timeMatch[1].toUpperCase() : '',
      offsetSort: offsetSort,
      sortKey: dueIso || ('9999-99-99-' + String(idx).padStart(4, '0'))
    });
  }

  const doneItems = items.filter(function (x) { return x.done; });
  const pending = items.filter(function (x) { return !x.done; }).sort(function (a, b) {
    if (a.offsetSort !== null && b.offsetSort !== null && a.offsetSort !== b.offsetSort) {
      return a.offsetSort - b.offsetSort;
    }
    return a.sortKey.localeCompare(b.sortKey);
  });

  // Group pending vaccines into visits (same stage + due date)
  const visitMap = {};
  const visits = [];
  pending.forEach(function (it) {
    const key = (it.ageStage || 'Visit') + '|' + (it.dueDateIso || 'TBD');
    if (!visitMap[key]) {
      visitMap[key] = {
        ageStage: it.ageStage,
        dueDateIso: it.dueDateIso,
        daysUntil: it.daysUntil,
        isOverdue: false,
        isDueSoon: false,
        vaccines: []
      };
      visits.push(visitMap[key]);
    }
    const v = visitMap[key];
    v.vaccines.push(it);
    if (it.isOverdue) v.isOverdue = true;
    else if (it.isDueSoon) v.isDueSoon = true;
    if (it.isBooked) v.isBooked = true;
    if (it.bookedHint && !v.bookedHint) v.bookedHint = it.bookedHint;
  });

  const overdueVisits = visits.filter(function (v) { return v.isOverdue; });
  const upcomingVisits = visits.filter(function (v) { return !v.isOverdue; });
  const nextRaw = overdueVisits[0] || upcomingVisits[0] || null;

  let nextVisit = null;
  if (nextRaw) {
    const first = nextRaw.vaccines[0].vaccineName;
    const extra = nextRaw.vaccines.length - 1;
    nextVisit = {
      summaryTitle: extra > 0 ? (first + ' +' + extra) : first,
      ageStage: nextRaw.ageStage,
      dueDateIso: nextRaw.dueDateIso,
      daysUntil: nextRaw.daysUntil,
      isOverdue: nextRaw.isOverdue,
      isDueSoon: nextRaw.isDueSoon,
      isBooked: Boolean(nextRaw.isBooked),
      bookedHint: nextRaw.bookedHint || '',
      count: nextRaw.vaccines.length
    };
  }

  return {
    total: items.length,
    done: doneItems.length,
    pct: items.length > 0 ? Math.round((doneItems.length / items.length) * 100) : 0,
    overdueCount: overdueVisits.length,
    nextVisit: nextVisit
  };
}

function formatAgeLabel_(dobIso, todayIso) {
  const days = diffDays_(dobIso, todayIso);
  if (!Number.isFinite(days) || days < 0) return '';
  if (days < 14) return days + (days === 1 ? ' day old' : ' days old');
  if (days < 91) {
    const wks = Math.floor(days / 7);
    return wks + (wks === 1 ? ' week old' : ' weeks old');
  }
  const months = Math.floor(days / 30.4375);
  if (months < 24) return months + (months === 1 ? ' month old' : ' months old');
  const yrs = Math.floor(months / 12);
  const rem = months % 12;
  return rem > 0 ? (yrs + 'y ' + rem + 'm old') : (yrs + ' yrs old');
}

function verifyFamily_(props, tz) {
  const id = String(props.getProperty('FAMILY_SHEET_ID') || props.getProperty('FAMILY') || '').trim();
  if (!id) return { ok: false, reason: 'Missing FAMILY_SHEET_ID' };
  const ss = SpreadsheetApp.openById(id);
  const cfg = readGrowingAppConfig_(ss);
  const res = readFamily_(props, tz, new Date());
  return {
    ok: res.ok,
    hasAppConfig: Boolean(resolveSheet_(ss, 'APP CONFIG')),
    sourcesDetected: Object.keys(cfg.sources),
    hidden: res.hidden,
    totalVaccines: res.totalVaccines,
    doneVaccines: res.doneVaccines,
    overdueCount: res.overdueCount,
    hasDob: Boolean(res.ageLabel)
  };
}

// ============================================================================
// 3. YUTORI Reader (Real acceptedActivityEvents_ + Commitments + 7d Rhythm)
// ============================================================================

function readYutori_(props, tz, now) {
  const sheetId = String(props.getProperty('YUTORI_SHEET_ID') || props.getProperty('YUTORI') || '').trim();
  if (!sheetId) return { ok: false, error: 'NOT_CONFIGURED' };

  const ss = SpreadsheetApp.openById(sheetId);
  const cfg = readYutoriControlCenter_(ss);
  const effectiveTz = String(cfg.TIME_ZONE || tz);
  const todayIso = formatDate_(now, effectiveTz, 'yyyy-MM-dd');
  const excludeTests = cfg.EXCLUDE_TEST_RECORDS === undefined ? true : isTrue_(cfg.EXCLUDE_TEST_RECORDS);
  const intention = String(cfg.DAILY_INTENTION || 'Make room for life.').trim();

  // ISO weekday (1=Mon .. 7=Sun) matching YUTORI Activity_Config `applicable_days` format ("1,2,3,4,5,6,7")!
  const jsDay = new Date(todayIso + 'T00:00:00Z').getUTCDay();
  const isoDayNum = String(jsDay === 0 ? 7 : jsDay);
  const todayWeekday = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][jsDay];
  const nowMinute = Number(formatDate_(now, effectiveTz, 'H')) * 60 + Number(formatDate_(now, effectiveTz, 'm') || 0);

  const actRows = fetchHeaderRows_(ss, 'Activity_Config', 1, 2);
  const enabledActivities = [];
  actRows.forEach(function (r) {
    const id = String(r.activity_id || '').trim();
    if (!id) return;
    if (r.enabled !== '' && !isTrue_(r.enabled)) return;
    if (r.feature_flag && !isTrue_(cfg[String(r.feature_flag).trim()])) return;
    const daysRaw = String(r.applicable_days || '').trim().toUpperCase();
    const tokens = daysRaw ? daysRaw.split(/[\s,|]+/).filter(Boolean) : [];
    const appliesToday = !tokens.length || daysRaw === 'ALL' || daysRaw === 'DAILY' ||
      tokens.indexOf(isoDayNum) !== -1 || tokens.indexOf(todayWeekday) !== -1;
    const schedStart = parseInt(r.schedule_start_minute, 10);
    const schedEnd = parseInt(r.schedule_end_minute, 10);
    enabledActivities.push({
      id: id,
      name: shortActivityName_(r.activity_name || id),
      unit: String(r.target_unit || ''),
      appliesToday: appliesToday,
      schedStart: Number.isFinite(schedStart) ? schedStart : null,
      schedEnd: Number.isFinite(schedEnd) ? schedEnd : null
    });
  });
  const enabledSet = {};
  enabledActivities.forEach(function (a) { enabledSet[a.id] = true; });
  const dailyApplicable = enabledActivities.filter(function (a) { return a.appliesToday; });

  const goalOverride = hasPropValue_(props, 'YUTORI_GOAL')
    ? getIntProp_(props, 'YUTORI_GOAL', ORBIT_DEFAULTS.YUTORI_GOAL, 0)
    : getIntProp_(props, 'GOAL', ORBIT_DEFAULTS.YUTORI_GOAL, 0);
  const dailyGoal = goalOverride > 0
    ? goalOverride
    : Math.max(1, Math.min(8, dailyApplicable.length || enabledActivities.length || 5));

  // Count each enabled activity once per local calendar date, oldest first.
  const windowKeys = [];
  const windowDone = {};
  const todayMs = Date.parse(todayIso + 'T00:00:00Z');
  for (let offset = 29; offset >= 0; offset--) {
    const k = new Date(todayMs - offset * 86400000).toISOString().slice(0, 10);
    windowKeys.push(k);
    windowDone[k] = {};
  }
  const dayKeys = windowKeys.slice(-7);

  // Raw_Events — mirrors acceptedActivityEvents_ rules!
  const rawRows = fetchHeaderRows_(ss, 'Raw_Events', 1, 2);
  const todayMissedSet = {};
  let rawWater = 0;
  const waterEvents = new Set();
  rawRows.forEach(function (r) {
    if (!r.event_id) return;
    if (excludeTests && isTrue_(r.is_test)) return;
    if (String(r.quality_status || '').trim().toUpperCase() !== 'VALID') return;
    if (String(r.source || '').trim().indexOf('TEST') === 0) return;

    const day = toIsoDate_(r.local_date, effectiveTz);
    if (!windowDone[day]) return;
    const actId = String(r.activity_id || '').trim();
    if (!actId) return;

    const evType = String(r.event_type || '').trim().toUpperCase();
    const metricCode = String(r.metric_code || '').trim().toUpperCase();
    // Quick Capture writes individual drinks here, not to Health_Daily_Metrics.
    if (day === todayIso && actId === 'WATER_INTAKE' && evType === 'ACTIVITY_OBSERVATION' &&
        metricCode === 'WATER_LITRES' &&
        typeof r.value_number !== 'boolean' && Number.isFinite(Number(r.value_number)) && +r.value_number > 0) {
      const key = String(r.idempotency_key || r.event_id);
      if (!waterEvents.has(key)) {
        waterEvents.add(key);
        rawWater += Number(r.value_number);
      }
    }
    // Ignore non-habit events (e.g. HOUSEHOLD_EXPENSE like LPG refills!)
    if (evType && evType.indexOf('ACTIVITY_') !== 0 && evType.indexOf('HEALTH_') !== 0 && !enabledSet[actId]) {
      return;
    }
    if (Object.keys(enabledSet).length && !enabledSet[actId]) return;
    // Exempt/skipped habits are neither completed nor missed.
    if (evType === 'ACTIVITY_EXEMPT' || evType === 'ACTIVITY_SKIPPED' || metricCode === 'SKIPPED') {
      return;
    }
    if (evType === 'ACTIVITY_MISSED') {
      if (day === todayIso && !windowDone[day][actId]) todayMissedSet[actId] = true;
      return;
    }
    if (day === todayIso && todayMissedSet[actId]) delete todayMissedSet[actId];
    windowDone[day][actId] = true;
  });
  const missedToday = Object.keys(todayMissedSet).length;

  // Optional Health_Daily_Metrics bridge (same mapping as YUTORI/apps-script/Capture.gs)
  const hdmRows = fetchHeaderRows_(ss, 'Health_Daily_Metrics', 1, 2);
  const hdmCols = [
    ['sleep_hours', 'SLEEP_LOG'],
    ['water_litres', 'WATER_INTAKE'],
    ['steps', 'STEPS_DAILY'],
    ['exercise_minutes', 'EXERCISE_DURATION'],
    ['weight_kg', 'WEIGHT_CHECK']
  ];
  hdmRows.forEach(function (r) {
    if (!r.local_date) return;
    if (excludeTests && isTrue_(r.is_test)) return;
    if (String(r.source || '').trim().indexOf('TEST') === 0) return;
    const day = toIsoDate_(r.local_date, effectiveTz);
    if (!windowDone[day]) return;
    hdmCols.forEach(function (pair) {
      const val = r[pair[0]];
      if (val !== '' && val !== null && val !== undefined && typeof val !== 'boolean' && Number.isFinite(Number(val))) {
        if (!Object.keys(enabledSet).length || enabledSet[pair[1]]) {
          windowDone[day][pair[1]] = true;
        }
      }
    });
  });

  const rhythm30d = windowKeys.map(function (k) { return Object.keys(windowDone[k]).length; });
  const prev7Sum = rhythm30d.slice(-14, -7).reduce(function (s, n) { return s + n; }, 0);
  const rhythm7d = rhythm30d.slice(-7);
  const curr7Sum = rhythm7d.reduce(function (s, n) { return s + n; }, 0);
  const deltaVsPrevWeek = curr7Sum - prev7Sum;
  const completedToday = rhythm7d[rhythm7d.length - 1] || 0;
  const activeDays7d = rhythm7d.filter(function (n) { return n > 0; }).length;

  // Honest streak: count consecutive active days ending today (or yesterday if today is still quiet)
  let streakDays = 0;
  const startIdx = rhythm30d[rhythm30d.length - 1] > 0 ? rhythm30d.length - 1 : rhythm30d.length - 2;
  for (let i = startIdx; i >= 0; i--) {
    if (rhythm30d[i] > 0) streakDays++;
    else break;
  }

  let todayState = 'quiet';
  if (completedToday >= dailyGoal) todayState = 'complete';
  else if (completedToday >= Math.max(2, Math.ceil(dailyGoal * 0.6))) todayState = 'flowing';
  else if (completedToday >= 1) todayState = 'awakening';

  // Optional Commitments (OPEN tasks + exact next titles)
  const taskRows = fetchHeaderRows_(ss, 'Commitments', 1, 2);
  let openTasks = 0;
  let dueTodayTasks = 0;
  const dueTaskTitles = [];
  const dueTasks = [];
  taskRows.forEach(function (r) {
    if (!r.task_id) return;
    if (String(r.status || '').trim().toUpperCase() !== 'OPEN') return;
    openTasks++;
    const d = r.local_date ? toIsoDate_(r.local_date, effectiveTz) : '';
    if (!d || d <= todayIso) {
      dueTodayTasks++;
      const tTitle = String(r.title || '').trim();
      if (tTitle && dueTaskTitles.length < 3) {
        const shortT = wordEllipsis_(tTitle, 34);
        dueTaskTitles.push(shortT);
        dueTasks.push({ id: String(r.task_id).trim(), title: shortT });
      }
    }
  });

  // Today's Health_Daily_Metrics quick telemetry (sleep, water & steps)
  let sleepToday = null;
  // As in YUTORI acceptedActivityEvents_, prefer raw observations over an imported
  // daily total for the same activity. Adding both would count mirrored drinks twice.
  let waterToday = waterEvents.size ? round2_(rawWater) : null;
  let stepsToday = null;
  hdmRows.forEach(function (r) {
    if (toIsoDate_(r.local_date, effectiveTz) !== todayIso) return;
    if ((excludeTests && isTrue_(r.is_test)) || String(r.source || '').trim().startsWith('TEST')) return;
    if (r.sleep_hours !== '' && r.sleep_hours != null && Number.isFinite(Number(r.sleep_hours))) sleepToday = Number(r.sleep_hours);
    if (!waterEvents.size && typeof r.water_litres !== 'boolean' && r.water_litres !== '' && r.water_litres != null && Number.isFinite(Number(r.water_litres))) waterToday = Number(r.water_litres);
    if (r.steps !== '' && r.steps != null && Number.isFinite(Number(r.steps))) stepsToday = Math.round(Number(r.steps));
  });

  // Sort remaining habits by TIME RELEVANCE so at 11 PM it suggests "Night Reset" / "Daily reflection", not "Morning Reset"!
  const todayDoneMap = windowDone[todayIso] || {};
  const remainingPool = (dailyApplicable.length ? dailyApplicable : enabledActivities)
    .filter(function (a) { return !todayDoneMap[a.id]; });
  const scoreAct = function (a) {
    if (a.schedStart !== null && a.schedEnd !== null) {
      if (nowMinute >= a.schedStart && nowMinute <= a.schedEnd) return 0; // Right in window now!
      if (a.schedStart > nowMinute) return 100 + (a.schedStart - nowMinute); // Coming up later today
      return 1000 + (nowMinute - a.schedEnd); // Already passed window (e.g. Morning Reset at 11 PM)
    }
    return 500; // Unscheduled anytime habits (Reading, Reflection)
  };
  const remainingItems = remainingPool
    .slice()
    .sort(function (a, b) { return scoreAct(a) - scoreAct(b); })
    .slice(0, 4)
    .map(function (a) { return { id: String(a.id || '').trim(), name: a.name }; });
  const remainingActivities = remainingItems.map(function (a) { return a.name; });

  return {
    ok: true,
    completedToday: completedToday,
    dailyGoal: dailyGoal,
    missedToday: missedToday,
    remainingActivities: remainingActivities,
    remainingItems: remainingItems,
    sleepToday: sleepToday,
    waterToday: waterToday,
    stepsToday: stepsToday,
    openTasks: openTasks,
    dueTodayTasks: dueTodayTasks,
    dueTaskTitles: dueTaskTitles,
    dueTasks: dueTasks,
    activeDays7d: activeDays7d,
    streakDays: streakDays,
    deltaVsPrevWeek: deltaVsPrevWeek,
    todayState: todayState,
    rhythm7d: rhythm7d,
    rhythm30d: rhythm30d,
    dayKeys7d: dayKeys,
    intention: intention.slice(0, 60)
  };
}

function readYutoriControlCenter_(ss) {
  const cfg = {};
  const rows = fetchHeaderRows_(ss, 'Control_Center', 1, 2);
  rows.forEach(function (r) {
    const k = String(r.config_key || '').trim();
    if (k) cfg[k] = r.config_value;
  });
  return cfg;
}

function verifyYutori_(props, tz) {
  const id = String(props.getProperty('YUTORI_SHEET_ID') || props.getProperty('YUTORI') || '').trim();
  if (!id) return { ok: false, reason: 'Missing YUTORI_SHEET_ID' };
  const ss = SpreadsheetApp.openById(id);
  const res = readYutori_(props, tz, new Date());
  return {
    ok: res.ok,
    sheetsFound: {
      controlCenter: Boolean(ss.getSheetByName('Control_Center')),
      activityConfig: Boolean(ss.getSheetByName('Activity_Config')),
      rawEvents: Boolean(ss.getSheetByName('Raw_Events')),
      healthDailyMetrics: Boolean(ss.getSheetByName('Health_Daily_Metrics')),
      commitments: Boolean(ss.getSheetByName('Commitments'))
    },
    completedToday: res.completedToday,
    dailyGoal: res.dailyGoal,
    activeDays7d: res.activeDays7d,
    openTasks: res.openTasks
  };
}

// ============================================================================
// Brief Engine: Deterministic First + Optional Precomputed Gemini Micro-Brief
// ============================================================================

/**
 * Deterministic cross-world Next-Action Queue (zero LLM hallucinations, zero duplicated KPIs).
 * Strict priority order:
 *   1. Tonight's incomplete habits / overdue tasks (YUTORI)
 *   2. Unreviewed financial items & budget pace breaches (FINORA)
 *   3. Overdue or upcoming care prep within 72h (GROWING)
 */
function buildActionQueue_(finora, family, yutori) {
  const actions = [];

  // 1. Overdue care visit always tops the list if overdue
  if (family && family.ok && family.overdueCount > 0) {
    actions.push({
      world: 'GROWING',
      urgency: 'high',
      text: family.hidden ? 'Overdue care item needs attention' : ('Overdue: ' + family.nextTitle + ' — book visit')
    });
  }

  // 2. Tonight's YUTORI incomplete habits or due task
  if (yutori && yutori.ok) {
    if (yutori.dueTodayTasks > 0 && Array.isArray(yutori.dueTaskTitles) && yutori.dueTaskTitles.length) {
      actions.push({
        world: 'YUTORI',
        urgency: 'high',
        text: 'Due: ' + yutori.dueTaskTitles[0]
      });
    } else if (Array.isArray(yutori.remainingActivities) && yutori.remainingActivities.length && yutori.completedToday < yutori.dailyGoal) {
      const remList = yutori.remainingActivities.slice(0, 2).join(', ');
      actions.push({
        world: 'YUTORI',
        urgency: 'normal',
        text: 'Left tonight: ' + remList
      });
    }
  }

  // 3. FINORA unreviewed transactions or projected overspend
  if (finora && finora.ok) {
    if (finora.pendingReviewCount > 0) {
      const topNote = (!finora.hidden && finora.topCategory && finora.topCategory.name)
        ? (' (Top: ' + finora.topCategory.name + ')')
        : '';
      actions.push({
        world: 'FINORA',
        urgency: finora.pendingReviewCount >= 3 ? 'high' : 'normal',
        text: 'Review ' + finora.pendingReviewCount + ' uncategorized txn' + (finora.pendingReviewCount === 1 ? '' : 's') + topNote
      });
    }
  // Fix double-word bug: never produce "Pace over pace"
  if (!finora.hidden && typeof finora.projectedDelta === 'number' && finora.projectedDelta < 0) {
    const overAmt = Math.abs(Math.round(finora.projectedDelta));
    actions.push({
      world: 'FINORA',
      urgency: finora.paceState === 'over' ? 'high' : 'normal',
      text: finora.moodLabel + ' — ₹' + overAmt.toLocaleString('en-IN') + ' proj. over'
    });
  }
  }

  // 4. Upcoming care visit within 7 days (actionable prep, NOT "keep today light"!)
  if (family && family.ok && !family.overdueCount && typeof family.daysUntil === 'number' && family.daysUntil >= 0 && family.daysUntil <= 7) {
    const label = family.hidden ? 'Care visit' : (family.nextTitle + ' (' + (family.nextDayShort || family.nextDateShort) + ')');
    const step = family.prepStatus === 'booked' ? 'pack clinic file' : family.prepStatus === 'visit_day' ? 'today' : 'confirm slot & pack file';
    actions.push({
      world: 'GROWING',
      urgency: family.daysUntil <= 2 ? 'high' : 'normal',
      text: label + ' — ' + step
    });
  }

  return actions.slice(0, 3);
}

function buildDeterministicBrief_(finora, family, yutori, tz, now) {
  const hr = Number(formatDate_(now, tz, 'H'));
  const greeting = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const actions = buildActionQueue_(finora, family, yutori);

  const headline = actions.length
    ? (actions.length === 1 ? '1 action needs attention' : actions.length + ' actions need attention')
    : 'All clear — calm orbit today.';

  let moneyStory = 'Spending pace is steady against your monthly cap.';
  if (finora && finora.ok) {
    if (finora.hidden) {
      moneyStory = 'Mood: ' + (finora.moodLabel || 'On pace') + (finora.pendingReviewCount ? (' · ' + finora.pendingReviewCount + ' to review') : '.');
    } else if (finora.paceState === 'over') {
      moneyStory = 'Over pace' + (finora.topCategory && finora.topCategory.name ? (' — led by ' + finora.topCategory.name + '.') : '.');
    } else if (finora.paceState === 'watch') {
      moneyStory = 'Pace is tight' + (finora.pendingReviewCount ? ('; review ' + finora.pendingReviewCount + ' items first.') : '; trim daily discretionary spend.');
    } else if (finora.pendingReviewCount > 0) {
      moneyStory = 'On pace — ' + finora.pendingReviewCount + (finora.pendingReviewCount === 1 ? ' item' : ' items') + ' waiting for review.';
    }
  }

  let rhythmStory = 'Steady rhythm — pick one small habit to close today.';
  if (yutori && yutori.ok) {
    const rem = Math.max(0, (yutori.dailyGoal || 0) - (yutori.completedToday || 0));
    if (rem === 0 && (yutori.dailyGoal || 0) > 0) {
      rhythmStory = 'Today’s daily rhythm is complete — keep the evening calm.';
    } else if (typeof yutori.sleepToday === 'number' && yutori.sleepToday < 6.5) {
      rhythmStory = 'Short sleep logged — prioritize hydration and an easy reset.';
    } else if (rem > 0) {
      rhythmStory = rem + ' habit' + (rem === 1 ? '' : 's') + ' left today · ' + (yutori.streakDays || 0) + 'd streak active.';
    }
  }

  let gentlePrompt = (yutori && yutori.intention) || 'Make room for what matters tonight.';
  if (family && family.ok && !family.hidden && typeof family.daysUntil === 'number' && family.daysUntil <= 7 && family.daysUntil >= 0) {
    gentlePrompt = family.daysUntil === 0
      ? 'Care visit today — pack records and leave room to rest.'
      : 'Care visit in ' + family.daysUntil + 'd — confirm slot and pack records.';
  } else if (family && family.ok && !family.hidden && family.latestMemoryTitle) {
    gentlePrompt = 'Recent memory: “' + String(family.latestMemoryTitle).slice(0, 42) + '”. Notice one small joy today.';
  }

  const hasUrgent = (family && family.ok && family.overdueCount > 0) || (finora && finora.ok && finora.paceState === 'over');
  const allDone = yutori && yutori.ok && yutori.dailyGoal > 0 && yutori.completedToday >= yutori.dailyGoal && !yutori.dueTodayTasks;
  const sceneMood = hasUrgent ? 'alert' : (allDone && !actions.length ? 'celebrate' : (actions.length ? 'focused' : 'calm'));
  const cinemaCue = hasUrgent
    ? 'Handle the urgent item first.'
    : (allDone && !actions.length ? 'Quiet finish — day complete.' : (actions.length ? 'One calm step closes today.' : 'Clear skies across all worlds.'));

  return {
    source: 'rules',
    greeting: greeting,
    headline: headline.slice(0, 60),
    moneyStory: moneyStory.slice(0, 84),
    rhythmStory: rhythmStory.slice(0, 84),
    gentlePrompt: gentlePrompt.slice(0, 84),
    cinemaCue: cinemaCue,
    sceneMood: sceneMood,
    focusWorld: actions.length ? String(actions[0].world || 'ALL').toUpperCase() : 'ALL',
    actions: actions,
    generatedAt: now.toISOString()
  };
}

function validateAiBriefPayload_(obj, options) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const clean = function (val, maxLen) {
    if (typeof val !== 'string') return '';
    return val.replace(/[\r\n"`]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
  };
  const headline = clean(obj.headline, 60);
  if (!headline) return null;
  const allowedFocus = ['FINORA', 'YUTORI', 'GROWING', 'ALL'];
  const rawFocus = String(obj.focusWorld || 'ALL').trim().toUpperCase();
  const focusWorld = allowedFocus.indexOf(rawFocus) !== -1 ? rawFocus : 'ALL';
  const allowedMoods = ['calm', 'focused', 'alert', 'celebrate'];
  const rawMood = String(obj.sceneMood || 'calm').trim().toLowerCase();
  const sceneMood = allowedMoods.indexOf(rawMood) !== -1 ? rawMood : 'calm';
  const hideCurrency = Boolean(options && options.hideCurrency);
  const sanitizeStory = function (val, maxLen) {
    const text = clean(val, maxLen);
    if (!text) return '';
    if (hideCurrency && /₹|inr|\brs\.?\s*\d/i.test(text)) return '';
    return text;
  };
  return {
    headline: hideCurrency && /₹|inr|\brs\.?\s*\d/i.test(headline) ? '' : headline,
    moneyStory: sanitizeStory(obj.moneyStory, 84),
    rhythmStory: sanitizeStory(obj.rhythmStory, 84),
    gentlePrompt: sanitizeStory(obj.gentlePrompt, 84),
    cinemaCue: sanitizeStory(obj.cinemaCue, 42),
    sceneMood: sceneMood,
    focusWorld: focusWorld
  };
}

function readStoredAiBrief_(props, tz, now) {
  try {
    const raw = props.getProperty(ORBIT_BRIEF_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    const todayIso = formatDate_(now, tz, 'yyyy-MM-dd');
    if (obj && obj.day === todayIso) {
      const valid = validateAiBriefPayload_(obj, { hideCurrency: false });
      if (valid && valid.headline) {
        const out = {
          source: 'gemini',
          greeting: obj.greeting || buildDeterministicBrief_(null, null, null, tz, now).greeting,
          headline: valid.headline,
          focusWorld: valid.focusWorld,
          sceneMood: valid.sceneMood,
          generatedAt: obj.generatedAt || now.toISOString()
        };
        if (valid.moneyStory) out.moneyStory = valid.moneyStory;
        if (valid.rhythmStory) out.rhythmStory = valid.rhythmStory;
        if (valid.gentlePrompt) out.gentlePrompt = valid.gentlePrompt;
        if (valid.cinemaCue) out.cinemaCue = valid.cinemaCue;
        return out;
      }
    }
  } catch (e) {}
  return null;
}

/**
 * Runs at most twice per day inside warmCache() (morning & evening slots).
 * Uses Gemini Structured Outputs JSON schema and never sends hidden/redacted data.
 */
function maybeRefreshAiBrief_(props, snapshot) {
  const apiKey = String(props.getProperty('GEMINI_API_KEY') || '').trim();
  if (!apiKey) return false;
  const tz = snapshot.tz;
  const now = new Date();
  const todayIso = formatDate_(now, tz, 'yyyy-MM-dd');
  const slot = Number(formatDate_(now, tz, 'H')) < 15 ? 'AM' : 'PM';
  const slotId = todayIso + ':' + slot;

  try {
    const existing = JSON.parse(props.getProperty(ORBIT_BRIEF_KEY) || 'null');
    if (existing && existing.slotId === slotId && existing.schemaVersion === 2) return false;
  } catch (e) {}

  // Privacy-safe redacted summary for Gemini — never send names, IDs, or hidden amounts!
  const contextParts = [];
  if (snapshot.finora && snapshot.finora.ok) {
    contextParts.push(
      snapshot.finora.hidden
        ? 'FINORA: pace=' + snapshot.finora.paceState + ', pendingReview=' + snapshot.finora.pendingReviewCount
        : 'FINORA: pace=' + snapshot.finora.paceState + ', used=' + snapshot.finora.usedPct + '%, daysLeft=' + snapshot.finora.daysLeft + ', pendingReview=' + snapshot.finora.pendingReviewCount + (snapshot.finora.topCategory && snapshot.finora.topCategory.name ? ', topCategory=' + snapshot.finora.topCategory.name : '')
    );
  }
  if (snapshot.family && snapshot.family.ok) {
    contextParts.push(
      snapshot.family.hidden
        ? 'Family: tone=' + snapshot.family.statusTone + ', overdueVisits=' + snapshot.family.overdueCount
        : 'Family: tone=' + snapshot.family.statusTone + ', daysUntilNextCare=' + snapshot.family.daysUntil + ', overdueVisits=' + snapshot.family.overdueCount
    );
  }
  if (snapshot.yutori && snapshot.yutori.ok) {
    const sleepBit = typeof snapshot.yutori.sleepToday === 'number' ? (', sleepHours=' + snapshot.yutori.sleepToday) : '';
    const waterBit = typeof snapshot.yutori.waterToday === 'number' ? (', waterL=' + snapshot.yutori.waterToday) : '';
    contextParts.push(
      'YUTORI: done=' + snapshot.yutori.completedToday + '/' + snapshot.yutori.dailyGoal + ', activeDays7d=' + snapshot.yutori.activeDays7d + ', openTasks=' + snapshot.yutori.dueTodayTasks + sleepBit + waterBit
    );
  }
  if (!contextParts.length) return false;

  const model = getStrProp_(props, 'GEMINI_MODEL', ORBIT_DEFAULTS.GEMINI_MODEL);
  if (!/^[a-zA-Z0-9_.-]+$/.test(model)) return false;

  const prompt = [
    'Return grounded, calm, practical JSON micro-stories for a personal iPhone dashboard.',
    'Rules: no emoji, no quotes, no invented numbers or currency amounts, no medical advice, keep each string concise.',
    'Time slot: ' + (slot === 'AM' ? 'Morning' : 'Evening'),
    contextParts.join(' | ')
  ].join('\n');

  const responseSchema = {
    type: 'OBJECT',
    required: ['headline', 'moneyStory', 'rhythmStory', 'gentlePrompt', 'cinemaCue', 'sceneMood', 'focusWorld'],
    properties: {
      headline: { type: 'STRING', description: 'One calm priority line (max 56 chars).' },
      moneyStory: { type: 'STRING', description: 'Why spending pace feels calm or tight (max 80 chars, no invented numbers).' },
      rhythmStory: { type: 'STRING', description: 'Brief link between sleep, water, habits, and focus (max 80 chars).' },
      gentlePrompt: { type: 'STRING', description: 'Warm non-medical reflection or prep cue (max 80 chars).' },
      cinemaCue: { type: 'STRING', description: 'Ultra-short poetic action cue for detail view (max 38 chars, no numbers).' },
      sceneMood: { type: 'STRING', enum: ['calm', 'focused', 'alert', 'celebrate'] },
      focusWorld: { type: 'STRING', enum: ['FINORA', 'YUTORI', 'GROWING', 'ALL'] }
    }
  };

  try {
    const resp = UrlFetchApp.fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
      {
        method: 'post',
        contentType: 'application/json',
        headers: { 'x-goog-api-key': apiKey },
        payload: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 220,
            responseMimeType: 'application/json',
            responseSchema: responseSchema
          }
        }),
        muteHttpExceptions: true
      }
    );
    if (resp.getResponseCode() !== 200) return false;
    const data = JSON.parse(resp.getContentText());
    const rawText = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text) || '';
    const parsedJson = JSON.parse(rawText);
    const valid = validateAiBriefPayload_(parsedJson, { hideCurrency: Boolean(snapshot.finora && snapshot.finora.hidden) });
    if (!valid || !valid.headline) return false;

    const greeting = Number(formatDate_(now, tz, 'H')) < 12 ? 'Good morning' : Number(formatDate_(now, tz, 'H')) < 17 ? 'Good afternoon' : 'Good evening';
    const record = Object.assign({
      schemaVersion: 2,
      slotId: slotId,
      day: todayIso,
      greeting: greeting,
      generatedAt: now.toISOString()
    }, valid);
    props.setProperty(ORBIT_BRIEF_KEY, JSON.stringify(record));
    snapshot.brief = Object.assign({}, snapshot.brief, {
      source: 'gemini',
      greeting: greeting,
      headline: valid.headline,
      moneyStory: valid.moneyStory || snapshot.brief.moneyStory,
      rhythmStory: valid.rhythmStory || snapshot.brief.rhythmStory,
      gentlePrompt: valid.gentlePrompt || snapshot.brief.gentlePrompt,
      cinemaCue: valid.cinemaCue || snapshot.brief.cinemaCue,
      sceneMood: valid.sceneMood || snapshot.brief.sceneMood,
      focusWorld: valid.focusWorld,
      generatedAt: record.generatedAt
    });
    return true;
  } catch (e) {
    console.warn('ORBIT_AI_BRIEF_ERR: ' + safeCode_(e));
    return false;
  }
}

// ============================================================================
// Pure Utility Helpers
// ============================================================================

function getTz_(props) {
  return getStrProp_(props, 'TZ', ORBIT_DEFAULTS.TZ);
}

function hasPropValue_(props, key) {
  const raw = props && props.getProperty ? props.getProperty(key) : null;
  return raw !== null && raw !== undefined && String(raw).trim() !== '';
}

function getStrProp_(props, key, defaultVal) {
  if (!hasPropValue_(props, key)) return defaultVal;
  return String(props.getProperty(key)).trim();
}

function getBoolProp_(props, key, defaultVal) {
  if (!hasPropValue_(props, key)) return Boolean(defaultVal);
  const s = String(props.getProperty(key)).trim().toUpperCase();
  if (s === 'TRUE' || s === 'YES' || s === '1') return true;
  if (s === 'FALSE' || s === 'NO' || s === '0') return false;
  return Boolean(defaultVal);
}

function getIntProp_(props, key, defaultVal, min, max) {
  if (!hasPropValue_(props, key)) return defaultVal;
  const n = parseInt(String(props.getProperty(key)).trim(), 10);
  if (!Number.isFinite(n)) return defaultVal;
  let out = n;
  if (min !== undefined) out = Math.max(min, out);
  if (max !== undefined) out = Math.min(max, out);
  return out;
}

function getNumProp_(props, key, defaultVal, min) {
  if (!hasPropValue_(props, key)) return defaultVal;
  const cleaned = String(props.getProperty(key)).replace(/[₹,\s]/g, '').trim();
  if (!cleaned) return defaultVal;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return defaultVal;
  return min !== undefined ? Math.max(min, n) : n;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function safeEquals_(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  let diff = sa.length ^ sb.length;
  const max = Math.max(sa.length, sb.length);
  for (let i = 0; i < max; i++) {
    diff |= (sa.charCodeAt(i % (sa.length || 1)) || 0) ^ (sb.charCodeAt(i % (sb.length || 1)) || 0);
  }
  return diff === 0 && sa.length === sb.length;
}

function isTrue_(v) {
  if (v === true) return true;
  const s = String(v === null || v === undefined ? '' : v).trim().toUpperCase();
  return s === 'TRUE' || s === 'YES' || s === '1';
}

function parseNum_(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const cleaned = String(v === null || v === undefined ? '' : v).replace(/[₹,\s]/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function round2_(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function normalizeHeader_(h) {
  return String(h === null || h === undefined ? '' : h)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildHeaderIndex_(headers) {
  const map = {};
  (headers || []).forEach(function (h, i) {
    const k = normalizeHeader_(h);
    if (k && map[k] === undefined) map[k] = i;
  });
  return map;
}

function findCol_(idx, aliases, fallback, colCount) {
  for (let i = 0; i < aliases.length; i++) {
    const k = normalizeHeader_(aliases[i]);
    if (idx[k] !== undefined && idx[k] < colCount) return idx[k];
  }
  return fallback >= 0 && fallback < colCount ? fallback : -1;
}

function resolveSheet_(ss, name) {
  if (!ss || !name) return null;
  return ss.getSheetByName(name) || (name.length > 31 ? ss.getSheetByName(name.slice(0, 31)) : null);
}

function fetchHeaderRows_(ss, sheetName, headerRow, firstDataRow) {
  const sheet = resolveSheet_(ss, sheetName);
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < (firstDataRow || 2) || lastCol < 1) return [];
  const hRow = Math.max(1, headerRow || 1);
  const dRow = Math.max(hRow + 1, firstDataRow || (hRow + 1));
  if (lastRow < dRow) return [];
  // Fetch headers and rows together. Index only named columns and release
  // each raw row as its object replaces it, even for large activity histories.
  const rows = sheet.getRange(hRow, 1, lastRow - hRow + 1, lastCol).getValues();
  const headers = rows[0].map(value => String(value || '').trim());
  const offset = dRow - hRow;
  for (let r = offset; r < rows.length; r++) {
    const row = rows[r];
    const obj = Object.create(null);
    for (let i = 0; i < headers.length; i++) {
      if (headers[i]) obj[headers[i]] = row[i];
    }
    rows[r - offset] = obj;
  }
  rows.length -= offset;
  return rows;
}

function formatDate_(date, tz, pattern) {
  if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
    return Utilities.formatDate(date, tz || 'Asia/Kolkata', pattern);
  }
  // Node.js test harness fallback
  const iso = new Date(date.getTime() + 5.5 * 3600000).toISOString();
  if (pattern === 'yyyy-MM-dd') return iso.slice(0, 10);
  if (pattern === 'H') return String(parseInt(iso.slice(11, 13), 10));
  if (pattern === 'm') return String(parseInt(iso.slice(14, 16), 10));
  if (pattern === 'MMMM') {
    const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    return months[parseInt(iso.slice(5, 7), 10) - 1] || '';
  }
  return iso;
}

function formatAgeShort_(dobIso, todayIso) {
  const days = diffDays_(dobIso, todayIso);
  if (!Number.isFinite(days) || days < 0) return '';
  if (days < 14) return days + 'd';
  if (days < 91) return Math.floor(days / 7) + 'w';
  const months = Math.floor(days / 30.4375);
  if (months < 24) return months + 'm';
  return Math.floor(months / 12) + 'y ' + (months % 12) + 'm';
}

function formatShortDateWithDay_(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const d = new Date(iso + 'T00:00:00Z');
  const p = iso.split('-');
  return days[d.getUTCDay()] + ' ' + Number(p[2]) + ' ' + (months[Number(p[1]) - 1] || '');
}

function shortVaccineName_(raw) {
  let s = String(raw || '').trim();
  // Remove long parenthetical alternatives like "(or 6-in-1 Hexavalent)"
  s = s.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  // If slash-separated list like "DTWp-1 / DTaP-1 + IPV-1 + Hib-1", keep first concise pair
  if (s.length > 22) {
    const parts = s.split(/\s*[+,]\s*/).filter(Boolean);
    if (parts.length > 1) {
      const lead = parts[0].split(/\s*\/\s*/)[0].trim();
      return lead + ' +' + (parts.length - 1);
    }
    return wordEllipsis_(s, 22);
  }
  return s;
}

function wordEllipsis_(str, maxLen) {
  const s = String(str || '').trim();
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > maxLen * 0.55 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:—-]+$/, '').trim() + '…';
}

function shortActivityName_(raw) {
  const s = String(raw || '').trim();
  if (!s) return 'Habit';
  const clean = s
    .replace(/_/g, ' ')
    .replace(/\b(log|daily|intake|duration|check|measurement|delivery|discipline)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const formatted = clean.split(' ').map(function (w) {
    return w ? (w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()) : '';
  }).join(' ');
  return wordEllipsis_(formatted || s, 16);
}

function formatShortDate_(iso, tz) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const p = iso.split('-');
  return Number(p[2]) + ' ' + (months[Number(p[1]) - 1] || '');
}

function toIsoDate_(val, tz) {
  if (!val) return '';
  if (val instanceof Date && Number.isFinite(val.getTime())) {
    return formatDate_(val, tz, 'yyyy-MM-dd');
  }
  if (typeof val === 'number' && val > 20000 && val < 90000) {
    return new Date(Date.UTC(1899, 11, 30) + val * 86400000).toISOString().slice(0, 10);
  }
  const s = String(val).trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (isoMatch) return isoMatch[1] + '-' + isoMatch[2] + '-' + isoMatch[3];
  const dmyMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/.exec(s);
  if (dmyMatch) {
    return dmyMatch[3] + '-' + ('0' + dmyMatch[2]).slice(-2) + '-' + ('0' + dmyMatch[1]).slice(-2);
  }
  const parsed = new Date(s);
  if (Number.isFinite(parsed.getTime())) return formatDate_(parsed, tz, 'yyyy-MM-dd');
  return '';
}

function formatPeriod_(val, tz) {
  if (!val) return '';
  if (val instanceof Date && Number.isFinite(val.getTime())) {
    return formatDate_(val, tz, 'yyyy-MM-dd').slice(0, 7);
  }
  const s = String(val).trim();
  const m = /^(\d{4})-(\d{2})/.exec(s);
  if (m) return m[1] + '-' + m[2];
  const d = toIsoDate_(val, tz);
  return d ? d.slice(0, 7) : '';
}

function diffDays_(fromIso, toIso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromIso || '') || !/^\d{4}-\d{2}-\d{2}$/.test(toIso || '')) return null;
  const a = Date.parse(fromIso + 'T00:00:00Z');
  const b = Date.parse(toIso + 'T00:00:00Z');
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / 86400000);
}

function safeCode_(err) {
  const m = String(err && err.message || err || '');
  if (/permission|access|denied/i.test(m)) return 'PERMISSION_DENIED';
  if (/not found|missing/i.test(m)) return 'SHEET_NOT_FOUND';
  return 'READ_ERROR';
}
