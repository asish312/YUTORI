// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-green; icon-glyph: dot-circle;

/**
 * Orbit v4.0 — Final OLED Obsidian Black Decision Tools for iOS (Scriptable)
 *
 * True OLED pitch-black smoked glass (#000000) with razor-thin 1px hairlines
 * and surgically crisp data-encoded glows (zero muddy washes, zero noise):
 *   - FINORA (Medium/Small)     → Safe/day hero + gap-shaded burn-down + delta pill
 *   - GrowingTogether (Small)   → Segmented dose bar + tinted due pill + prep state
 *   - YUTORI (Small)            → Time-aware hero flip + rich sky + 5-segment bar
 *   - Orbit · Next Up (Medium)  → Tinted left-accent action rows (◐ / ♡ / ☼)
 *
 * Parameters (Edit Widget → Parameter):
 *   finora | family | yutori | brief
 *   Append :private to mask ₹ amounts, child name/age & clinic details
 *   Append :amounts on Lock Screen ONLY if you explicitly want ₹ visible
 *   refresh             Silent background cache refresh (iOS Shortcuts)
 *   brief-text          Action-first text summary for Morning/Evening Shortcuts
 *   brief-text:private  Masked action-first text summary
 */

const SCHEMA_VERSION = '4.0';
const CACHE_FILENAME = 'orbit-v2-cache.json';
const WIDGET_TIMEOUT_SEC = 10;
const APP_TIMEOUT_SEC = 30;
const REFRESH_MINUTES = 30;
const SOFT_STALE_MINUTES = 12;

const KEYS = {
  url: 'orbit.v2.url',
  token: 'orbit.v2.token',
  finoraUrl: 'orbit.v2.finoraUrl',
  familyUrl: 'orbit.v2.familyUrl',
  yutoriUrl: 'orbit.v2.yutoriUrl',
  privateMode: 'orbit.v2.privateMode'
};

const PALETTE = {
  mint: '#4FF7D2',
  amber: '#FFBE6B',
  coral: '#FF8585',
  lavender: '#D4C4FF',
  gold: '#FFD07A',
  cyan: '#6CE0FF',
  textPrimary: '#F8FAFC',
  textSecondary: '#C4D0DF',
  textMuted: '#8B9CB3',
  hairline: '#FFFFFF'
};

// True OLED Obsidian Black palettes — #000000 pixels off, crisp surgical accents floating on smoked glass
function finoraTheme(paceState) {
  if (paceState === 'over') {
    return { stops: ['#060304', '#020102', '#000000'], accent: '#FF6B7A', aura: '#E03E55', particle: '#FF9EA8', kind: 'ember' };
  }
  if (paceState === 'watch') {
    return { stops: ['#060503', '#020201', '#000000'], accent: '#FFBA52', aura: '#E6932E', particle: '#FFD694', kind: 'spark' };
  }
  if (paceState === 'review') {
    return { stops: ['#040407', '#010103', '#000000'], accent: '#FFBA52', aura: '#8B7AE8', particle: '#DDD4FF', kind: 'mote' };
  }
  return { stops: ['#030607', '#010304', '#000000'], accent: '#34F5C5', aura: '#18C99E', particle: '#9BFFE6', kind: 'mote' };
}

function familyTheme(careSeason, prepStatus) {
  if (careSeason === 'beacon') {
    return { stops: ['#060304', '#020102', '#000000'], accent: '#FF7582', aura: '#D94563', particle: '#FFB8C0', ripples: true };
  }
  if (prepStatus === 'visit_day') {
    return { stops: ['#030605', '#010302', '#000000'], accent: '#5EF0BA', aura: '#E5BC5E', particle: '#C2FFE7', ripples: false };
  }
  if (careSeason === 'horizon') {
    return { stops: ['#050406', '#020103', '#000000'], accent: '#FFC46B', aura: '#C98548', particle: '#FFE1B0', ripples: false };
  }
  if (careSeason === 'celebrate') {
    return { stops: ['#030507', '#010203', '#000000'], accent: '#4FF7D2', aura: '#6E9CFF', particle: '#C2FFF2', ripples: false };
  }
  return { stops: ['#040307', '#020103', '#000000'], accent: '#C9BAFF', aura: '#7D68E8', particle: '#E8E0FF', ripples: false };
}

function yutoriTheme(hr, todayState) {
  let theme = { stops: ['#030506', '#010203', '#000000'], glow: '#4EA8A8', orb: '#F3E7C6', accent: '#FFD175', aurora: false, mode: 'night' };
  if (hr >= 5 && hr < 11) {
    theme = { stops: ['#040507', '#010203', '#000000'], glow: '#D99E72', orb: '#FCE0A6', accent: '#FFD175', aurora: false, mode: 'morning' };
  } else if (hr >= 11 && hr < 18) {
    theme = { stops: ['#030506', '#010203', '#000000'], glow: '#40C4AC', orb: '#FEE8AA', accent: '#34F5C5', aurora: false, mode: 'day' };
  } else if (hr >= 18 && hr < 20) {
    theme = { stops: ['#050306', '#020103', '#000000'], glow: '#C98A9E', orb: '#F6C296', accent: '#FFD175', aurora: false, mode: 'dusk' };
  }
  if (todayState === 'complete') {
    theme.stops = ['#020606', '#010303', '#000000'];
    theme.aurora = true;
    theme.accent = '#34F5C5';
    theme.glow = '#34F5C5';
  }
  return theme;
}

function getMoonPhase(date) {
  const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
  const synodic = 29.530588853 * 86400000;
  return (((date.getTime() - ref) % synodic) + synodic) % synodic / synodic;
}

function timeLeftTodayLabel(now) {
  const minsTotal = (23 - now.getHours()) * 60 + (59 - now.getMinutes());
  const h = Math.floor(Math.max(0, minsTotal) / 60);
  const m = Math.max(0, minsTotal) % 60;
  return h > 0 ? (h + 'h ' + m + 'm left') : (m + 'm left');
}

// Internally consistent demo payload
function demoSnapshot() {
  const now = new Date();
  const daysInMonth = 31;
  const dayOfMonth = 18;
  const daysLeft = daysInMonth - dayOfMonth + 1;
  const cap = 69000;
  const spent = 38550;
  const unpaid = 5600;
  const safe = cap - spent - unpaid;
  const usedPct = Math.round(((spent + unpaid) / cap) * 100);
  const remainingPct = 100 - usedPct;
  const expectedPct = Math.round((dayOfMonth / daysInMonth) * 100);
  const expectedRemainingPct = 100 - expectedPct;
  const dailyAllowance = Math.round(safe / daysLeft);
  const avgDailySpend = Math.round(spent / dayOfMonth);
  const projectedMonthEnd = Math.round((spent / dayOfMonth) * daysInMonth + unpaid);
  const projectedDelta = cap - projectedMonthEnd;

  const dailyOut = [0, 12000, 1400, 650, 2100, 900, 1800, 3200, 750, 1600, 2400, 1100, 850, 2900, 1500, 1300, 2200, 1100, 800];
  const burn = [];
  const ideal = [];
  let cum = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    ideal.push(Math.round(cap * (1 - d / daysInMonth)));
    if (d <= dayOfMonth) { cum += dailyOut[d] || 0; burn.push(Math.round(cap - cum)); }
    else burn.push(null);
  }

  return {
    ok: true,
    demo: true,
    version: SCHEMA_VERSION,
    generatedAt: now.toISOString(),
    tz: 'Asia/Kolkata',
    finora: {
      ok: true, hidden: false, period: '2026-12', monthLabel: 'December',
      daysInMonth, dayOfMonth, daysLeft, budgetCap: cap, spent, unpaidCommitted: unpaid,
      safeToSpend: safe, usedPct, remainingPct, expectedPct, expectedRemainingPct,
      burnDeltaPct: expectedPct - usedPct, avgDailySpend, projectedMonthEnd, projectedDelta,
      dailyAllowance, paceState: 'watch', moodLabel: 'Tight', pendingReviewCount: 2,
      unreviewedIncludedInSpent: true, topCategory: { name: 'Dining', amount: 6420, sharePct: 17 },
      burnSeries: burn, idealSeries: ideal
    },
    family: {
      ok: true, hidden: false, childName: 'Aria', ageLabel: '6 weeks old', ageShort: '6w',
      statusTone: 'soon', careSeason: 'horizon', prepStatus: 'prep',
      prepAction: 'Prep: Book slot · Pack file', totalVaccines: 14, doneVaccines: 3, pctDone: 21,
      overdueCount: 0, nextTitle: 'Pentavalent-1 +2', nextDateIso: '2026-12-29',
      nextDateShort: '29 Dec', nextDayShort: 'Tue 29 Dec', daysUntil: 3,
      timelineOverdue: 0, memoryCount: 12, latestMemoryTitle: 'First Big Smile'
    },
    yutori: {
      ok: true, completedToday: 3, dailyGoal: 5, missedToday: 1,
      remainingActivities: ['Water', 'Read'], openTasks: 2, dueTodayTasks: 1,
      dueTaskTitles: ['Log dinner walk'], activeDays7d: 6, streakDays: 6,
      todayState: 'flowing', rhythm7d: [2, 4, 3, 5, 1, 4, 3]
    },
    brief: {
      source: 'rules', greeting: greetingForHour(now.getHours()),
      headline: '3 actions need attention',
      actions: [
        { world: 'YUTORI', urgency: 'high', text: 'Due tonight: Water, Read' },
        { world: 'FINORA', urgency: 'normal', text: 'Review 2 uncategorized txns (Dining)' },
        { world: 'GROWING', urgency: 'normal', text: 'Tue 29 Dec vaccine — book slot & pack file' }
      ],
      generatedAt: now.toISOString()
    }
  };
}

// ============================================================================
// Entry Point
// ============================================================================

async function main() {
  const parsed = parseParam(args.widgetParameter);

  if (parsed.world === 'refresh') {
    const res = await fetchSnapshot(true);
    if (config.runsInApp) {
      await notifySimple(res.ok ? 'Orbit Refreshed' : 'Refresh Failed', res.ok ? ('Updated in ' + res.ms + 'ms.') : (res.error || 'Using cache.'));
    } else if (typeof Script !== 'undefined' && Script.setShortcutOutput) {
      Script.setShortcutOutput(JSON.stringify({ ok: res.ok, cached: Boolean(res.cached), ms: res.ms || 0 }));
    }
    Script.complete();
    return;
  }

  if (parsed.world === 'brief-text') {
    const state = await loadSnapshotForWidget(true);
    const text = formatBriefText(state.snapshot, Boolean(parsed.forcePrivate || getGlobalPrivate()));
    if (config.runsInApp) await notifySimple('Orbit · Next Up', text);
    else if (typeof Script !== 'undefined' && Script.setShortcutOutput) Script.setShortcutOutput(text);
    Script.complete();
    return;
  }

  if (config.runsInWidget) {
    const state = await loadSnapshotForWidget(false);
    Script.setWidget(buildWidget(parsed.world, config.widgetFamily || 'medium', state, parsed.forcePrivate, parsed.showAmounts));
    Script.complete();
    return;
  }

  await showStudioMenu();
  Script.complete();
}

function parseParam(raw) {
  const parts = String(raw || '').toLowerCase().split(':').map(function (s) { return s.trim(); }).filter(Boolean);
  const first = parts[0] || 'finora';
  const valid = ['finora', 'family', 'yutori', 'brief', 'refresh', 'brief-text'];
  return {
    world: valid.indexOf(first) !== -1 ? first : 'finora',
    forcePrivate: parts.indexOf('private') !== -1 || parts.indexOf('mask') !== -1,
    showAmounts: parts.indexOf('amounts') !== -1
  };
}

// ============================================================================
// Data Loading & Stale-While-Revalidate Cache
// ============================================================================

function getStore() {
  try {
    const icloud = FileManager.iCloud();
    return { fm: icloud, path: icloud.joinPath(icloud.documentsDirectory(), CACHE_FILENAME), isCloud: true };
  } catch (e) {
    const local = FileManager.local();
    return { fm: local, path: local.joinPath(local.documentsDirectory(), CACHE_FILENAME), isCloud: false };
  }
}

function readCache() {
  try {
    const store = getStore();
    if (!store.fm.fileExists(store.path)) return null;
    if (store.isCloud && !store.fm.isFileDownloaded(store.path)) return null;
    const raw = store.fm.readString(store.path);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

function writeCache(snapshot) {
  try { const store = getStore(); store.fm.writeString(store.path, JSON.stringify(snapshot)); } catch (e) {}
}

function isConfigured() {
  return Keychain.contains(KEYS.url) && Keychain.contains(KEYS.token) &&
    String(Keychain.get(KEYS.url) || '').trim().length > 10 &&
    String(Keychain.get(KEYS.token) || '').trim().length >= 24;
}

function getKey(k) { return Keychain.contains(k) ? String(Keychain.get(k) || '').trim() : ''; }
function getGlobalPrivate() { return getKey(KEYS.privateMode) === 'true'; }
function cacheAgeMinutes(snap) {
  if (!snap || !snap.generatedAt) return Infinity;
  const t = Date.parse(snap.generatedAt);
  return Number.isFinite(t) ? Math.max(0, (Date.now() - t) / 60000) : Infinity;
}

async function postBridge(payload, timeoutSec) {
  const url = getKey(KEYS.url);
  const req = new Request(url);
  req.method = 'POST';
  req.timeoutInterval = timeoutSec || WIDGET_TIMEOUT_SEC;
  req.headers = { 'Content-Type': 'application/json' };
  req.body = JSON.stringify(Object.assign({}, payload, { token: getKey(KEYS.token) }));

  const started = Date.now();
  try {
    const raw = await req.loadString();
    const ms = Date.now() - started;
    const status = (req.response && req.response.statusCode) || 0;
    const trimmed = String(raw || '').trim();
    if (!trimmed) {
      return { ok: false, error: 'EMPTY_RESPONSE (HTTP ' + status + ')', ms, status };
    }
    if (/^<!doctype|^<html/i.test(trimmed)) {
      return {
        ok: false,
        error: 'HTML_RESPONSE (HTTP ' + status + ') — Check Web App access is "Anyone" and URL ends in /exec',
        ms,
        status
      };
    }
    let data = null;
    try {
      data = JSON.parse(trimmed);
    } catch (parseErr) {
      return { ok: false, error: 'INVALID_JSON (HTTP ' + status + '): ' + trimmed.slice(0, 60), ms, status };
    }
    if (!data || data.ok !== true) {
      return { ok: false, error: (data && data.error) || ('BRIDGE_ERROR (HTTP ' + status + ')'), ms, status };
    }
    return { ok: true, data, ms, status };
  } catch (e) {
    const ms = Date.now() - started;
    const msg = String((e && e.message) || e || 'Unknown error').slice(0, 120);
    return { ok: false, error: 'REQUEST_ERROR (' + ms + 'ms): ' + msg, ms };
  }
}

async function fetchSnapshot(forceServer, opts) {
  if (!isConfigured()) return { ok: false, error: 'NOT_CONFIGURED', snapshot: demoSnapshot() };
  const timeoutSec = (opts && opts.timeoutSec) || (config.runsInWidget ? WIDGET_TIMEOUT_SEC : APP_TIMEOUT_SEC);
  const res = await postBridge({ action: 'snapshot', world: 'all', force: Boolean(forceServer) }, timeoutSec);
  if (!res.ok) return res;
  const data = res.data;
  data.fetchedAt = new Date().toISOString();
  data.fetchMs = res.ms;
  data.demo = false;
  writeCache(data);
  return { ok: true, snapshot: data, ms: res.ms, cached: Boolean(data.cached) };
}

async function loadSnapshotForWidget(force) {
  const cached = readCache();
  if (!isConfigured()) return { snapshot: demoSnapshot(), freshness: 'demo', ageMin: 0 };
  const age = cacheAgeMinutes(cached);
  if (!force && cached && age < SOFT_STALE_MINUTES) return { snapshot: cached, freshness: 'live', ageMin: age };
  const res = await fetchSnapshot(force);
  if (res.ok && res.snapshot) return { snapshot: res.snapshot, freshness: 'live', ageMin: cacheAgeMinutes(res.snapshot) };
  if (cached) return { snapshot: cached, freshness: 'stale', ageMin: age, lastError: res.error };
  return { snapshot: demoSnapshot(), freshness: 'offline', ageMin: 0, lastError: res.error };
}

// ============================================================================
// Widget Router
// ============================================================================

function buildWidget(world, family, state, forcePrivate, showAmounts) {
  const snap = state.snapshot || demoSnapshot();
  const isPrivate = Boolean(forcePrivate || getGlobalPrivate());
  const w = new ListWidget();
  w.refreshAfterDate = new Date(Date.now() + REFRESH_MINUTES * 60000);

  const targetUrl = world === 'finora' ? getKey(KEYS.finoraUrl)
    : world === 'family' ? getKey(KEYS.familyUrl)
      : world === 'yutori' ? getKey(KEYS.yutoriUrl)
        : (getKey(KEYS.yutoriUrl) || getKey(KEYS.finoraUrl) || getKey(KEYS.familyUrl));
  if (targetUrl && /^https:\/\//i.test(targetUrl)) w.url = targetUrl;

  const lockHide = !showAmounts || isPrivate;
  if (family === 'accessoryInline') return buildInlineAccessory(w, world, snap, lockHide);
  if (family === 'accessoryCircular') return buildCircularAccessory(w, world, snap, lockHide);
  if (family === 'accessoryRectangular') return buildRectAccessory(w, world, snap, lockHide);

  if (world === 'finora') return family === 'small' ? buildFinoraSmall(w, snap, state, isPrivate) : buildFinoraMedium(w, snap, state, isPrivate);
  if (world === 'family') return family === 'medium' ? buildFamilyMedium(w, snap, state, isPrivate) : buildFamilySmall(w, snap, state, isPrivate);
  if (world === 'yutori') return family === 'medium' ? buildYutoriMedium(w, snap, state, isPrivate) : buildYutoriSmall(w, snap, state, isPrivate);
  return buildNextUpMedium(w, snap, state, isPrivate);
}

// ============================================================================
// 1. FINORA — Rich Ocean/Copper/Crimson + Gap-Shaded Burn-Down + Delta Pill
// ============================================================================

function buildFinoraMedium(w, snap, state, isPrivate) {
  const f = snap.finora || {};
  const hide = isPrivate || f.hidden || f.safeToSpend === null;
  const theme = finoraTheme(f.paceState || 'calm');
  const remPct = typeof f.remainingPct === 'number' ? f.remainingPct : Math.max(0, 100 - (f.usedPct || 0));
  const expRemPct = typeof f.expectedRemainingPct === 'number' ? f.expectedRemainingPct : Math.max(0, 100 - (f.expectedPct || 50));
  const isMonthEnd = typeof f.daysLeft === 'number' && f.daysLeft <= 3;

  w.setPadding(14, 16, 13, 16);
  w.backgroundImage = renderFinoraCanvas(680, 316, f, theme, hide, false);

  const top = w.addStack();
  top.centerAlignContent();
  addLabel(top, '✦ FINORA', theme.accent, 10, true);
  if (f.pendingReviewCount > 0) {
    top.addSpacer(7);
    addPill(top, f.pendingReviewCount + ' unreviewed', PALETTE.amber);
  } else if (!hide && f.passThroughOpen > 0) {
    top.addSpacer(7);
    addPill(top, formatInrCompact(f.passThroughOpen) + ' owed', PALETTE.lavender);
  }
  top.addSpacer();
  if (!hide && typeof f.burnDeltaPct === 'number') {
    const dStr = (f.burnDeltaPct >= 0 ? '+' : '') + f.burnDeltaPct + '%';
    addPill(top, dStr, f.burnDeltaPct >= 0 ? PALETTE.mint : theme.accent);
    top.addSpacer(6);
  }
  addLabel(top, f.moodLabel || 'On pace', theme.accent, 10, true);
  top.addSpacer(6);
  addFreshnessDot(top, state.freshness, theme.accent);

  w.addSpacer(9);

  const body = w.addStack();
  const left = body.addStack();
  left.layoutVertically();
  left.size = new Size(192, 0);

  const heroRow = left.addStack();
  heroRow.bottomAlignContent();
  const hero = heroRow.addText(hide ? (f.moodLabel || 'On pace') : formatInr(f.dailyAllowance));
  hero.font = Font.boldSystemFont(hide ? 23 : 28);
  hero.textColor = hex(PALETTE.textPrimary, 1);
  hero.minimumScaleFactor = 0.72;
  hero.lineLimit = 1;
  if (!hide) {
    heroRow.addSpacer(5);
    const unit = heroRow.addText('safe/day');
    unit.font = Font.semiboldSystemFont(10.5);
    unit.textColor = hex(theme.accent, 0.96);
  }

  left.addSpacer(3);
  const sub = left.addText(
    hide
      ? (remPct + '% left · ' + (f.daysLeft || 0) + 'd left')
      : (isMonthEnd && typeof f.projectedDelta === 'number'
        ? ('Spent ' + formatInrCompact(f.spent) + ' · ' + formatInrCompact(f.budgetCap) + ' cap')
        : (formatInr(f.safeToSpend) + ' left · ' + (f.daysLeft || 0) + 'd'))
  );
  sub.font = Font.semiboldSystemFont(10);
  sub.textColor = hex(PALETTE.textPrimary, 0.90);
  sub.lineLimit = 1;
  sub.minimumScaleFactor = 0.8;

  if (!hide && typeof f.projectedDelta === 'number') {
    left.addSpacer(2);
    const projAbs = formatInrCompact(Math.abs(f.projectedDelta));
    const burnText = f.avgDailySpend ? ('Burn ' + formatInrCompact(f.avgDailySpend) + '/d · ') : '';
    const thirdLine = (f.passThroughOpen > 0 && f.pendingReviewCount > 0)
      ? (burnText + formatInrCompact(f.passThroughOpen) + ' pass-thru')
      : (burnText + projAbs + (f.projectedDelta >= 0 ? ' proj. left' : ' proj. over'));
    const pt = left.addText(thirdLine);
    pt.font = Font.mediumSystemFont(9.4);
    pt.textColor = hex(f.projectedDelta >= 0 ? PALETTE.mint : theme.accent, 0.96);
    pt.lineLimit = 1;
    pt.minimumScaleFactor = 0.8;
  }

  body.addSpacer();
  w.addSpacer();

  // Bottom line gives the true composition picture (Top category, or Income / SIP / EMI if clean)
  const topCat = (!hide && f.topCategory && f.topCategory.name)
    ? (' · Top: ' + f.topCategory.name + (f.topCategory.sharePct ? (' ' + f.topCategory.sharePct + '%') : ''))
    : '';
  const fl = w.addText(remPct + '% left (' + expRemPct + '% exp)' + topCat);
  fl.font = Font.mediumSystemFont(9.6);
  fl.textColor = hex(PALETTE.textSecondary, 0.94);
  fl.lineLimit = 1;
  w.addSpacer(10);
  return w;
}

function buildFinoraSmall(w, snap, state, isPrivate) {
  const f = snap.finora || {};
  const hide = isPrivate || f.hidden || f.safeToSpend === null;
  const theme = finoraTheme(f.paceState || 'calm');
  const remPct = typeof f.remainingPct === 'number' ? f.remainingPct : Math.max(0, 100 - (f.usedPct || 0));

  w.setPadding(13, 14, 13, 14);
  w.backgroundImage = renderFinoraCanvas(340, 340, f, theme, hide, true);

  const top = w.addStack();
  top.centerAlignContent();
  addLabel(top, '✦ FINORA', theme.accent, 9.2, true);
  top.addSpacer();
  addFreshnessDot(top, state.freshness, theme.accent);

  w.addSpacer(10);
  addLabel(w, hide ? 'Remaining' : 'Safe today', PALETTE.textSecondary, 9.8, false);
  const hero = w.addText(hide ? (remPct + '% left') : formatInrCompact(f.dailyAllowance));
  hero.font = Font.boldSystemFont(hide ? 21 : 26);
  hero.textColor = hex(PALETTE.textPrimary, 1);
  hero.minimumScaleFactor = 0.72;
  hero.lineLimit = 1;

  const sub = w.addText(hide ? (f.moodLabel || 'On pace') : (remPct + '% left · ' + (f.daysLeft || 0) + 'd'));
  sub.font = Font.semiboldSystemFont(9.8);
  sub.textColor = hex(theme.accent, 0.96);

  w.addSpacer();
  if (f.pendingReviewCount > 0) addLabel(w, f.pendingReviewCount + ' unreviewed', PALETTE.amber, 9.2, true);
  else if (!hide && typeof f.projectedDelta === 'number' && f.projectedDelta < 0) addLabel(w, formatInrCompact(Math.abs(f.projectedDelta)) + ' proj. over', theme.accent, 9.2, true);
  w.addSpacer(12);
  return w;
}

function renderFinoraCanvas(W, H, f, theme, hide, isSmall) {
  const dc = makeCanvas(W, H);
  fillRichGradient(dc, W, H, theme.stops);
  drawGlow(dc, W * 0.84, H * 0.24, W * 0.34, theme.aura, 0.16);

  const pCount = theme.kind === 'ember' ? 16 : 11;
  for (let i = 0; i < pCount; i++) {
    const px = W * (0.48 + pseudoRand(i * 37 + 11) * 0.48);
    const py = H * (0.14 + pseudoRand(i * 19 + 3) * 0.68);
    const pr = 1.4 + pseudoRand(i * 13 + 5) * 1.8;
    drawCircle(dc, px, py, pr * 2.4, hex(theme.particle, 0.11));
    drawCircle(dc, px, py, pr, hex(theme.particle, 0.30));
  }

  // Gap-shaded burn-down curve (emerald above ideal, amber/coral below ideal!)
  const burn = Array.isArray(f.burnSeries) ? f.burnSeries : [];
  if (!hide && burn.length > 1 && !isSmall) {
    const x0 = W * 0.54;
    const x1 = W * 0.952;
    const y0 = H * 0.25;
    const y1 = H * 0.72;
    const maxVal = Math.max(f.budgetCap || 1, 1);
    const pxOf = function (i) { return x0 + (x1 - x0) * (i / (burn.length - 1)); };
    const pyOf = function (v) { return y1 - (y1 - y0) * (Math.max(0, Math.min(maxVal, v)) / maxVal); };

    dc.setStrokeColor(hex('#FFFFFF', 0.08));
    dc.setLineWidth(1);
    for (let g = 0; g <= 2; g++) {
      const gy = y0 + (y1 - y0) * (g / 2);
      const gp = new Path(); gp.move(new Point(x0, gy)); gp.addLine(new Point(x1, gy));
      dc.addPath(gp); dc.strokePath();
    }

    // Gap fill segments between actual curve and ideal linear pace
    for (let i = 0; i < burn.length - 1; i++) {
      if (burn[i] === null || burn[i + 1] === null || burn[i] === undefined || burn[i + 1] === undefined) continue;
      const idealA = maxVal * (1 - i / (burn.length - 1));
      const idealB = maxVal * (1 - (i + 1) / (burn.length - 1));
      const ahead = ((burn[i] + burn[i + 1]) / 2) >= ((idealA + idealB) / 2);
      const gp = new Path();
      gp.move(new Point(pxOf(i), pyOf(idealA)));
      gp.addLine(new Point(pxOf(i + 1), pyOf(idealB)));
      gp.addLine(new Point(pxOf(i + 1), pyOf(burn[i + 1])));
      gp.addLine(new Point(pxOf(i), pyOf(burn[i])));
      gp.closeSubpath();
      dc.addPath(gp);
      dc.setFillColor(hex(ahead ? PALETTE.mint : theme.accent, ahead ? 0.16 : 0.24));
      dc.fillPath();
    }

    // Dashed ideal pace line
    dc.setStrokeColor(hex('#FFFFFF', 0.42));
    dc.setLineWidth(1.8);
    for (let s = 0; s < 16; s += 2) {
      const tA = s / 16; const tB = Math.min(1, (s + 1) / 16);
      const dp = new Path();
      dp.move(new Point(x0 + (x1 - x0) * tA, y0 + (y1 - y0) * tA));
      dp.addLine(new Point(x0 + (x1 - x0) * tB, y0 + (y1 - y0) * tB));
      dc.addPath(dp); dc.strokePath();
    }

    const pts = [];
    for (let i = 0; i < burn.length; i++) {
      if (burn[i] !== null && burn[i] !== undefined) pts.push(new Point(pxOf(i), pyOf(burn[i])));
    }
    if (pts.length >= 2) {
      const line = new Path();
      line.move(pts[0]);
      for (let i = 1; i < pts.length; i++) line.addLine(pts[i]);
      dc.addPath(line); dc.setStrokeColor(hex(theme.accent, 0.36)); dc.setLineWidth(7); dc.strokePath();
      dc.addPath(line); dc.setStrokeColor(hex(theme.accent, 1)); dc.setLineWidth(3); dc.strokePath();

      const last = pts[pts.length - 1];
      drawGlow(dc, last.x, last.y, theme.kind === 'ember' ? 22 : 16, theme.accent, 0.42);
      if (theme.kind === 'ember') strokeRing(dc, last.x, last.y, 12, hex(theme.accent, 0.50), 1.4);
      drawCircle(dc, last.x, last.y, 4.5, hex('#FFFFFF', 0.98));
      drawCircle(dc, last.x, last.y, 2.8, hex(theme.accent, 1));
    }
  }

  // Remaining progress bar + expected-remaining notch
  const barX = W * (isSmall ? 0.08 : 0.048);
  const barW = W * (isSmall ? 0.84 : 0.904);
  const barY = H * 0.902;
  drawRoundedFill(dc, barX, barY, barW, 6.5, 3.25, hex('#FFFFFF', 0.16));
  const remPct = typeof f.remainingPct === 'number' ? f.remainingPct : Math.max(0, 100 - (f.usedPct || 0));
  const expRemPct = typeof f.expectedRemainingPct === 'number' ? f.expectedRemainingPct : Math.max(0, 100 - (f.expectedPct || 50));
  drawRoundedFill(dc, barX, barY, barW * Math.max(0.02, Math.min(1, remPct / 100)), 6.5, 3.25, hex(theme.accent, 0.96));

  const nx = barX + barW * Math.max(0, Math.min(1, expRemPct / 100));
  dc.setStrokeColor(hex('#FFFFFF', 0.92));
  dc.setLineWidth(2.4);
  const np = new Path(); np.move(new Point(nx, barY - 4)); np.addLine(new Point(nx, barY + 10.5));
  dc.addPath(np); dc.strokePath();

  drawGlassSheen(dc, W);
  strokeBorder(dc, W, H, 1.2, 0.10);
  return dc.getImage();
}

// ============================================================================
// 2. Growing Together — Jewel Twilight + Segmented Dose Bar + Tinted Due Pill
// ============================================================================

function buildFamilySmall(w, snap, state, isPrivate) {
  const g = snap.family || {};
  const hide = isPrivate || g.hidden;
  const season = g.careSeason || (g.statusTone === 'overdue' ? 'beacon' : g.statusTone === 'soon' ? 'horizon' : 'sanctuary');
  const theme = familyTheme(season, g.prepStatus);
  const dueStr = formatDaysUntil(g.daysUntil, g.overdueCount);

  w.setPadding(13, 14, 13, 14);
  w.backgroundImage = renderFamilyCanvas(340, 340, g, theme);

  const top = w.addStack();
  top.centerAlignContent();
  addLabel(top, '✦ GROWING', theme.accent, 8.6, true);
  top.addSpacer();
  if (dueStr) { addPill(top, dueStr, theme.accent); top.addSpacer(4); }
  addFreshnessDot(top, state.freshness, theme.accent);

  w.addSpacer(5);
  const who = w.addText(hide ? 'Family' : ((g.childName || 'Little one') + (g.ageShort ? (' · ' + g.ageShort) : '')));
  who.font = Font.mediumSystemFont(10.5);
  who.textColor = hex(PALETTE.textSecondary, 0.96);
  who.lineLimit = 1;

  w.addSpacer(9);
  const title = w.addText(hide ? (season === 'beacon' ? 'Care overdue' : season === 'horizon' ? 'Care visit soon' : 'All calm') : (g.nextTitle || 'All caught up'));
  title.font = Font.boldSystemFont(15.5);
  title.textColor = hex(PALETTE.textPrimary, 1);
  title.lineLimit = 1;
  title.minimumScaleFactor = 0.78;

  if (!hide && (g.nextDayShort || g.nextDateShort)) {
    const dt = w.addText(g.nextDayShort || g.nextDateShort);
    dt.font = Font.semiboldSystemFont(10.2);
    dt.textColor = hex(theme.accent, 1);
  }

  w.addSpacer();
  const prepLine = (!hide && g.prepStatus === 'calm' && g.latestMemoryTitle)
    ? ('Last: “' + g.latestMemoryTitle + '”')
    : (g.prepAction || 'On track');
  const pl = w.addText(prepLine);
  pl.font = Font.mediumSystemFont(9.8);
  pl.textColor = hex(PALETTE.textPrimary, 0.92);
  pl.lineLimit = 2;
  pl.minimumScaleFactor = 0.84;

  w.addSpacer(4);
  addLabel(w, 'Dose ' + (g.doneVaccines || 0) + ' of ' + (g.totalVaccines || 0), PALETTE.textSecondary, 9.2, false);
  w.addSpacer(13);
  return w;
}

function buildFamilyMedium(w, snap, state, isPrivate) {
  const g = snap.family || {};
  const hide = isPrivate || g.hidden;
  const season = g.careSeason || (g.statusTone === 'overdue' ? 'beacon' : g.statusTone === 'soon' ? 'horizon' : 'sanctuary');
  const theme = familyTheme(season, g.prepStatus);
  const dueStr = formatDaysUntil(g.daysUntil, g.overdueCount) || 'On track';

  w.setPadding(14, 16, 13, 16);
  w.backgroundImage = renderFamilyCanvas(680, 316, g, theme);

  const top = w.addStack();
  top.centerAlignContent();
  addLabel(top, '✦ GROWING TOGETHER', theme.accent, 10, true);
  top.addSpacer();
  addPill(top, dueStr, theme.accent);
  top.addSpacer(6);
  addLabel(top, hide ? 'Private' : ((g.childName || 'Little one') + (g.ageShort ? (' · ' + g.ageShort) : '')), PALETTE.textSecondary, 10, false);
  top.addSpacer(6);
  addFreshnessDot(top, state.freshness, theme.accent);

  w.addSpacer(10);
  const title = w.addText(hide ? 'Care schedule' : (g.nextTitle || 'All caught up'));
  title.font = Font.boldSystemFont(22);
  title.textColor = hex(PALETTE.textPrimary, 1);
  if (!hide && (g.nextDayShort || g.nextDateShort)) {
    addLabel(w, g.nextDayShort || g.nextDateShort, theme.accent, 11.5, true);
  }
  w.addSpacer();
  addLabel(w, g.prepAction || 'On track', PALETTE.textPrimary, 10.5, false);
  w.addSpacer(4);
  addLabel(w, 'Dose ' + (g.doneVaccines || 0) + ' of ' + (g.totalVaccines || 0) + ((!hide && g.latestMemoryTitle) ? (' · Last: ' + g.latestMemoryTitle) : ''), PALETTE.textSecondary, 9.6, false);
  w.addSpacer(12);
  return w;
}

function renderFamilyCanvas(W, H, g, theme) {
  const dc = makeCanvas(W, H);
  fillRichGradient(dc, W, H, theme.stops);
  drawGlow(dc, W * 0.86, H * 0.18, W * 0.34, theme.accent, 0.14);

  if (theme.ripples) {
    [22, 42, 66].forEach(function (r, i) {
      strokeRing(dc, W * 0.86, H * 0.56, r, hex(theme.accent, 0.28 - i * 0.07), 1.4);
    });
  }

  // Seeded whisper-quiet memory fireflies + 2 diffraction sparkle stars (drift gently each hour!)
  const hourDrift = new Date().getHours() * 0.37;
  const moteCount = Math.min(11, Math.max(4, Number(g.memoryCount || 5)));
  for (let i = 0; i < moteCount; i++) {
    const sx = W * (0.14 + pseudoRand(i * 19 + 3 + hourDrift) * 0.76);
    const sy = H * (0.12 + pseudoRand(i * 31 + 7 + hourDrift) * 0.66);
    const alpha = 0.14 + pseudoRand(i + 5) * 0.22;
    drawCircle(dc, sx, sy, 3.6, hex(i % 3 === 0 ? PALETTE.gold : theme.particle, alpha * 0.34));
    if (i < 2) drawSparkleStar(dc, sx, sy, 4.2, hex(i === 0 ? PALETTE.gold : theme.particle, alpha * 1.45));
    else drawCircle(dc, sx, sy, 1.35 + pseudoRand(i + 5) * 0.9, hex(i % 3 === 0 ? PALETTE.gold : theme.particle, alpha));
  }

  // Discrete proportional segmented dose bar (never misleads when total > 14!)
  const total = Math.max(1, Number(g.totalVaccines || 14));
  const done = Math.max(0, Math.min(total, Number(g.doneVaccines || 0)));
  const segCount = Math.max(1, Math.min(14, total));
  const lit = done === 0 ? 0 : Math.min(segCount, Math.max(1, Math.round((done / total) * segCount)));
  const barX = W * 0.08;
  const totalW = W * 0.84;
  const gap = 4;
  const segW = Math.max(4, (totalW - gap * (segCount - 1)) / segCount);
  const segY = H * 0.902;
  for (let i = 0; i < segCount; i++) {
    const sx = barX + i * (segW + gap);
    if (i < lit) {
      drawRoundedFill(dc, sx, segY, segW, 6, 3, hex(theme.accent, 0.95));
      if (i === lit - 1) drawGlow(dc, sx + segW / 2, segY + 3, 12, theme.accent, 0.50);
    } else {
      drawRoundedFill(dc, sx, segY, segW, 6, 3, hex('#FFFFFF', 0.15));
    }
  }

  drawGlassSheen(dc, W);
  strokeBorder(dc, W, H, 1.2, 0.10);
  return dc.getImage();
}

// ============================================================================
// 3. YUTORI — Time-Aware Hero Flip + Rich Living Sky + 5-Segment Bar
// ============================================================================

function buildYutoriSmall(w, snap, state) {
  const y = snap.yutori || {};
  const done = Number(y.completedToday || 0);
  const goal = Math.max(1, Number(y.dailyGoal || 5));
  const skipped = Number(y.missedToday || 0);
  const rem = Array.isArray(y.remainingActivities) ? y.remainingActivities : [];
  const todayState = y.todayState || (done >= goal ? 'complete' : done >= Math.ceil(goal * 0.6) ? 'flowing' : done >= 1 ? 'awakening' : 'quiet');
  const now = new Date();
  const hr = now.getHours();
  const isMorning = hr >= 5 && hr < 11;
  const theme = yutoriTheme(hr, todayState);

  w.setPadding(13, 14, 13, 14);
  w.backgroundImage = renderYutoriCanvas(340, 340, theme, now, done, goal, skipped);

  const top = w.addStack();
  top.centerAlignContent();
  addLabel(top, '✦ YUTORI', theme.accent, 8.8, true);
  top.addSpacer();
  if (y.streakDays >= 2) { addPill(top, y.streakDays + 'd', PALETTE.gold); top.addSpacer(4); }
  addFreshnessDot(top, state.freshness, theme.accent);

  w.addSpacer(10);

  if (done >= goal && !y.dueTodayTasks) {
    const ok = w.addText('All clear\ntonight');
    ok.font = Font.boldSystemFont(18);
    ok.textColor = hex(PALETTE.mint, 1);
  } else {
    const eyebrow = y.dueTodayTasks > 0 ? 'DUE TONIGHT' : (isMorning ? 'START WITH' : 'LEFT TONIGHT');
    addLabel(w, eyebrow, PALETTE.textSecondary, 8, true);
    w.addSpacer(4);
    const items = [];
    if (y.dueTodayTasks > 0 && Array.isArray(y.dueTaskTitles) && y.dueTaskTitles.length) items.push('• ' + y.dueTaskTitles[0]);
    rem.slice(0, items.length ? 1 : 2).forEach(function (name) { items.push('• ' + name); });
    if (!items.length) items.push('• ' + (goal - done) + ' habit' + (goal - done === 1 ? '' : 's') + ' left');
    items.forEach(function (line) {
      const it = w.addText(line);
      it.font = Font.boldSystemFont(12.6);
      it.textColor = hex(PALETTE.textPrimary, 1);
      it.lineLimit = 1;
      it.minimumScaleFactor = 0.8;
      w.addSpacer(2);
    });
  }

  w.addSpacer();
  const metaParts = [done + '/' + goal];
  if (skipped > 0) metaParts.push(skipped + ' skip');
  if (!isMorning) metaParts.push(timeLeftTodayLabel(now));
  const foot = w.addText(metaParts.join(' · '));
  foot.font = Font.mediumSystemFont(9.2);
  foot.textColor = hex(PALETTE.textSecondary, 0.94);
  foot.lineLimit = 1;
  w.addSpacer(14);
  return w;
}

function buildYutoriMedium(w, snap, state) {
  const y = snap.yutori || {};
  const done = Number(y.completedToday || 0);
  const goal = Math.max(1, Number(y.dailyGoal || 5));
  const skipped = Number(y.missedToday || 0);
  const rem = Array.isArray(y.remainingActivities) ? y.remainingActivities : [];
  const todayState = y.todayState || (done >= goal ? 'complete' : done >= Math.ceil(goal * 0.6) ? 'flowing' : done >= 1 ? 'awakening' : 'quiet');
  const now = new Date();
  const theme = yutoriTheme(now.getHours(), todayState);

  w.setPadding(14, 16, 13, 16);
  w.backgroundImage = renderYutoriCanvas(680, 316, theme, now, done, goal, skipped);

  const top = w.addStack();
  top.centerAlignContent();
  addLabel(top, '✦ YUTORI', theme.accent, 10, true);
  top.addSpacer();
  addPill(top, (y.streakDays || 0) + 'd streak', PALETTE.gold);
  top.addSpacer(6);
  addFreshnessDot(top, state.freshness, theme.accent);

  w.addSpacer(10);
  const hl = w.addText((done >= goal && !y.dueTodayTasks) ? 'All clear tonight — rest well.' : ('Next: ' + (rem.slice(0, 3).join(', ') || ((goal - done) + ' habit(s) left'))));
  hl.font = Font.boldSystemFont(17);
  hl.textColor = hex(PALETTE.textPrimary, 1);
  hl.lineLimit = 2;

  w.addSpacer();
  addLabel(w, done + '/' + goal + ' done' + (skipped ? (' · ' + skipped + ' skipped') : '') + ' · ' + timeLeftTodayLabel(now), PALETTE.textSecondary, 10, false);
  w.addSpacer(14);
  return w;
}

function renderYutoriCanvas(W, H, theme, now, done, goal, skipped) {
  const dc = makeCanvas(W, H);
  fillRichGradient(dc, W, H, theme.stops);
  drawGlow(dc, W * 0.84, H * 0.24, W * 0.30, theme.glow, 0.15);
  if (theme.aurora) {
    drawAuroraRibbon(dc, W, H, '#34F5C5', '#6CE0FF', 0.14, -0.02);
  }

  // Subtle drifting twilight particles + real astronomical crescent moon in clear lower-right zone
  const hrSeed = now.getHours() * 0.43;
  for (let i = 0; i < 7; i++) {
    const px = W * (0.12 + pseudoRand(i * 23 + 11 + hrSeed) * 0.76);
    const py = H * (0.12 + pseudoRand(i * 17 + 5 + hrSeed) * 0.66);
    const pa = 0.12 + pseudoRand(i + 3) * 0.20;
    drawCircle(dc, px, py, 3.2, hex(i % 2 === 0 ? theme.accent : '#FFF6DC', pa * 0.32));
    if (i === 0) drawSparkleStar(dc, px, py, 3.8, hex('#FFF8E4', pa * 1.4));
    else drawCircle(dc, px, py, 1.2 + pseudoRand(i) * 0.9, hex(i % 2 === 0 ? theme.accent : '#FFF6DC', pa));
  }

  const mx = W * 0.855;
  const my = H * 0.695;
  const mr = Math.min(W, H) * 0.048;
  drawGlow(dc, mx, my, mr * 2.8, theme.orb, 0.18);
  drawCircle(dc, mx, my, mr, hex(theme.orb, 0.72));
  if (theme.mode === 'night' || theme.mode === 'dusk') {
    const phase = getMoonPhase(now);
    if (Math.abs(phase - 0.5) > 0.08) {
      drawCircle(dc, mx + Math.sin(phase * Math.PI * 2) * mr * 1.4, my, mr * 0.96, hex(theme.stops[0], 0.95));
    }
  }

  // Proportional N-segment checklist bar (done glowing, skipped slate, remaining crisp outline)
  const count = Math.max(1, Math.min(8, goal));
  const litDone = done === 0 ? 0 : (done >= goal ? count : Math.min(count, Math.max(1, Math.round((done / goal) * count))));
  const litSkip = skipped === 0 ? 0 : Math.min(count - litDone, Math.max(1, Math.round((skipped / goal) * count)));
  const barX = W * 0.08;
  const totalW = W * 0.84;
  const gap = 8;
  const segW = (totalW - gap * (count - 1)) / count;
  const segY = H * 0.896;
  for (let i = 0; i < count; i++) {
    const sx = barX + i * (segW + gap);
    if (i < litDone) {
      const c = done >= goal ? PALETTE.mint : PALETTE.gold;
      drawGlow(dc, sx + segW / 2, segY + 3.5, segW * 0.65, c, 0.28);
      drawRoundedFill(dc, sx, segY, segW, 7, 3.5, hex(c, 0.98));
    } else if (i < litDone + litSkip) {
      drawRoundedFill(dc, sx, segY, segW, 7, 3.5, hex('#94A3B8', 0.36));
    } else {
      const p = new Path(); p.addRoundedRect(new Rect(sx, segY, segW, 7), 3.5, 3.5);
      dc.addPath(p); dc.setStrokeColor(hex('#FFFFFF', 0.28)); dc.setLineWidth(1.4); dc.strokePath();
    }
  }

  drawGlassSheen(dc, W);
  strokeBorder(dc, W, H, 1.2, 0.10);
  return dc.getImage();
}

// ============================================================================
// 4. ORBIT · NEXT UP — Rich Color-Coded Action Queue (◐ / ♡ / ☼)
// ============================================================================

function buildNextUpMedium(w, snap, state, isPrivate) {
  const actions = (snap.brief && Array.isArray(snap.brief.actions)) ? snap.brief.actions : [];
  const hasHigh = actions.some(function (a) { return a.urgency === 'high'; });
  const stops = !actions.length
    ? ['#030606', '#010303', '#000000']
    : hasHigh
      ? ['#060405', '#020102', '#000000']
      : ['#040407', '#020203', '#000000'];
  const domAura = !actions.length ? PALETTE.mint : hasHigh ? PALETTE.amber : PALETTE.lavender;

  w.setPadding(14, 16, 13, 16);
  const dc = makeCanvas(680, 316);
  fillRichGradient(dc, 680, 316, stops);
  drawGlow(dc, 590, 44, 210, domAura, 0.14);
  // Subtle solar orbit arc + time-positioned glowing beacon dot + 5 whisper stardust motes
  strokeRing(dc, 640, 290, 170, hex('#FFFFFF', 0.045), 1.0);
  const orbAng = Math.PI + ((new Date().getHours() / 24) * Math.PI * 0.65);
  drawGlow(dc, 640 + Math.cos(orbAng) * 170, 290 + Math.sin(orbAng) * 170, 10, domAura, 0.36);
  drawCircle(dc, 640 + Math.cos(orbAng) * 170, 290 + Math.sin(orbAng) * 170, 2.2, hex(domAura, 0.92));
  for (let i = 0; i < 6; i++) {
    const sx = 40 + pseudoRand(i * 41 + new Date().getHours()) * 600;
    const sy = 20 + pseudoRand(i * 19 + 7) * 260;
    drawCircle(dc, sx, sy, 1.2, hex('#FFFFFF', 0.14));
  }
  drawGlassSheen(dc, 680);
  strokeBorder(dc, 680, 316, 1.2, 0.10);
  w.backgroundImage = dc.getImage();

  const top = w.addStack();
  top.centerAlignContent();
  addLabel(top, '✦ ORBIT · NEXT UP', PALETTE.textPrimary, 10, true);
  top.addSpacer();
  addPill(top, actions.length ? (actions.length + (actions.length === 1 ? ' item' : ' items')) : 'Clear', domAura);
  top.addSpacer(6);
  addFreshnessDot(top, state.freshness, domAura);

  w.addSpacer(10);

  if (!actions.length) {
    const clear = w.addText('All clear tonight.');
    clear.font = Font.boldSystemFont(21);
    clear.textColor = hex(PALETTE.mint, 1);
    w.addSpacer(4);
    addLabel(w, 'All habits logged, finances on pace, no urgent care prep.', PALETTE.textSecondary, 10.5, false);
    w.addSpacer();
    return w;
  }

  actions.slice(0, 3).forEach(function (act, idx) {
    const wCol = act.urgency === 'high' ? PALETTE.coral : act.world === 'FINORA' ? PALETTE.amber : act.world === 'GROWING' ? PALETTE.lavender : PALETTE.gold;
    const glyph = act.world === 'FINORA' ? '◐' : act.world === 'GROWING' ? '♡' : '☼';

    const row = w.addStack();
    row.centerAlignContent();
    row.backgroundColor = hex(wCol, 0.13);
    row.cornerRadius = 10;
    row.setPadding(6, 8, 6, 10);

    // 3pt color-coded left accent stripe
    const bar = row.addStack();
    bar.size = new Size(3, 18);
    bar.backgroundColor = hex(wCol, 0.96);
    bar.cornerRadius = 1.5;
    row.addSpacer(8);

    const ic = row.addText(glyph);
    ic.font = Font.boldSystemFont(11.5);
    ic.textColor = hex(wCol, 1);
    row.addSpacer(7);

    const safeTxt = isPrivate && act.world === 'GROWING'
      ? 'Upcoming care item — confirm prep'
      : act.text;
    const msg = row.addText(safeTxt);
    msg.font = Font.semiboldSystemFont(11.2);
    msg.textColor = hex(PALETTE.textPrimary, 0.98);
    msg.lineLimit = 1;
    msg.minimumScaleFactor = 0.8;
    row.addSpacer();
    if (idx < actions.length - 1) w.addSpacer(7);
  });

  w.addSpacer();
  return w;
}

// ============================================================================
// 5. Lock Screen Accessories (Privacy-First & Remaining-Only by Default)
// ============================================================================

function buildInlineAccessory(w, world, snap, lockHide) {
  const f = snap.finora || {};
  const g = snap.family || {};
  const y = snap.yutori || {};
  const remPct = typeof f.remainingPct === 'number' ? f.remainingPct : Math.max(0, 100 - (f.usedPct || 0));
  const delta = typeof f.burnDeltaPct === 'number' ? (' (' + (f.burnDeltaPct >= 0 ? '+' : '') + f.burnDeltaPct + '%)') : '';
  const due = formatDaysUntil(g.daysUntil, g.overdueCount) || 'Clear';

  let text = '✦ ' + remPct + '% left' + delta + ' · ♡ ' + due + ' · ☼ ' + (y.completedToday || 0) + '/' + Math.max(1, y.dailyGoal || 5);
  if (world === 'finora') text = lockHide ? ('✦ ' + remPct + '% left' + delta) : ('✦ ' + formatInrCompact(f.dailyAllowance) + '/d safe');
  else if (world === 'family') text = lockHide ? ('♡ Care: ' + due) : ('♡ ' + (g.nextTitle || 'Care') + ' · ' + due);
  else if (world === 'yutori') text = '☼ ' + (y.completedToday || 0) + '/' + Math.max(1, y.dailyGoal || 5) + (y.streakDays >= 2 ? (' · ' + y.streakDays + 'd') : '');
  const t = w.addText(text);
  t.font = Font.mediumSystemFont(12);
  return w;
}

function buildCircularAccessory(w, world, snap) {
  const f = snap.finora || {};
  const g = snap.family || {};
  const y = snap.yutori || {};
  const stack = w.addStack();
  stack.layoutVertically();
  stack.centerAlignContent();
  const remPct = typeof f.remainingPct === 'number' ? f.remainingPct : Math.max(0, 100 - (f.usedPct || 0));

  let top = remPct + '%';
  let bot = 'left';
  if (world === 'family') { top = '♡'; bot = typeof g.daysUntil === 'number' ? (g.daysUntil < 0 ? '!' : (g.daysUntil + 'd')) : 'OK'; }
  else if (world === 'yutori') { top = '☼'; bot = (y.completedToday || 0) + '/' + Math.max(1, y.dailyGoal || 5); }
  const a = stack.addText(top); a.font = Font.boldSystemFont(world === 'finora' ? 14 : 13); a.centerAlignText();
  const b = stack.addText(bot); b.font = Font.mediumSystemFont(world === 'finora' ? 9 : 12); b.centerAlignText(); b.minimumScaleFactor = 0.72;
  return w;
}

function buildRectAccessory(w, world, snap, lockHide) {
  const f = snap.finora || {};
  const g = snap.family || {};
  const y = snap.yutori || {};
  const remPct = typeof f.remainingPct === 'number' ? f.remainingPct : Math.max(0, 100 - (f.usedPct || 0));

  let title = 'FINORA';
  let l1 = lockHide ? (remPct + '% left · ' + (f.moodLabel || 'On pace')) : (formatInr(f.dailyAllowance) + '/d safe');
  let l2 = (f.pendingReviewCount > 0 ? (f.pendingReviewCount + ' review · ') : '') + (f.daysLeft || 0) + 'd left';
  if (world === 'family') {
    title = 'GROWING';
    l1 = lockHide ? (g.statusTone === 'overdue' ? 'Care overdue' : 'Care upcoming') : (g.nextTitle || 'All caught up');
    l2 = formatDaysUntil(g.daysUntil, g.overdueCount) || ('Dose ' + (g.doneVaccines || 0) + '/' + (g.totalVaccines || 0));
  } else if (world === 'yutori') {
    title = 'YUTORI';
    l1 = Array.isArray(y.remainingActivities) && y.remainingActivities.length ? ('Left: ' + y.remainingActivities[0]) : 'All clear tonight';
    l2 = (y.completedToday || 0) + '/' + Math.max(1, y.dailyGoal || 5) + ' · ' + (y.streakDays || 0) + 'd streak';
  } else if (world === 'brief') {
    const acts = (snap.brief && Array.isArray(snap.brief.actions)) ? snap.brief.actions : [];
    title = 'ORBIT · NEXT UP';
    l1 = acts.length ? acts[0].text : 'All clear tonight';
    l2 = acts.length > 1 ? ('+' + (acts.length - 1) + ' more action' + (acts.length === 2 ? '' : 's')) : '';
  }
  const h = w.addText(title); h.font = Font.boldSystemFont(9.5);
  const line1 = w.addText(l1); line1.font = Font.semiboldSystemFont(12.5); line1.lineLimit = 1; line1.minimumScaleFactor = 0.78;
  const line2 = w.addText(l2); line2.font = Font.regularSystemFont(10); line2.lineLimit = 1;
  return w;
}

// ============================================================================
// In-App Studio Menu
// ============================================================================

async function showStudioMenu() {
  const menu = new Alert();
  menu.title = 'Orbit v' + SCHEMA_VERSION;
  const cfg = isConfigured();
  const priv = getGlobalPrivate();
  menu.message = (cfg ? 'Live bridge connected' : 'Demo mode') + (priv ? ' · Private mask ON' : '');
  menu.addAction('Preview FINORA (Medium)');
  menu.addAction('Preview Growing Together (Small)');
  menu.addAction('Preview YUTORI (Small)');
  menu.addAction('Preview Orbit · Next Up (Medium)');
  menu.addAction('Preview Action-First Brief Text');
  menu.addAction('Force Refresh Live Data');
  menu.addAction('Connect / Edit Bridge Credentials');
  menu.addAction(priv ? 'Disable Global Privacy Mask' : 'Enable Global Privacy Mask');
  menu.addAction('Diagnostics');
  menu.addCancelAction('Close');

  const idx = await menu.presentSheet();
  if (idx === -1) return;
  if (idx <= 3) {
    const state = await loadSnapshotForWidget(false);
    const [world, size] = [['finora', 'medium'], ['family', 'small'], ['yutori', 'small'], ['brief', 'medium']][idx];
    const widget = buildWidget(world, size, state, false, true);
    if (size === 'small') await widget.presentSmall(); else await widget.presentMedium();
    return;
  }
  if (idx === 4) { await notifySimple('Orbit · Next Up', formatBriefText((await loadSnapshotForWidget(false)).snapshot, priv)); return; }
  if (idx === 5) { const r = await fetchSnapshot(true, { timeoutSec: APP_TIMEOUT_SEC }); await notifySimple(r.ok ? 'Refreshed' : 'Failed', r.ok ? ('Updated in ' + r.ms + 'ms.') : (r.error || 'Error')); return; }
  if (idx === 6) { await promptCredentials(); return; }
  if (idx === 7) { Keychain.set(KEYS.privateMode, priv ? 'false' : 'true'); await notifySimple('Privacy Mask Updated', priv ? 'Amounts visible.' : 'Amounts masked.'); return; }
  if (idx === 8) {
    const c = readCache();
    await notifySimple('Orbit Diagnostics', [
      'Version: ' + SCHEMA_VERSION,
      'Configured: ' + (cfg ? 'Yes' : 'No (Demo)'),
      'Cache age: ' + (c ? (Math.round(cacheAgeMinutes(c)) + ' min') : 'None'),
      'Last fetch: ' + ((c && c.fetchMs) ? (c.fetchMs + 'ms') : 'N/A'),
      'FINORA: ' + (c && c.finora ? (c.finora.ok ? ('OK · ' + c.finora.moodLabel) : c.finora.error) : 'N/A'),
      'Growing: ' + (c && c.family ? (c.family.ok ? ('OK · ' + c.family.prepStatus) : c.family.error) : 'N/A'),
      'YUTORI: ' + (c && c.yutori ? (c.yutori.ok ? ('OK · ' + c.yutori.completedToday + '/' + c.yutori.dailyGoal) : c.yutori.error) : 'N/A')
    ].join('\n'));
  }
}

async function promptCredentials() {
  const a = new Alert();
  a.title = 'Connect Orbit Bridge';
  a.message = 'Stored securely in iOS Keychain.';
  a.addTextField('Bridge Web App URL (https://.../exec)', getKey(KEYS.url));
  a.addSecureTextField('ORBIT_TOKEN (64-char hex)', getKey(KEYS.token));
  a.addTextField('FINORA App URL (optional)', getKey(KEYS.finoraUrl));
  a.addTextField('GrowingTogether App URL (optional)', getKey(KEYS.familyUrl));
  a.addTextField('YUTORI App URL (optional)', getKey(KEYS.yutoriUrl));
  a.addAction('Save & Test'); a.addCancelAction('Cancel');
  if ((await a.presentAlert()) !== 0) return;
  const url = a.textFieldValue(0).trim();
  const token = a.textFieldValue(1).trim();
  if (!/^https:\/\/script\.google\.com\//i.test(url) || token.length < 24) {
    await notifySimple('Invalid Credentials', 'Enter a valid script.google.com URL and ORBIT_TOKEN (24+ chars).');
    return;
  }
  if (/\/dev(\?|$)/i.test(url)) {
    await notifySimple('Use /exec URL', 'You pasted a /dev test URL. Copy the Web App URL ending in /exec from Deploy → Manage deployments.');
    return;
  }
  Keychain.set(KEYS.url, url); Keychain.set(KEYS.token, token);
  Keychain.set(KEYS.finoraUrl, a.textFieldValue(2).trim());
  Keychain.set(KEYS.familyUrl, a.textFieldValue(3).trim());
  Keychain.set(KEYS.yutoriUrl, a.textFieldValue(4).trim());

  // Step 1: fast ping verifies URL, Web App access ("Anyone") & token immediately
  const ping = await postBridge({ action: 'ping' }, 15);
  if (!ping.ok) {
    await notifySimple('Saved (Ping Failed)', ping.error || 'Could not reach Bridge.');
    return;
  }
  // Step 2: load snapshot (uses warmCache if available, up to 30s on cold read)
  const test = await fetchSnapshot(false, { timeoutSec: APP_TIMEOUT_SEC });
  await notifySimple(
    test.ok ? 'Connected!' : 'Saved (Snapshot Failed)',
    test.ok
      ? ('Ping ' + ping.ms + 'ms · Snapshot ' + test.ms + 'ms' + (test.cached ? ' (cached)' : '') + '.\nTip: Add a 15-min warmCache trigger for <600ms widgets.')
      : ('Ping OK (' + ping.ms + 'ms), but snapshot failed:\n' + (test.error || 'Error'))
  );
}

async function notifySimple(title, msg) { const a = new Alert(); a.title = title; a.message = msg; a.addAction('OK'); await a.presentAlert(); }

// ============================================================================
// Rich Atmospheric Drawing & Formatting Helpers
// ============================================================================

function hex(code, alpha) { return new Color(code, alpha === undefined ? 1 : alpha); }
function makeCanvas(w, h) { const dc = new DrawContext(); dc.size = new Size(w, h); dc.opaque = false; dc.respectScreenScale = true; return dc; }

function fillRichGradient(dc, w, h, hexStops) {
  const c0 = hex(hexStops[0], 1);
  const c1 = hex(hexStops[1] || hexStops[0], 1);
  const c2 = hex(hexStops[2] || hexStops[1] || hexStops[0], 1);
  const tmp = makeCanvas(w, h);
  const steps = 64;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const col = t < 0.5 ? lerpColor(c0, c1, t * 2) : lerpColor(c1, c2, (t - 0.5) * 2);
    tmp.setFillColor(col);
    tmp.fillRect(new Rect(0, (h * i) / steps, w, h / steps + 1));
  }
  dc.drawImageInRect(tmp.getImage(), new Rect(0, 0, w, h));
}

function lerpColor(c1, c2, t) {
  const ch = function (v) { return ('0' + Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16)).slice(-2); };
  return new Color('#' + ch(c1.red + (c2.red - c1.red) * t) + ch(c1.green + (c2.green - c1.green) * t) + ch(c1.blue + (c2.blue - c1.blue) * t), 1);
}

function drawGlow(dc, cx, cy, radius, hexCol, maxAlpha) {
  for (let i = 10; i >= 1; i--) {
    const t = i / 10;
    const a = maxAlpha * (1 - t) * 0.42;
    if (a > 0.002) drawCircle(dc, cx, cy, radius * t, hex(hexCol, a));
  }
}

function drawAuroraRibbon(dc, W, H, colA, colB, alpha, yShift) {
  const p = new Path();
  const base = H * (0.26 + (yShift || 0));
  p.move(new Point(-10, base));
  p.addCurve(new Point(W * 0.55, base - H * 0.10), new Point(W * 0.22, base + H * 0.14), new Point(W * 0.40, base - H * 0.18));
  p.addCurve(new Point(W + 10, base + H * 0.06), new Point(W * 0.72, base + H * 0.05), new Point(W * 0.88, base - H * 0.14));
  dc.addPath(p); dc.setStrokeColor(hex(colA, alpha * 0.55)); dc.setLineWidth(H * 0.20); dc.strokePath();
  dc.addPath(p); dc.setStrokeColor(hex(colB, alpha * 0.45)); dc.setLineWidth(H * 0.08); dc.strokePath();
}

function drawSparkleStar(dc, cx, cy, size, color) {
  dc.setStrokeColor(color);
  dc.setLineWidth(1.1);
  const p = new Path();
  p.move(new Point(cx - size, cy)); p.addLine(new Point(cx + size, cy));
  p.move(new Point(cx, cy - size)); p.addLine(new Point(cx, cy + size));
  dc.addPath(p); dc.strokePath();
  drawCircle(dc, cx, cy, size * 0.25, color);
}

function strokeRing(dc, cx, cy, r, color, width) { const p = new Path(); p.addRoundedRect(new Rect(cx - r, cy - r, r * 2, r * 2), r, r); dc.addPath(p); dc.setStrokeColor(color); dc.setLineWidth(width || 1); dc.strokePath(); }
function drawGlassSheen(dc, W) { const p = new Path(); p.move(new Point(W * 0.08, 1.5)); p.addLine(new Point(W * 0.92, 1.5)); dc.addPath(p); dc.setStrokeColor(hex('#FFFFFF', 0.28)); dc.setLineWidth(1.6); dc.strokePath(); }
function drawCircle(dc, cx, cy, r, color) { dc.setFillColor(color); dc.fillEllipse(new Rect(cx - r, cy - r, r * 2, r * 2)); }
function drawRoundedFill(dc, x, y, w, h, r, color) { const p = new Path(); p.addRoundedRect(new Rect(x, y, Math.max(h, w), h), r, r); dc.addPath(p); dc.setFillColor(color); dc.fillPath(); }
function strokeBorder(dc, w, h, width, alpha) { const p = new Path(); p.addRoundedRect(new Rect(1, 1, w - 2, h - 2), 26, 26); dc.addPath(p); dc.setStrokeColor(hex(PALETTE.hairline, alpha)); dc.setLineWidth(width); dc.strokePath(); }

function addLabel(stack, text, colorHex, size, bold) {
  const t = stack.addText(text);
  t.font = bold ? Font.boldSystemFont(size) : Font.mediumSystemFont(size);
  t.textColor = hex(colorHex, 1);
  t.lineLimit = 1;
}

function addPill(stack, text, colorHex) {
  const pill = stack.addStack();
  pill.backgroundColor = hex(colorHex, 0.24);
  pill.cornerRadius = 6;
  pill.setPadding(1.5, 5.5, 1.5, 5.5);
  const t = pill.addText(text);
  t.font = Font.boldSystemFont(8);
  t.textColor = hex(colorHex, 1);
}

function addFreshnessDot(stack, freshness, liveColor) {
  const col = freshness === 'live' ? (liveColor || PALETTE.mint) : freshness === 'demo' ? PALETTE.lavender : PALETTE.amber;
  const dot = stack.addText('●'); dot.font = Font.systemFont(6); dot.textColor = hex(col, 0.94);
}

function formatInr(amount) { const n = Math.round(Number(amount) || 0); return (n < 0 ? '-' : '') + '₹' + Math.abs(n).toLocaleString('en-IN'); }
function formatInrCompact(amount) {
  const n = Number(amount) || 0, neg = n < 0 ? '-' : '', abs = Math.abs(n);
  if (abs >= 100000) return neg + '₹' + (abs / 100000).toFixed(1) + 'L';
  if (abs >= 10000) return neg + '₹' + (abs / 1000).toFixed(1) + 'k';
  return neg + '₹' + Math.round(abs).toLocaleString('en-IN');
}

function formatDaysUntil(daysUntil, overdueCount) {
  if (overdueCount > 0) return overdueCount === 1 ? 'Overdue' : (overdueCount + ' overdue');
  if (typeof daysUntil !== 'number') return '';
  if (daysUntil < 0) return 'Overdue';
  if (daysUntil === 0) return 'Today';
  if (daysUntil === 1) return 'Tomorrow';
  return 'In ' + daysUntil + 'd';
}

function formatBriefText(snap, isPrivate) {
  const s = snap || demoSnapshot(), f = s.finora || {}, g = s.family || {}, y = s.yutori || {};
  const acts = (s.brief && Array.isArray(s.brief.actions)) ? s.brief.actions : [];
  if (!acts.length) {
    const fBit = (!isPrivate && !f.hidden && f.dailyAllowance !== null) ? (formatInr(f.dailyAllowance) + '/d safe') : ('FINORA ' + (f.moodLabel || 'On pace'));
    return 'All clear — ' + [fBit, (y.completedToday || 0) + '/' + Math.max(1, y.dailyGoal || 5) + ' habits', typeof g.daysUntil === 'number' ? ('Visit in ' + g.daysUntil + 'd') : ''].filter(Boolean).join(' · ');
  }
  const lines = ['Next up (' + acts.length + ' action' + (acts.length === 1 ? '' : 's') + '):'];
  if (y.completedToday < y.dailyGoal || y.dueTodayTasks > 0) {
    const rem = Array.isArray(y.remainingActivities) && y.remainingActivities.length ? (' (' + y.remainingActivities.slice(0, 2).join(', ') + ')') : '';
    lines.push('• YUTORI: ' + Math.max(0, y.dailyGoal - y.completedToday) + ' left' + rem + (y.dueTodayTasks ? (' · ' + y.dueTodayTasks + ' task due') : '') + ' · ' + y.completedToday + '/' + y.dailyGoal);
  }
  if (isPrivate || f.hidden || f.safeToSpend === null) lines.push('• FINORA: ' + (f.moodLabel || 'On pace') + (f.pendingReviewCount ? (' · Review ' + f.pendingReviewCount + ' txns') : ''));
  else {
    const overStr = (typeof f.projectedDelta === 'number' && f.projectedDelta < 0) ? (' · ' + formatInr(Math.abs(f.projectedDelta)) + ' proj. over') : '';
    lines.push('• FINORA: ' + (f.pendingReviewCount ? ('Review ' + f.pendingReviewCount + ' txns · ') : '') + (f.moodLabel || 'Tight') + ' (' + formatInr(f.dailyAllowance) + '/d safe' + overStr + ')');
  }
  if (g.overdueCount > 0 || (typeof g.daysUntil === 'number' && g.daysUntil <= 7)) {
    const due = g.overdueCount > 0 ? 'overdue' : ('in ' + g.daysUntil + 'd');
    lines.push('• GROWING: ' + (isPrivate || g.hidden ? ('Care visit ' + due) : (g.nextTitle + ' (' + (g.nextDayShort || g.nextDateShort) + ', ' + due + ') — ' + (g.prepAction || 'confirm prep'))));
  }
  return lines.join('\n');
}

function greetingForHour(hr) { return hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'; }
function pseudoRand(seed) { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); }

main();
