/**
 * Orbit Widget Bridge — Read-Only Google Apps Script Connector (v2.0)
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
 *   - Caches the compact payload in `CacheService` so iPhone WidgetKit renders in <600ms.
 *   - Optional daily Gemini micro-brief runs ONLY in `warmCache()` (never on widget render),
 *     respecting all privacy flags.
 */

const ORBIT_CACHE_KEY = 'ORBIT_SNAPSHOT_V2';
const ORBIT_CACHE_TTL_SEC = 2700; // 45 minutes (prevents misses between 15–30 min warmCache runs)
const ORBIT_BRIEF_KEY = 'ORBIT_AI_BRIEF_V2';
const ORBIT_MAX_ALERTS_DAY_KEY = 'ORBIT_ALERT_STAMP_V2';
const ORBIT_SCHEMA_VERSION = '2.0';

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
    let body = {};
    if (e && e.postData && e.postData.contents) {
      try {
        body = JSON.parse(e.postData.contents);
      } catch (parseErr) {
        return jsonOut_({ ok: false, error: 'INVALID_JSON' });
      }
    }

    const props = PropertiesService.getScriptProperties();
    const expectedToken = String(props.getProperty('ORBIT_TOKEN') || '').trim();
    if (!expectedToken || expectedToken.length < 24) {
      return jsonOut_({ ok: false, error: 'BRIDGE_NOT_CONFIGURED' });
    }

    const providedToken = String(body.token || '').trim();
    if (!safeEquals_(providedToken, expectedToken)) {
      return jsonOut_({ ok: false, error: 'UNAUTHORIZED' });
    }

    const action = String(body.action || 'snapshot').toLowerCase();
    if (action === 'ping') {
      return jsonOut_({
        ok: true,
        version: ORBIT_SCHEMA_VERSION,
        ms: Date.now() - started,
        ts: new Date().toISOString()
      });
    }

    const forceFresh = body.force === true;
    const requestedWorld = String(body.world || 'all').toLowerCase();
    const snapshot = getOrbitSnapshot_(props, forceFresh);

    if (action === 'brief') {
      const mask = body.private === true;
      return jsonOut_({
        ok: true,
        version: snapshot.version,
        generatedAt: snapshot.generatedAt,
        cached: snapshot.cached,
        brief: snapshot.brief,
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
        brief: snapshot.brief,
        [requestedWorld]: snapshot[requestedWorld],
        ms: Date.now() - started
      });
    }

    return jsonOut_(Object.assign({ ok: true, ms: Date.now() - started }, snapshot));
  } catch (err) {
    console.error('ORBIT_POST_ERROR ' + safeErrMsg_(err));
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
  // Log ONLY once in editor when intentionally rotating.
  console.log('New ORBIT_TOKEN generated (64 hex chars). Copy it into Scriptable Keychain:');
  console.log(token);
  console.log('After copying, clear the Apps Script execution log view if needed.');
}

/**
 * Validates spreadsheet connections & headers without printing secrets, IDs, or private data.
 */
function verify() {
  const props = PropertiesService.getScriptProperties();
  const tz = getTz_(props);
  const report = {
    tz: tz,
    tokenConfigured: String(props.getProperty('ORBIT_TOKEN') || '').trim().length >= 24,
    aiEnabled: isTrue_(props.getProperty('GEMINI_ENABLED')),
    finora: verifyFinora_(props, tz),
    family: verifyFamily_(props, tz),
    yutori: verifyYutori_(props, tz)
  };
  console.log(JSON.stringify(report, null, 2));
  return report;
}

/**
 * Schedule this on a 15-minute time-driven trigger so iPhone WidgetKit
 * always hits a warm CacheService snapshot (~300ms response instead of 6s cold read).
 * Also refreshes the optional daily AI micro-brief (max 2x/day).
 */
function warmCache() {
  const props = PropertiesService.getScriptProperties();
  const snapshot = buildOrbitSnapshot_(props, true);
  putCachedSnapshot_(snapshot);
  if (isTrue_(props.getProperty('GEMINI_ENABLED'))) {
    maybeRefreshAiBrief_(props, snapshot);
  }
  console.log('Orbit cache warmed: ' + JSON.stringify({
    finoraOk: snapshot.finora.ok,
    familyOk: snapshot.family.ok,
    yutoriOk: snapshot.yutori.ok,
    briefSource: snapshot.brief.source
  }));
}

function evaluateAlerts_(snapshot) {
  const alerts = [];
  if (snapshot.family && snapshot.family.ok && !snapshot.family.hidden) {
    if (snapshot.family.overdueCount > 0) {
      alerts.push('Growing Together: ' + snapshot.family.overdueCount + ' vaccine visit overdue.');
    } else if (typeof snapshot.family.daysUntil === 'number' && snapshot.family.daysUntil <= 3 && snapshot.family.daysUntil >= 0) {
      alerts.push('Growing Together: Care visit in ' + snapshot.family.daysUntil + 'd.');
    }
  } else if (snapshot.family && snapshot.family.ok && snapshot.family.hidden && snapshot.family.overdueCount > 0) {
    alerts.push('Growing Together: An overdue care item needs attention.');
  }
  if (snapshot.finora && snapshot.finora.ok && snapshot.finora.pendingReviewCount >= 3) {
    alerts.push('FINORA: ' + snapshot.finora.pendingReviewCount + ' items need review.');
  }
  if (snapshot.finora && snapshot.finora.ok && !snapshot.finora.hidden && snapshot.finora.paceState === 'over') {
    alerts.push('FINORA: Monthly spending pace is above cap.');
  }
  return alerts;
}

/**
 * Read-only dry-run helper so you can verify alert rules in the editor without sending any push.
 */
function previewAlerts() {
  const props = PropertiesService.getScriptProperties();
  const snapshot = getOrbitSnapshot_(props, true);
  const alerts = evaluateAlerts_(snapshot);
  console.log(alerts.length ? ('Would send: ' + alerts.join(' | ')) : 'No alerts would fire right now.');
  return { count: alerts.length, alerts: alerts };
}

/**
 * Optional daily alert trigger (requires appsscript.ai.json for external_request
 * if sending to an ntfy.sh topic). Keeps widgets calm while urgent reminders push.
 */
function checkAlerts() {
  const props = PropertiesService.getScriptProperties();
  const ntfyUrl = String(props.getProperty('NTFY_TOPIC_URL') || '').trim();
  const snapshot = getOrbitSnapshot_(props, true);
  const tz = snapshot.tz;
  const todayKey = formatDate_(new Date(), tz, 'yyyy-MM-dd');
  if (props.getProperty(ORBIT_MAX_ALERTS_DAY_KEY) === todayKey) return { skipped: true };

  const alerts = evaluateAlerts_(snapshot);

  if (!alerts.length) return { sent: false, count: 0 };
  if (ntfyUrl && /^https:\/\/[^\s]+$/i.test(ntfyUrl)) {
    UrlFetchApp.fetch(ntfyUrl, {
      method: 'post',
      payload: alerts.join('\n'),
      headers: { Title: 'Orbit Daily Check', Priority: 'default' },
      muteHttpExceptions: true
    });
    props.setProperty(ORBIT_MAX_ALERTS_DAY_KEY, todayKey);
    return { sent: true, count: alerts.length };
  }
  console.log('Orbit alerts (set NTFY_TOPIC_URL to push): ' + alerts.join(' | '));
  return { sent: false, count: alerts.length };
}

function formatOrbitBriefText_(snapshot, forcePrivate) {
  const f = snapshot.finora || {};
  const g = snapshot.family || {};
  const y = snapshot.yutori || {};
  const b = snapshot.brief || {};
  const actions = Array.isArray(b.actions) && b.actions.length ? b.actions : buildActionQueue_(f, g, y);

  if (!actions.length) {
    const safePart = (!forcePrivate && f.ok && !f.hidden && f.dailyAllowance !== null)
      ? ('₹' + Math.round(f.dailyAllowance).toLocaleString('en-IN') + '/d safe')
      : (f.ok ? ('FINORA ' + (f.moodLabel || 'on pace')) : '');
    const yPart = y.ok ? (y.completedToday + '/' + y.dailyGoal + ' habits') : '';
    const gPart = g.ok && typeof g.daysUntil === 'number' ? ('Visit in ' + g.daysUntil + 'd') : '';
    return 'All clear — ' + [safePart, yPart, gPart].filter(Boolean).join(' · ');
  }

  const lines = ['Next up (' + actions.length + ' action' + (actions.length === 1 ? '' : 's') + '):'];
  if (y.ok) {
    const rem = Array.isArray(y.remainingActivities) && y.remainingActivities.length ? (' (' + y.remainingActivities.slice(0, 2).join(', ') + ')') : '';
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
      lines.push('• FINORA: ' + (f.pendingReviewCount ? ('Review ' + f.pendingReviewCount + ' txns · ') : '') + f.moodLabel + ' (₹' + Math.round(f.dailyAllowance).toLocaleString('en-IN') + '/d safe' + overStr + ')');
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
    const cached = getCachedSnapshot_();
    if (cached) {
      cached.cached = true;
      return cached;
    }
  }
  const fresh = buildOrbitSnapshot_(props, false);
  putCachedSnapshot_(fresh);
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
  if (allowBriefRead !== false && isTrue_(props.getProperty('GEMINI_ENABLED'))) {
    const stored = readStoredAiBrief_(props, tz, now);
    if (stored) brief = stored;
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

function getCachedSnapshot_() {
  try {
    const raw = CacheService.getScriptCache().get(ORBIT_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function putCachedSnapshot_(snapshot) {
  try {
    const ttl = Math.max(60, Math.min(21600, parseInt(PropertiesService.getScriptProperties().getProperty('CACHE_TTL_SEC') || '', 10) || ORBIT_CACHE_TTL_SEC));
    const text = JSON.stringify(snapshot);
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
    console.warn('ORBIT_WORLD_ERR ' + name + ': ' + safeErrMsg_(err));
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

  // Respect FINORA privacy flag (from Config tab or Script Property override)
  const hideIncomeProp = props.getProperty('FINORA_HIDE_INCOME');
  const cfgHide = readFinoraConfigFlag_(ss, 'PFIS_HIDE_INCOME');
  const hideIncome = hideIncomeProp !== null && hideIncomeProp !== '' ? isTrue_(hideIncomeProp) : cfgHide;

  const monthlyCapOverride = parseNum_(props.getProperty('FINORA_MONTHLY_CAP') || props.getProperty('LIMIT'));
  const unpaidCommitments = Math.max(0, parseNum_(props.getProperty('FINORA_UNPAID_COMMITMENTS')) || 0);
  const excludeIdsRaw = String(props.getProperty('FINORA_EXCLUDE_TXN_IDS') || '').trim();
  const excludeIdSet = {};
  if (excludeIdsRaw) {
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
    safeToSpend: hideIncome ? null : safeToSpend,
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
    burnSeries: burnSeries,
    idealSeries: idealSeries,
    txCount: txInfo.mtdCount,
    hasLiveCurve: txInfo.hasRows
  };
}

function readFinoraConfigFlag_(ss, key) {
  const sheet = ss.getSheetByName('Config');
  if (!sheet || sheet.getLastRow() < 2) return false;
  const rows = sheet.getDataRange().getValues();
  const target = String(key).trim().toLowerCase();
  for (let r = 0; r < rows.length; r++) {
    const k = String(rows[r][0] || '').trim().toLowerCase();
    if (k === target) return isTrue_(rows[r][1]);
  }
  return false;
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

  for (let r = 1; r < values.length; r++) {
    const p = formatPeriod_(cMonth !== -1 ? values[r][cMonth] : null, tz);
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
    return {
      income: cInc !== -1 ? parseNum_(values[r][cInc]) : 0,
      expenses: cExp !== -1 ? parseNum_(values[r][cExp]) : 0,
      budgetIncome: cBudInc !== -1 ? parseNum_(values[r][cBudInc]) : 0,
      budgetExpenses: cBudExp !== -1 && values[r][cBudExp] !== '' ? parseNum_(values[r][cBudExp]) : null,
      topCategory: topCat
    };
  }
  return null;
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
    const rowDateIso = cDate !== -1 ? toIsoDate_(row[cDate], tz) : '';
    const rowPeriod = rowBudPeriod || (rowDateIso ? rowDateIso.slice(0, 7) : '');
    if (rowPeriod !== period) continue;

    if (isExcluded) { bump('flag_' + (flag || revStatus || txnType || 'excluded')); continue; }
    hasAnyRows = true;

    const amtRaw = cAmt !== -1 ? parseNum_(row[cAmt]) : 0;
    if (!amtRaw) continue;

    const catRaw = cCat !== -1 ? String(row[cCat] || '').trim() : '';
    const catKey = catRaw.toLowerCase();
    const merchTxt = String((cMerchClean !== -1 && row[cMerchClean]) || (cMerch !== -1 && row[cMerch]) || '');
    const notesTxt = cNotes !== -1 ? String(row[cNotes] || '') : '';
    const fullTxt = merchTxt + ' ' + notesTxt;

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
    const isCardPay = (cIsCardPay !== -1 && isTrue_(row[cIsCardPay])) || txnType === 'card_payment' || catKey === 'credit card payments';
    if (isCardPay) { bump('card_settlement'); continue; }

    const isInv = (cIsInv !== -1 && isTrue_(row[cIsInv])) || txnType === 'investment' || catKey === 'investment & savings';
    if (isInv) {
      mtdInvestments += (amtRaw < 0 ? Math.abs(amtRaw) : -Math.abs(amtRaw));
      bump('investment');
      continue;
    }

    const hasNegatedTransfer = /\bnot\s+(?:an?\s+)?(?:self|internal|own[\s-]*account)\s*transfer\b/i.test(fullTxt);
    const isSelfTransferText = !hasNegatedTransfer && /\b(self\s*transfer|internal\s*transfer|own\s*account\s*transfer)\b/i.test(fullTxt);
    const isIntTrans = (cIntTrans !== -1 && isTrue_(row[cIntTrans])) ||
      isSelfTransferText ||
      catKey === 'transfers' || catKey === 'transfer' ||
      (txnType === 'transfer' && (!catKey || catKey === 'uncategorized' || catKey === 'transfers' || catKey === 'transfer' || catKey === 'opening balance'));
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
    mtdCount: mtdCount,
    catBreakdown: catSums,
    excludedReasons: excludedReasons
  };
}

/**
 * Redacted editor diagnostic (no merchants, IDs, or personal text).
 * Run `debugFinora` in Apps Script Editor to compare Transaction Log vs Monthly Summary.
 */
function debugFinora() {
  const props = PropertiesService.getScriptProperties();
  const tz = getTz_(props);
  const now = new Date();
  const todayIso = formatDate_(now, tz, 'yyyy-MM-dd');
  const period = todayIso.slice(0, 7);
  const parts = period.split('-');
  const daysInMonth = new Date(Number(parts[0]), Number(parts[1]), 0).getDate() || 30;
  const dayOfMonth = Number(todayIso.slice(8, 10));
  const id = String(props.getProperty('FINORA_SHEET_ID') || props.getProperty('FINORA') || '').trim();
  if (!id) { console.log('Missing FINORA_SHEET_ID'); return; }
  const ss = SpreadsheetApp.openById(id);
  const ms = readFinoraMonthlySummary_(ss, period, tz);
  const exRaw = String(props.getProperty('FINORA_EXCLUDE_TXN_IDS') || '').trim();
  const exSet = {};
  if (exRaw) exRaw.split(/[,;\s]+/).forEach(function (t) { const k = t.trim().toUpperCase(); if (k) exSet[k] = true; });
  const tx = readFinoraTransactions_(ss, period, daysInMonth, dayOfMonth, tz, exSet);
  const res = readFinora_(props, tz, now);
  console.log(JSON.stringify({
    period: period,
    capSource: res.capSource,
    budgetCap: res.budgetCap,
    income: res.income,
    investments: res.investments,
    debtService: res.debtService,
    personalSpent: res.spent,
    passThroughOpen: res.passThroughOpen,
    passThroughCount: res.passThroughCount,
    unpaidCommitted: res.unpaidCommitted,
    safeToSpend: res.safeToSpend,
    dailyAllowance: res.dailyAllowance,
    monthlySummaryExpenses: ms ? (ms.budgetExpenses !== null ? ms.budgetExpenses : ms.expenses) : null,
    txCountIncluded: res.txCount,
    categoryTotals: tx.catBreakdown,
    excludedReasons: tx.excludedReasons,
    pendingReviewCount: tx.pendingReviewCount
  }, null, 2));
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

  const hideProp = props.getProperty('FAMILY_HIDE_PERSONAL');
  const hidePersonal = hideProp !== null && hideProp !== ''
    ? isTrue_(hideProp)
    : isTrue_(appCfg.settings.HIDE_PERSONAL_DATA);

  const childName = hidePersonal ? 'Little one' : String(props.getProperty('CHILD_NAME') || appCfg.settings.CHILD_NAME || 'Little one').trim();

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
    sheetName: String(props.getProperty('CARE_TAB') || 'Immunisation Schedule'),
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
  let latestMemoryTitle = '';
  let daysSinceMemory = null;
  if (!hidePersonal && validMemories.length) {
    const dated = validMemories.map(function (r) {
      return {
        title: String(r['Milestone / Experience'] || '').trim(),
        iso: toIsoDate_(r.Date, effectiveTz)
      };
    }).sort(function (a, b) { return (b.iso || '').localeCompare(a.iso || ''); });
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

  const goalOverride = parseInt(props.getProperty('YUTORI_GOAL') || props.getProperty('GOAL') || '', 10);
  const dailyGoal = goalOverride > 0
    ? goalOverride
    : Math.max(1, Math.min(8, dailyApplicable.length || enabledActivities.length || 5));

  // Build 14-day window (oldest -> today) for honest 7-day wave + week-over-week momentum & streak
  const windowKeys = [];
  const windowDone = {};
  for (let offset = 13; offset >= 0; offset--) {
    const d = new Date(now.getTime() - offset * 86400000);
    const k = formatDate_(d, effectiveTz, 'yyyy-MM-dd');
    windowKeys.push(k);
    windowDone[k] = {};
  }
  const dayKeys = windowKeys.slice(-7);

  // Raw_Events — mirrors acceptedActivityEvents_ rules!
  const rawRows = fetchHeaderRows_(ss, 'Raw_Events', 1, 2);
  let missedToday = 0;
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
    // Ignore non-habit events (e.g. HOUSEHOLD_EXPENSE like LPG refills!)
    if (evType && evType.indexOf('ACTIVITY_') !== 0 && evType.indexOf('HEALTH_') !== 0 && !enabledSet[actId]) {
      return;
    }
    if (Object.keys(enabledSet).length && !enabledSet[actId]) return;
    if (evType === 'ACTIVITY_MISSED') {
      if (day === todayIso) missedToday++;
      return;
    }
    windowDone[day][actId] = true;
  });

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

  const series14 = windowKeys.map(function (k) { return Object.keys(windowDone[k]).length; });
  const prev7Sum = series14.slice(0, 7).reduce(function (s, n) { return s + n; }, 0);
  const rhythm7d = series14.slice(-7);
  const curr7Sum = rhythm7d.reduce(function (s, n) { return s + n; }, 0);
  const deltaVsPrevWeek = curr7Sum - prev7Sum;
  const completedToday = rhythm7d[rhythm7d.length - 1] || 0;
  const activeDays7d = rhythm7d.filter(function (n) { return n > 0; }).length;

  // Honest streak: count consecutive active days ending today (or yesterday if today is still quiet)
  let streakDays = 0;
  const startIdx = series14[series14.length - 1] > 0 ? series14.length - 1 : series14.length - 2;
  for (let i = startIdx; i >= 0; i--) {
    if (series14[i] > 0) streakDays++;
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
  taskRows.forEach(function (r) {
    if (!r.task_id) return;
    if (String(r.status || '').trim().toUpperCase() !== 'OPEN') return;
    openTasks++;
    const d = r.local_date ? toIsoDate_(r.local_date, effectiveTz) : '';
    if (!d || d <= todayIso) {
      dueTodayTasks++;
      const tTitle = String(r.title || '').trim();
      if (tTitle && dueTaskTitles.length < 3) dueTaskTitles.push(wordEllipsis_(tTitle, 34));
    }
  });

  // Today's Health_Daily_Metrics quick telemetry (sleep & water)
  let sleepToday = null;
  let waterToday = null;
  hdmRows.forEach(function (r) {
    if (toIsoDate_(r.local_date, effectiveTz) !== todayIso) return;
    if (r.sleep_hours !== '' && r.sleep_hours != null && Number.isFinite(Number(r.sleep_hours))) sleepToday = Number(r.sleep_hours);
    if (r.water_litres !== '' && r.water_litres != null && Number.isFinite(Number(r.water_litres))) waterToday = Number(r.water_litres);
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
  const remainingActivities = remainingPool
    .slice()
    .sort(function (a, b) { return scoreAct(a) - scoreAct(b); })
    .map(function (a) { return a.name; })
    .slice(0, 4);

  return {
    ok: true,
    completedToday: completedToday,
    dailyGoal: dailyGoal,
    missedToday: missedToday,
    remainingActivities: remainingActivities,
    sleepToday: sleepToday,
    waterToday: waterToday,
    openTasks: openTasks,
    dueTodayTasks: dueTodayTasks,
    dueTaskTitles: dueTaskTitles,
    activeDays7d: activeDays7d,
    streakDays: streakDays,
    deltaVsPrevWeek: deltaVsPrevWeek,
    todayState: todayState,
    rhythm7d: rhythm7d,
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
    ? (actions.length + ' action' + (actions.length === 1 ? '' : 's') + ' need attention')
    : 'All clear — calm orbit today.';

  return {
    source: 'rules',
    greeting: greeting,
    headline: headline.slice(0, 60),
    actions: actions,
    generatedAt: now.toISOString()
  };
}

function readStoredAiBrief_(props, tz, now) {
  try {
    const raw = props.getProperty(ORBIT_BRIEF_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    const todayIso = formatDate_(now, tz, 'yyyy-MM-dd');
    if (obj && obj.day === todayIso && obj.headline) {
      return {
        source: 'gemini',
        greeting: obj.greeting || buildDeterministicBrief_(null, null, null, tz, now).greeting,
        headline: String(obj.headline).slice(0, 60),
        generatedAt: obj.generatedAt || now.toISOString()
      };
    }
  } catch (e) {}
  return null;
}

/**
 * Runs at most twice per day inside warmCache() (morning & evening slots).
 * Never sends data from redacted/hidden domains to Gemini.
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
    if (existing && existing.slotId === slotId) return false;
  } catch (e) {}

  // Privacy-safe redacted summary for Gemini — never send names, IDs, or hidden amounts!
  const contextParts = [];
  if (snapshot.finora && snapshot.finora.ok) {
    contextParts.push(
      snapshot.finora.hidden
        ? 'FINORA: pace=' + snapshot.finora.paceState + ', pendingReview=' + snapshot.finora.pendingReviewCount
        : 'FINORA: pace=' + snapshot.finora.paceState + ', used=' + snapshot.finora.usedPct + '%, daysLeft=' + snapshot.finora.daysLeft + ', pendingReview=' + snapshot.finora.pendingReviewCount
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
    contextParts.push(
      'YUTORI: done=' + snapshot.yutori.completedToday + '/' + snapshot.yutori.dailyGoal + ', activeDays7d=' + snapshot.yutori.activeDays7d + ', openTasks=' + snapshot.yutori.dueTodayTasks
    );
  }
  if (!contextParts.length) return false;

  const model = String(props.getProperty('GEMINI_MODEL') || 'gemini-2.5-flash').trim();
  if (!/^[a-zA-Z0-9_.-]+$/.test(model)) return false;

  const prompt = [
    'Write ONE calm, grounded sentence (max 50 characters, no quotes, no emoji, no invented numbers, no medical advice) prioritizing today across these three personal trackers.',
    'Time slot: ' + (slot === 'AM' ? 'Morning' : 'Evening'),
    contextParts.join(' | ')
  ].join('\n');

  try {
    const resp = UrlFetchApp.fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
      {
        method: 'post',
        contentType: 'application/json',
        headers: { 'x-goog-api-key': apiKey },
        payload: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 40 }
        }),
        muteHttpExceptions: true
      }
    );
    if (resp.getResponseCode() !== 200) return false;
    const data = JSON.parse(resp.getContentText());
    const rawText = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text) || '';
    const line = String(rawText).replace(/[\r\n"']+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!line) return false;

    const greeting = Number(formatDate_(now, tz, 'H')) < 12 ? 'Good morning' : Number(formatDate_(now, tz, 'H')) < 17 ? 'Good afternoon' : 'Good evening';
    const record = { slotId: slotId, day: todayIso, greeting: greeting, headline: line, generatedAt: now.toISOString() };
    props.setProperty(ORBIT_BRIEF_KEY, JSON.stringify(record));
    snapshot.brief = { source: 'gemini', greeting: greeting, headline: line, generatedAt: record.generatedAt };
    putCachedSnapshot_(snapshot);
    return true;
  } catch (e) {
    console.warn('ORBIT_AI_BRIEF_ERR: ' + safeErrMsg_(e));
    return false;
  }
}

// ============================================================================
// Pure Utility Helpers
// ============================================================================

function getTz_(props) {
  return String(props.getProperty('TZ') || 'Asia/Kolkata').trim() || 'Asia/Kolkata';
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
  const headers = sheet.getRange(hRow, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const data = sheet.getRange(dRow, 1, lastRow - dRow + 1, lastCol).getValues();
  return data.map(function (row) {
    const obj = {};
    headers.forEach(function (h, i) {
      if (h) obj[h] = row[i];
    });
    return obj;
  });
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

function safeErrMsg_(err) {
  return String(err && err.message || err || 'unknown').slice(0, 140);
}
