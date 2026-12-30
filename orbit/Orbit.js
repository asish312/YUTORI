// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-green; icon-glyph: dot-circle;

/**
 * Orbit v1.0 — Living Watershed Widgets & Quick Capture (Scriptable 1.8+)
 *
 * Unified in one script:
 *   - Home Screen: `cinema` (Shared Watershed trilogy + AI story), `finora-txns` / `details` (4-tab Detail Deck with ‹ ›), `actions` (2×2 Quick Log)
 *   - Lock Screen: `next` (one allowlisted cue), `water`, `oxygen` (`:amounts` ignored)
 *   - Stories: Optional schema-first Gemini stories (`Palatino-Italic` vs tabular sans)
 *   - Quick Capture: Separate Capture Gateway (`+0.5L` on widget, Quick Log forms, offline Outbox, AI Smart Capture with mandatory Confirm)
 *
 * Parameters (Edit Widget → Parameter):
 *   cinema | finora-txns | details | actions | deck | finora | family | yutori | brief | capture
 *   Append :private to mask ₹ amounts, child name/age, habits, curves & story details
 *   Lock screen: next (one cue) | water (litres) | oxygen (daily progress). :amounts is ignored.
 *   Cinema options (comma/space separated): pack:cinema|obsidian|aurora|minimal · font:editorial|modern|compact · sheet:yutori|finora|growing · sky:natural|universe|minimal · sim:21:30
 *   Home Screen: background:standard|transparent|wallpaper|blur. Set up local crops in Wallpaper setup.
 *   Orbit Studio saves goals, appearance, density, progress, opening scene and privacy on this device.
 *   Choose Map in Details for activity, net spending or memories when the read bridge has history.
 *   refresh             Silent background cache refresh + Outbox flush (iOS Shortcuts)
 *   brief-text          Action-first text summary for Morning/Evening Shortcuts
 *   brief-text:private  Masked action-first text summary
 */

const SCHEMA_VERSION = '1.0';
const MINDFUL_BUFFER_RATIO = 0.20; // Keep 20% of remaining discretionary pool as a savings cushion
const OUTBOX_MAX_ITEMS = 25;
const MAX_STALE_MINUTES = 24 * 60;
const WIDGET_TIMEOUT_SEC = 10;
const APP_TIMEOUT_SEC = 30;
const REFRESH_MINUTES = 30;
const URGENT_REFRESH_MINUTES = 20;
const QUIET_START_HOUR = 23;
const QUIET_END_HOUR = 6;
const SOFT_STALE_MINUTES = 25;
const NAV_ONLY_ACTIONS = ['detail_map', 'detail_history', 'detail_list', 'cinema_prev', 'cinema_next', 'cinema_yutori', 'cinema_finora', 'cinema_growing', 'cinema_detail', 'detail_prev', 'detail_next', 'detail_yutori', 'detail_growing', 'detail_brief', 'prev', 'next', 'details', 'back'];
const DETAIL_TABS = ['finora', 'yutori', 'growing', 'brief'];
const DECK_CARD_COUNT = 4;
const CINEMA_SHEETS = ['yutori', 'finora', 'growing'];
const PLATE_BASE_URL = 'https://raw.githubusercontent.com/asish312/YUTORI/main/orbit/assets/';
const PLATE_FILES = ['yutori_dawn.jpg', 'yutori_day.jpg', 'yutori_dusk.jpg', 'yutori_night.jpg', 'yutori_complete.jpg', 'finora_dawn.jpg', 'finora_day.jpg', 'finora_dusk.jpg', 'finora_night.jpg', 'finora_tight.jpg', 'finora_over.jpg', 'growing_dawn.jpg', 'growing_day.jpg', 'growing_dusk.jpg', 'growing_night.jpg', 'growing_overdue.jpg'];
const PLATE_MAX_BYTES = 250000;

// Declarative plug-in scene packs — swap or scale backgrounds tomorrow by adding one object here.
const SCENE_PACKS = {
  cinema: {
    id: 'cinema',
    footerBg: '#06070A',
    footerLine: '#FFFFFF',
    yutori: { accent: '#FFDA92', ridgeFar: '#2B2435', ridgeMid: '#1C1726', ridgeNear: '#110E18', trail: '#FFDA92', orb: '#FFE4A8' },
    finora: { accent: '#8EE9DC', buildingFar: '#0C2229', buildingNear: '#07171D', window: '#8EE9DC', plotActual: '#8EE9DC', plotPlan: '#FFFFFF' },
    growing: { accent: '#E5C7FF', cloudFar: '#261E3A', cloudNear: '#171227', orb: '#F3E7FF', warn: '#FF9A94' },
    water: '#96E7FF',
    warn: '#FF9A94',
    skies: {
      dawn: ['#261C34', '#4B2E3C', '#14101B'],
      day: ['#102230', '#1E3C4C', '#0B131A'],
      dusk: ['#1E1630', '#4A2B36', '#0F0B14'],
      night: ['#0A0D18', '#151B2E', '#05060B']
    }
  },
  obsidian: {
    id: 'obsidian',
    footerBg: '#000000',
    footerLine: '#FFFFFF',
    yutori: { accent: '#FFDA92', ridgeFar: '#101014', ridgeMid: '#0A0A0D', ridgeNear: '#040406', trail: '#FFDA92', orb: '#FCE5B6' },
    finora: { accent: '#8EE9DC', buildingFar: '#0A1214', buildingNear: '#05090B', window: '#8EE9DC', plotActual: '#8EE9DC', plotPlan: '#B8C4D4' },
    growing: { accent: '#E5C7FF', cloudFar: '#120F1A', cloudNear: '#09070D', orb: '#EFE6FF', warn: '#FF9A94' },
    water: '#96E7FF',
    warn: '#FF9A94',
    skies: {
      dawn: ['#09070D', '#141018', '#000000'],
      day: ['#06090D', '#0D131A', '#000000'],
      dusk: ['#0B080D', '#160E14', '#000000'],
      night: ['#000000', '#030407', '#000000']
    }
  },
  aurora: {
    id: 'aurora',
    footerBg: '#04070B',
    footerLine: '#FFFFFF',
    yutori: { accent: '#9BF6D8', ridgeFar: '#132833', ridgeMid: '#0D1D26', ridgeNear: '#071117', trail: '#FFDA92', orb: '#E9FCEF' },
    finora: { accent: '#7EE8FA', buildingFar: '#0E2433', buildingNear: '#081722', window: '#9BF6D8', plotActual: '#7EE8FA', plotPlan: '#FFFFFF' },
    growing: { accent: '#DFC5FF', cloudFar: '#1B1E3B', cloudNear: '#101228', orb: '#F2E9FF', warn: '#FF9A94' },
    water: '#96E7FF',
    warn: '#FF9A94',
    skies: {
      dawn: ['#101C2B', '#214048', '#090F16'],
      day: ['#0D2130', '#1B4954', '#08131A'],
      dusk: ['#10172B', '#24304C', '#090C16'],
      night: ['#050914', '#10242E', '#04060B']
    }
  }
};

// Adaptive night-sleep refresh: skips unnecessary overnight wakes (23:00–05:59) while keeping manual taps instant.
function nextRefreshDate(now, opts) {
  const ref = now ? new Date(now.getTime()) : new Date();
  const hr = (opts && typeof opts.simHour === 'number') ? opts.simHour : ref.getHours();
  const hasOutbox = Boolean(opts && opts.hasOutbox);
  const urgent = Boolean(opts && opts.urgent);
  const isQuiet = hr >= QUIET_START_HOUR || hr < QUIET_END_HOUR;
  if (isQuiet) {
    if (hasOutbox) return new Date(ref.getTime() + 180 * 60000); // Retry cap: max every 3h overnight if queued write
    const wake = new Date(ref.getTime());
    wake.setMinutes(0, 0, 0);
    if (hr >= QUIET_START_HOUR) wake.setDate(wake.getDate() + 1);
    wake.setHours(QUIET_END_HOUR);
    return wake;
  }
  return new Date(ref.getTime() + (urgent || hasOutbox ? URGENT_REFRESH_MINUTES : REFRESH_MINUTES) * 60000);
}

const KEYS = {
  cache: 'orbit.v4.snapshot',
  pendingRead: 'orbit.pendingRead',
  url: 'orbit.v2.url',
  token: 'orbit.v2.token',
  captureUrl: 'orbit.capture.url',
  captureToken: 'orbit.capture.token',
  finoraUrl: 'orbit.v2.finoraUrl',
  familyUrl: 'orbit.v2.familyUrl',
  yutoriUrl: 'orbit.v2.yutoriUrl',
  privateMode: 'orbit.v2.privateMode',
  plateBaseUrl: 'orbit.plates.baseUrl'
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

// Time-of-day × OLED Obsidian Black micro-atmosphere (background stays pitch black!)
function timeAtmosphere(hr) {
  if (hr >= 5 && hr < 11) {
    return { period: 'dawn', focusTag: 'MORNING FOCUS', stops: ['#0D0A10', '#030204', '#000000'], halo: '#E9C89A', haloAlpha: 0.11 };
  }
  if (hr >= 11 && hr < 17) {
    return { period: 'day', focusTag: 'MIDDAY FOCUS', stops: ['#080C12', '#020406', '#000000'], halo: '#8FA8C8', haloAlpha: 0.10 };
  }
  if (hr >= 17 && hr < 21) {
    return { period: 'dusk', focusTag: 'EVENING FOCUS', stops: ['#110A0E', '#040203', '#000000'], halo: '#E0A38A', haloAlpha: 0.12 };
  }
  return { period: 'night', focusTag: 'WIND-DOWN', stops: ['#020203', '#000000', '#000000'], halo: '#9EB2CC', haloAlpha: 0.06 };
}

// Mindful finance guardrail — never encourages emptying the entire remaining cap.
function mindfulFinance(f) {
  const days = Math.max(1, Number(f && f.daysLeft) || 1);
  const safe = Number(f && f.safeToSpend);
  const rawDaily = Number(f && f.dailyAllowance) || 0;
  if (!Number.isFinite(safe) || safe <= 0 || rawDaily <= 0) {
    return {
      overCap: true, targetDaily: 0, bufferReserve: 0, hardCapDaily: Math.max(0, Math.round(rawDaily)),
      heroText: 'Pause', unitText: 'non-essentials',
      cushionText: 'Past cap — pause optional spend'
    };
  }
  const bufferReserve = Math.round(safe * MINDFUL_BUFFER_RATIO);
  const targetDaily = Math.max(0, Math.round((safe - bufferReserve) / days));
  const tight = f.paceState === 'watch' || f.paceState === 'over';
  return {
    overCap: false,
    targetDaily: targetDaily,
    bufferReserve: bufferReserve,
    hardCapDaily: Math.round(rawDaily),
    heroText: formatInr(targetDaily),
    unitText: 'mindful/d',
    cushionText: (tight ? 'Tight · keeps ' : 'Saves ') + formatInrCompact(bufferReserve) + ' cushion'
  };
}

// Prioritize YUTORI activities that actually belong to the current time of day.
function prioritizeByTime(items, hr) {
  const list = Array.isArray(items) ? items.slice() : [];
  const score = function (name) {
    const s = String(name || '');
    if (hr >= 5 && hr < 11) {
      if (/morning|walk|water|news|plan/i.test(s)) return 0;
      if (/night|sleep|dinner/i.test(s)) return 8;
      return 2;
    }
    if (hr >= 11 && hr < 17) {
      if (/step|walk|water|lunch|focus|dashboard|task/i.test(s)) return 0;
      if (/morning|night|sleep/i.test(s)) return 8;
      return 2;
    }
    if (hr >= 17 && hr < 21) {
      if (/walk|step|water|dinner|read|review|dashboard/i.test(s)) return 0;
      if (/morning|news/i.test(s)) return 8;
      return 2;
    }
    // Night wind-down (21:00–04:59): demote morning/midday chores BEFORE matching "reset"!
    if (/morning|news|lunch|step/i.test(s)) return 9;
    if (/night|reflect|journal|read|sleep|reset|water/i.test(s)) return 0;
    return 3;
  };
  return list.sort(function (a, b) { return score(a) - score(b); });
}

function getEffectiveHour(simTime) {
  if (simTime && typeof simTime.hour === 'number') return simTime.hour + (Number(simTime.minute) || 0) / 60;
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
}

function dayStateKey(date) {
  const d = date || new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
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
      unreviewedIncludedInSpent: true, overCapBy: 0, topCategory: { name: 'Dining', amount: 6420, sharePct: 17 }, topCategoryDeltaPct: 18,
      recentTxns: [
        { id: 'DEMO-3', dateIso: '2026-12-18', dateShort: '18 Dec', merchant: 'Corner Bakery', category: 'Dining', amount: -420, type: 'expense', needsReview: true, passThrough: false },
        { id: 'DEMO-2', dateIso: '2026-12-17', dateShort: '17 Dec', merchant: 'City Metro', category: 'Transport', amount: -160, type: 'expense', needsReview: false, passThrough: false },
        { id: 'DEMO-1', dateIso: '2026-12-16', dateShort: '16 Dec', merchant: 'Fresh Market', category: 'Shopping', amount: -1280, type: 'expense', needsReview: false, passThrough: false }
      ],
      dailyNet: burn.map((v,i) => v === null ? null : dailyOut[i+1]), burnSeries: burn, idealSeries: ideal
    },
    family: {
      ok: true, hidden: false, childName: 'Aria', ageLabel: '6 weeks old', ageShort: '6w',
      statusTone: 'soon', careSeason: 'horizon', prepStatus: 'prep',
      prepAction: 'Prep: Book slot · Pack file', totalVaccines: 14, doneVaccines: 3, pctDone: 21,
      overdueCount: 0, nextTitle: 'Pentavalent-1 +2', nextDateIso: '2026-12-29',
      nextDateShort: '29 Dec', nextDayShort: 'Tue 29 Dec', daysUntil: 3,
      memoryDays: Array.from({length:30}, (_,i)=>i%3===1 && i<=25 ? 1 : 0),
      timelineOverdue: 0, memoryCount: 12, latestMemoryTitle: 'First Big Smile', daysSinceMemory: 4
    },
    yutori: {
      ok: true, completedToday: 3, dailyGoal: 5, missedToday: 1,
      remainingActivities: ['Water', 'Read'], openTasks: 2, dueTodayTasks: 1,
      dueTaskTitles: ['Log dinner walk'], activeDays7d: 6, streakDays: 6,
      rhythm30d: [1,2,0,4,3,5,5,0,2,4,3,4,5,1,4,0,3,3,5,1,4,3,2,2,4,3,5,1,4,3],
      todayState: 'flowing', rhythm7d: [2, 4, 3, 5, 1, 4, 3],
      sleepToday: 6.8, waterToday: 1.8, stepsToday: 7420,
      intention: 'Make room for what matters.'
    },
    brief: {
      source: 'rules', greeting: greetingForHour(now.getHours()),
      headline: '3 actions need attention',
      moneyStory: 'Pace is tight; review 2 dining items before trimming daily spend.',
      rhythmStory: '2 habits left tonight · 6d streak holding strong.',
      gentlePrompt: 'Visit in 3d — confirm slot and pack records calmly.',
      focusWorld: 'YUTORI',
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
  const accessory = config.runsInWidget && isLockFamily(config.widgetFamily);
  const defaultAccessory = config.widgetFamily === 'accessoryCircular' ? 'water' : 'next';
  const parsed = parseParam(accessory && !String(args.widgetParameter || '').trim() ? defaultAccessory : args.widgetParameter);
  const studio = readStudio();
  if (['cinema','details','finora-txns','actions'].includes(parsed.world) && !accessory &&
      studio.privacy === 'private') parsed.forcePrivate = true;
  // Never invoke Home Screen captures, shortcut output or manual sync from a lock widget.
  if (accessory && !['next', 'water', 'oxygen', 'brief', 'cinema', 'deck', 'family', 'yutori', 'finora'].includes(parsed.world)) {
    parsed.world = 'next';
  }

  if (parsed.world === 'refresh') {
    const flushed = isCaptureConfigured() ? await flushOutbox(WIDGET_TIMEOUT_SEC) : { sent: 0, remaining: readOutbox().length };
    const res = await fetchSnapshot(true);
    if (config.runsInApp) {
      await notifySimple(res.ok ? 'Orbit Refreshed' : 'Refresh Failed', res.ok ? ('Updated in ' + res.ms + 'ms.' + (flushed.sent ? (' · Synced ' + flushed.sent + ' queued item(s).') : '')) : (res.error || 'Using cache.'));
    } else if (typeof Script !== 'undefined' && Script.setShortcutOutput) {
      Script.setShortcutOutput(JSON.stringify({ ok: res.ok, cached: Boolean(res.cached), ms: res.ms || 0, synced: flushed.sent }));
    }
    Script.complete();
    return;
  }

  if (parsed.world === 'capture' && !config.runsInWidget) {
    await runSmartCaptureFlow();
    Script.complete();
    return;
  }

  if (parsed.world === 'brief-text') {
    const state = await loadSnapshotForWidget(false);
    const text = state.snapshot
      ? (state.freshness === 'stale' ? 'Cached · ' : '') + formatBriefText(state.snapshot, parsed.forcePrivate || getGlobalPrivate())
      : 'Orbit unavailable. Check the connection in Scriptable.';
    if (config.runsInApp) await notifySimple('Orbit · Next Up', text);
    else if (typeof Script !== 'undefined' && Script.setShortcutOutput) Script.setShortcutOutput(text);
    Script.complete();
    return;
  }

  if (config.runsInWidget) {
    const actionId = (args.widgetAction && args.widgetAction.id) ? String(args.widgetAction.id) : null;
    const isNavOnly = Boolean(actionId && (NAV_ONLY_ACTIONS.includes(actionId) ||
      /^detail_txn_[012]$|^preset_(cash|memory|cancel)$/.test(actionId)));
    let feedback = '';
    if (!accessory && parsed.world === 'actions' && actionId && actionId.startsWith('preset_')) {
      const masked = parsed.forcePrivate || getGlobalPrivate() || studio.privacy !== 'full' ||
        (parsed.style && parsed.style.privacy === 'discreet');
      if (!masked && isCaptureConfigured()) feedback = await handleFavorite(actionId);
    }
    if (!accessory && actionId === 'water_plus' && !(parsed.forcePrivate || getGlobalPrivate())) {
      const result = await logWaterOnce();
      feedback = result.ignored ? 'Already tapped' : result.ok ? 'Saved +500 ml' :
        result.queued ? 'Queued +500 ml' : 'Not saved';
    }
    const doneTap = actionId && actionId.startsWith('yutori_done_');
    if (!accessory && doneTap && ['details','finora-txns'].includes(parsed.world) &&
        isCaptureConfigured() && !(parsed.forcePrivate || getGlobalPrivate())) {
      feedback = await completeDisplayedItem(actionId);
    }
    const forceRefresh = !accessory && actionId === 'refresh';
    if (forceRefresh && isCaptureConfigured()) await flushOutbox(WIDGET_TIMEOUT_SEC);
    // A FINORA tap explicitly asks for the latest ledger. It never flushes queued writes.
    const details = parsed.world === 'details' || parsed.world === 'finora-txns';
    const refreshLedger = !accessory && details && actionId === 'detail_finora';
    const state = await loadSnapshotForWidget(forceRefresh || refreshLedger, {
      cacheOnly: isNavOnly || actionId === 'water_plus' || doneTap,
      refreshExpired: details && !accessory
    });
    state.feedback = feedback;
    const widget = buildWidget(parsed.world, config.widgetFamily || 'medium', state, parsed.forcePrivate, parsed.showAmounts, {
      actionId: actionId, mapOn: actionId === 'detail_map' ? args.widgetAction.isOn : undefined,
      simTime: parsed.simTime, invalidOption: parsed.invalidOption,
      initialCard: parsed.initialCard,
      studio, ...parsed.style,
      font: parsed.font, stepsGoal: parsed.stepsGoal, waterGoal: parsed.waterGoal, order: parsed.order,
      sky: parsed.sky,
      initialSheet: parsed.initialSheet
    });
    Script.setWidget(widget);
    Script.complete();
    return;
  }

  const qAction = (args.queryParameters && args.queryParameters.orbitAction) ? String(args.queryParameters.orbitAction).toLowerCase() : '';
  // Older Scriptable hosts only support URLs. Open a read-only medium preview.
  if (/^(cinema_(prev|next|yutori|finora|growing|detail)|detail_(prev|next|finora|yutori|growing|brief|map|history|list))$/.test(qAction)) {
    const world = qAction.startsWith('cinema_') ? 'cinema' : 'details';
    const refreshLedger = qAction === 'detail_finora';
    const cached = await loadSnapshotForWidget(refreshLedger, { cacheOnly: !refreshLedger });
    const preview = buildWidget(world, 'medium', cached, args.queryParameters.mask === '1', false, { actionId: qAction, privacy: args.queryParameters.discreet === '1' ? 'discreet' : undefined });
    await preview.presentMedium();
    Script.complete();
    return;
  }
  if (qAction === 'quick') {
    await runQuickLogMenu();
    Script.complete();
    return;
  }
  if (qAction && ['water', 'cash', 'memory', 'capture'].includes(qAction)) {
    await runDirectQuickAction(qAction);
    Script.complete();
    return;
  }

  await showStudioMenu();
  Script.complete();
}

function parseParam(raw) {
  const tokens = String(raw || '').toLowerCase().split(/[, ]+/).map(function (s) { return s.trim(); }).filter(Boolean);
  const baseToken = tokens[0] || 'finora';
  const parts = baseToken.split(':').map(function (s) { return s.trim(); }).filter(Boolean);
  const first = parts[0] || 'finora';
  const validWorlds = ['next', 'water', 'oxygen', 'cinema', 'finora-txns', 'details', 'actions', 'deck', 'finora', 'family', 'yutori', 'brief', 'refresh', 'brief-text', 'capture'];
  const validFlags = ['private', 'mask', 'amounts'];
  let forcePrivate = !validWorlds.includes(first) || parts.includes('private') || parts.includes('mask');
  let showAmounts = parts.includes('amounts');
  let simTime = null;
  let initialCard = null;
  let initialSheet = null;
  let pack = 'cinema';
  const style = {};
  let sky = 'natural';
  let font = 'editorial';
  let stepsGoal, waterGoal, order, invalidOption = false;

  if (parts.slice(1).some(function (p) { return !validFlags.includes(p); })) {
    return { world: 'brief', forcePrivate: true, showAmounts: false, simTime: null, initialCard: null, initialSheet: null, pack: 'cinema', font: 'editorial' };
  }

  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'private' || t === 'mask') {
      forcePrivate = true;
    } else if (t === 'amounts') {
      showAmounts = true;
    } else if (/^sim:\d{1,2}:\d{2}$/.test(t)) {
      const m = t.slice(4).split(':');
      const hr = parseInt(m[0], 10);
      const min = parseInt(m[1], 10);
      if (hr >= 0 && hr <= 23 && min >= 0 && min <= 59) simTime = { hour: hr, minute: min };
    } else if (/^steps:[1-9]\d{0,5}$/.test(t)) {
      stepsGoal = Number(t.slice(6));
    } else if (/^water:\d{1,2}(\.\d{1,2})?$/.test(t) && Number(t.slice(6)) > 0) {
      waterGoal = Number(t.slice(6));
    } else if (/^order:/.test(t) && t.slice(6).split('-').sort().join('-') === 'capture-cash-memory-water') {
      order = t.slice(6).split('-');
    } else if (/^card:[0-3]$/.test(t)) {
      initialCard = parseInt(t.slice(5), 10);
    } else if (/^sheet:(yutori|finora|growing)$/.test(t)) {
      initialSheet = t.slice(6);
    } else if (/^pack:(cinema|obsidian|aurora|minimal)$/.test(t)) {
      pack = style.pack = t.slice(5);
    } else if (/^(progress|density|landscape|focus|background):/.test(t) && ORBIT_STUDIO[t.split(':')[0]].includes(t.slice(t.indexOf(':') + 1))) {
      style[t.split(':')[0]] = t.split(':')[1];
    } else if (t === 'discreet') {
      style.privacy = 'discreet';
    } else if (/^sky:(natural|universe|minimal)$/.test(t)) {
      sky = t.slice(4);
    } else if (/^font:(editorial|modern|compact)$/.test(t)) {
      font = t.slice(5);
    } else {
      forcePrivate = true;
      invalidOption = true;
      showAmounts = false;
    }
  }

  return {
    world: validWorlds.includes(first) ? first : 'brief',
    forcePrivate: forcePrivate, invalidOption,
    showAmounts: showAmounts,
    simTime: simTime,
    initialCard: initialCard,
    initialSheet: initialSheet,
    sky: sky,
    pack: pack, style,
    font: font, stepsGoal, waterGoal, order
  };
}

// ============================================================================
// UI Deck State Storage (Isolated from Keychain secrets & snapshot cache)
// ============================================================================

function deckStatePath() {
  const fm = FileManager.local();
  const baseDir = (typeof fm.libraryDirectory === 'function') ? fm.libraryDirectory() : fm.documentsDirectory();
  const dir = fm.joinPath(baseDir, 'OrbitState');
  if (!fm.fileExists(dir) && typeof fm.createDirectory === 'function') {
    fm.createDirectory(dir, true);
  }
  const name = (typeof Script !== 'undefined' && typeof Script.name === 'function') ? Script.name() : 'Orbit';
  return fm.joinPath(dir, encodeURIComponent(name || 'Orbit') + '.json');
}

function readDeckState(defaults) {
  const fm = FileManager.local();
  const path = deckStatePath();
  if (!fm.fileExists(path)) return Object.assign({}, defaults);
  // Keep malformed files intact for recovery rather than silently clobbering.
  const raw = fm.readString(path);
  const saved = JSON.parse(raw);
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
    throw new Error('Malformed Orbit UI state');
  }
  return Object.assign({}, defaults, saved);
}

function writeDeckState(state) {
  const fm = FileManager.local();
  if (typeof fm.writeString === 'function') {
    fm.writeString(deckStatePath(), JSON.stringify(state));
  }
}

function outboxFilePath() {
  const fm = FileManager.local();
  const baseDir = (typeof fm.libraryDirectory === 'function') ? fm.libraryDirectory() : fm.documentsDirectory();
  const dir = fm.joinPath(baseDir, 'OrbitState');
  if (!fm.fileExists(dir) && typeof fm.createDirectory === 'function') fm.createDirectory(dir, true);
  return fm.joinPath(dir, 'OrbitOutbox.json');
}

function readOutbox() {
  try {
    const fm = FileManager.local();
    const p = outboxFilePath();
    if (!fm.fileExists(p)) return [];
    const arr = JSON.parse(fm.readString(p));
    if (!Array.isArray(arr)) return [];
    // Migrate dates from widgets installed before ISO padding was added.
    return arr.map(item => {
      if (item && typeof item.localDate === 'string') {
        item.localDate = item.localDate.replace(/^(\d{4})-(\d{1,2})-(\d{1,2})$/,
          (_, y, m, d) => y + '-' + m.padStart(2, '0') + '-' + d.padStart(2, '0'));
      }
      return item;
    });
  } catch (_) {
    return [];
  }
}

function writeOutbox(items) {
  const fm = FileManager.local();
  if (typeof fm.writeString === 'function') {
    fm.writeString(outboxFilePath(), JSON.stringify(items || []));
  }
}

function makeRequestId() {
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function enqueueOutbox(payload) {
  const items = readOutbox();
  const entry = Object.assign({}, payload, {
    requestId: payload.requestId || makeRequestId(),
    queuedAt: new Date().toISOString()
  });
  // Never store tokens or secrets inside the outbox file!
  delete entry.token;
  if (items.some(it => it.requestId === entry.requestId)) return entry;
  if (items.length >= OUTBOX_MAX_ITEMS) return null;
  items.push(entry);
  writeOutbox(items);
  return entry;
}

function isCaptureConfigured() {
  return validBridge(getKey(KEYS.captureUrl), getKey(KEYS.captureToken));
}

// Shared strict HTTPS POST JSON helper (used by both Read Bridge & Capture Gateway).
async function httpPostJson(url, body, timeoutSec, allowedErrors) {
  const started = Date.now();
  try {
    const req = new Request(url);
    req.method = 'POST';
    req.timeoutInterval = timeoutSec || WIDGET_TIMEOUT_SEC;
    req.headers = { 'Content-Type': 'application/json' };
    req.body = JSON.stringify(body);
    const raw = await req.loadString();
    const ms = Date.now() - started;
    const status = (req.response && req.response.statusCode) || 0;
    const trimmed = String(raw || '').trim();
    if (status === 401 || status === 403) return { ok: false, error: 'UNAUTHORIZED', ms, status };
    if (status < 200 || status >= 300) return { ok: false, error: 'HTTP ' + status, ms, status };
    if (trimmed.length > 100000) return { ok: false, error: 'INVALID_RESPONSE', ms, status };
    if (!trimmed) return { ok: false, error: 'EMPTY_RESPONSE (HTTP ' + status + ')', ms, status };
    if (/^<!doctype|^<html/i.test(trimmed)) {
      return { ok: false, error: 'HTML_RESPONSE (HTTP ' + status + ') — Check Web App access is "Anyone" and URL ends in /exec', ms, status };
    }
    let data = null;
    try { data = JSON.parse(trimmed); }
    catch (_) { return { ok: false, error: 'INVALID_JSON (HTTP ' + status + ')', ms, status }; }
    if (!data || data.ok !== true) {
      const reason = data && data.error;
      const err = (allowedErrors && allowedErrors.includes(reason)) ? reason : (reason || 'SERVER_ERROR');
      return { ok: false, error: err, ms, status };
    }
    return { ok: true, data, ms, status };
  } catch (err) {
    const tag = (err && err.name) ? String(err.name).replace(/[^A-Za-z0-9_]/g, '').slice(0, 24) : 'NETWORK';
    return { ok: false, error: 'REQUEST_ERROR (' + (tag || 'NETWORK') + ')', ms: Date.now() - started };
  }
}

async function postCaptureGateway(payload, timeoutSec, credentials) {
  const url = credentials ? credentials.url : getKey(KEYS.captureUrl);
  const token = credentials ? credentials.token : getKey(KEYS.captureToken);
  if (!validBridge(url, token)) return { ok: false, error: 'CAPTURE_NOT_CONFIGURED' };
  const res = await httpPostJson(url, Object.assign({}, payload, { token: token }), timeoutSec || APP_TIMEOUT_SEC);
  if (!res.ok) return { ok: false, error: res.error, ms: res.ms, status: res.status };
  return Object.assign({ ms: res.ms }, res.data);
}

// Record the tap before awaiting the network so two rapid taps share one attempt.
async function logWaterOnce() {
  const fm = FileManager.local();
  const path = outboxFilePath().replace('OrbitOutbox.json', 'OrbitWaterTap.json');
  const now = Date.now();
  let last = 0;
  try { if (fm.fileExists(path)) last = Number(fm.readString(path)); } catch (_) {}
  if (now >= last && now - last < 4500) return { ignored: true };
  fm.writeString(path, String(now));
  const result = await submitCaptureWithOutbox({
    action: 'yutori_water_add', litres: 0.5, note: 'Quick log', localDate: dayStateKey()
  }, 4);
  if (!result.ok && !result.queued) fm.writeString(path, '0');
  return result;
}

// Remove by stable ID, never by a position that could change while the sheet is open.
function cancelQueuedRetry(id) {
  const items = readOutbox();
  const entry = items.find(item => item.requestId === id);
  if (!id || !entry) return false;
  writeOutbox(items.filter(item => item.requestId !== id));
  const key = entry.action === 'yutori_task_complete' ? 'T:' + entry.taskId :
    entry.action === 'yutori_habit_log' ? 'A:' + entry.activityId : '';
  if (key && entry.localDate === dayStateKey()) {
    const st = readDetailState();
    st.doneIds = st.doneIds.filter(done => done !== key);
    writeDetailState(st);
  }
  return true;
}

async function reviewQueue() {
  const pending = readOutbox();
  if (!pending.length) return notifySimple('Orbit', 'Nothing queued.');
  const menu = new Alert();
  menu.title = 'Cancel a retry';
  menu.message = 'This removes a local retry only. A timed-out request may already have reached Sheets.';
  pending.forEach(item => menu.addAction(item.action.replace(/_/g, ' ') + ' · ' + new Date(item.queuedAt).toLocaleString()));
  menu.addCancelAction('Keep all');
  const idx = await menu.presentSheet();
  if (idx < 0) return;
  const removed = cancelQueuedRetry(pending[idx].requestId);
  await notifySimple('Orbit', removed ? 'Retry cancelled.' : 'Item is no longer queued.');
}

// Capture and the read bridge are separate deployments. A successful write
// requires the next snapshot to bypass both caches, even after an offline retry.
function requestFreshRead() {
  try { Keychain.set(KEYS.pendingRead, makeRequestId()); } catch (_) {}
}

async function submitCaptureWithOutbox(payload, timeoutSec) {
  const entry = Object.assign({ localDate: dayStateKey() }, payload, { requestId: payload.requestId || makeRequestId() });
  delete entry.token;
  if (!isCaptureConfigured()) {
    if (!enqueueOutbox(entry)) return { ok: false, queued: false, error: 'OUTBOX_FULL' };
    return { ok: false, queued: true, error: 'CAPTURE_NOT_CONFIGURED', requestId: entry.requestId };
  }
  const res = await postCaptureGateway(entry, timeoutSec || APP_TIMEOUT_SEC);
  if (res.ok) {
    requestFreshRead();
    return { ok: true, queued: false, duplicate: Boolean(res.duplicate), data: res, requestId: entry.requestId };
  }
  // Keep retryable failures in outbox; never retain auth-rejected or malformed payloads blindly
  if (!['UNAUTHORIZED', 'INVALID_ACTION', 'INVALID_AMOUNT', 'INVALID_LITRES', 'INVALID_REQUEST'].includes(res.error)) {
    if (!enqueueOutbox(entry)) return { ok: false, queued: false, error: 'OUTBOX_FULL' };
    return { ok: false, queued: true, error: res.error, requestId: entry.requestId };
  }
  return { ok: false, queued: false, error: res.error, requestId: entry.requestId };
}

async function flushOutbox(timeoutSec) {
  const items = readOutbox();
  if (!items.length || !isCaptureConfigured()) return { sent: 0, remaining: items.length };
  const sentIds = new Set();
  let error;
  for (let i = 0; i < items.length; i++) {
    const res = await postCaptureGateway(items[i], timeoutSec || WIDGET_TIMEOUT_SEC);
    if (res.ok) sentIds.add(items[i].requestId);
    else if (res.error === 'UNAUTHORIZED') { error = res.error; break; }
  }
  if (sentIds.size) requestFreshRead();
  const keep = readOutbox().filter(item => !sentIds.has(item.requestId));
  writeOutbox(keep);
  return { sent: sentIds.size, remaining: keep.length, error };
}

// Reconcilable pending water: derived strictly from today's unsynced Outbox entries.
// Eliminates double-counting once flushOutbox() + Bridge refresh bring back the synced value!
function getOptimisticWaterBonus() {
  const today = dayStateKey();
  const items = readOutbox();
  let sum = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it || it.action !== 'yutori_water_add') continue;
    const itemDay = it.localDate || (typeof it.queuedAt === 'string' ? dayStateKey(new Date(it.queuedAt)) : today);
    if (itemDay === today && Number.isFinite(Number(it.litres))) {
      sum += Number(it.litres);
    }
  }
  return Math.round(sum * 100) / 100;
}

function applyDeckAction(actionId, initialCard) {
  const todayKey = dayStateKey();
  const defaults = {
    index: typeof initialCard === 'number' ? initialCard : 0,
    detail: false,
    viewDate: todayKey,
    waterBonus: 0
  };
  let saved = defaults;
  try {
    saved = readDeckState(defaults);
  } catch (_) {
    return defaults;
  }
  let dirty = false;
  if (saved.viewDate !== todayKey) {
    saved.detail = false;
    saved.waterBonus = 0;
    saved.viewDate = todayKey;
    dirty = true;
  }
  if (actionId === 'next') {
    saved.index = ((saved.index || 0) + 1) % DECK_CARD_COUNT;
    saved.detail = false;
    dirty = true;
  } else if (actionId === 'prev') {
    saved.index = ((saved.index || 0) + DECK_CARD_COUNT - 1) % DECK_CARD_COUNT;
    saved.detail = false;
    dirty = true;
  } else if (actionId === 'details') {
    saved.detail = true;
    dirty = true;
  } else if (actionId === 'back') {
    saved.detail = false;
    dirty = true;
  } else if (actionId && /^card_[0-3]$/.test(actionId)) {
    saved.index = parseInt(actionId.slice(5), 10);
    saved.detail = false;
    dirty = true;
  }
  saved.index = Math.max(0, Math.min(DECK_CARD_COUNT - 1, Number(saved.index) || 0));
  if (dirty) {
    try { writeDeckState(saved); } catch (_) { /* read-only sandbox fallback */ }
  }
  return saved;
}

// ============================================================================
// Data Loading & Stale-While-Revalidate Cache
// ============================================================================

// Keep only a bounded last-good response in Keychain. Never put personal records
// in Scriptable Documents or fall back to an unprotected file on storage failure.
function discardCache() {
  if (Keychain.contains(KEYS.cache)) Keychain.remove(KEYS.cache);
}

function validSnapshot(data) {
  return data && data.ok === true && typeof data.generatedAt === 'string' && Number.isFinite(Date.parse(data.generatedAt)) &&
    Date.parse(data.generatedAt) <= Date.now() + 300000 &&
    ['finora', 'family', 'yutori'].every(k => data[k] && typeof data[k].ok === 'boolean');
}

function readCache() {
  try {
    const raw = getKey(KEYS.cache);
    if (!raw) return null;
    const snapshot = JSON.parse(raw);
    if (validSnapshot(snapshot) && cacheAgeMinutes(snapshot) < MAX_STALE_MINUTES) return snapshot;
    discardCache();
  } catch (_) { /* A locked device can temporarily deny Keychain access. */ }
  return null;
}

function writeCache(snapshot) {
  try {
    const raw = JSON.stringify(snapshot);
    if (raw.length > 16384) return discardCache();
    Keychain.set(KEYS.cache, raw);
  } catch (_) {
    // Never retain an older, less restricted result after a failed refresh.
    discardCache();
  }
}

function validBridge(url, token) {
  return /^https:\/\/script\.google\.com\/(?:a\/macros\/[a-z0-9.-]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/i.test(url) &&
    /^[\x21-\x7e]{24,512}$/.test(token);
}

function validAppUrl(url) {
  return url.length <= 2048 && /^https:\/\/[a-z0-9.-]+(?::\d{1,5})?(?:[/?#][^\s\\]*)?$/i.test(url);
}

function isConfigured() {
  return validBridge(getKey(KEYS.url), getKey(KEYS.token));
}

function getKey(k) { return Keychain.contains(k) ? String(Keychain.get(k) || '').trim() : ''; }
function getGlobalPrivate() { return getKey(KEYS.privateMode) === 'true'; }
function cacheAgeMinutes(snap) {
  if (!snap || !snap.generatedAt) return Infinity;
  const t = Date.parse(snap.generatedAt);
  return Number.isFinite(t) ? Math.max(0, (Date.now() - t) / 60000) : Infinity;
}

async function postBridge(payload, timeoutSec, credentials) {
  const {url, token} = credentials || {url: getKey(KEYS.url), token: getKey(KEYS.token)};
  if (!validBridge(url, token)) return { ok: false, error: 'INVALID_CREDENTIALS' };
  const res = await httpPostJson(url, Object.assign({}, payload, { token: token }), timeoutSec || WIDGET_TIMEOUT_SEC, ['UNAUTHORIZED', 'BRIDGE_NOT_CONFIGURED', 'INVALID_REQUEST']);
  if (!res.ok) {
    const mapped = ['UNAUTHORIZED', 'BRIDGE_NOT_CONFIGURED', 'INVALID_REQUEST', 'INTERNAL_ERROR', 'SERVER_ERROR'].includes(res.error) || /^(HTTP |EMPTY_|HTML_|INVALID_JSON|INVALID_RESPONSE|REQUEST_ERROR)/.test(res.error) ? res.error : 'BRIDGE_ERROR';
    return { ok: false, error: mapped, ms: res.ms, status: res.status };
  }
  return res;
}

async function fetchSnapshot(forceServer, opts) {
  const credentials = opts && opts.credentials;
  if (!credentials && !isConfigured()) return { ok: false, error: 'NOT_CONFIGURED' };
  const timeoutSec = (opts && opts.timeoutSec) || (config.runsInWidget ? WIDGET_TIMEOUT_SEC : APP_TIMEOUT_SEC);
  const pending = !credentials && getKey(KEYS.pendingRead);
  const res = await postBridge({ action: 'snapshot', world: 'all', force: Boolean(forceServer || pending) }, timeoutSec, credentials);
  if (!res.ok) {
    if (!credentials && ['UNAUTHORIZED', 'BRIDGE_NOT_CONFIGURED'].includes(res.error)) discardCache();
    return res;
  }
  if (!validSnapshot(res.data)) return { ok: false, error: 'INVALID_SNAPSHOT' };
  const data = res.data;
  data.fetchedAt = new Date().toISOString();
  data.fetchMs = res.ms;
  data.demo = false;
  if (!credentials) {
    writeCache(data);
    // Do not clear a newer capture that arrived during this network request.
    if (pending && !data.cached && getKey(KEYS.pendingRead) === pending) {
      try { Keychain.remove(KEYS.pendingRead); } catch (_) {}
    }
  }
  return { ok: true, snapshot: data, ms: res.ms, cached: Boolean(data.cached) };
}

async function loadSnapshotForWidget(force, opts) {
  if (!isConfigured()) {
    if (getKey(KEYS.url) || getKey(KEYS.token)) return { snapshot: null, freshness: 'offline' };
    return { snapshot: demoSnapshot(), freshness: 'demo', ageMin: 0 };
  }
  const cached = readCache();
  const age = cacheAgeMinutes(cached);
  const newDay = cached && !(opts && opts.cacheOnly) && dayStateKey(new Date(cached.generatedAt)) !== dayStateKey();
  const mustRead = force || getKey(KEYS.pendingRead) || newDay;
  if (!mustRead && cached && (age < SOFT_STALE_MINUTES || (opts && opts.cacheOnly))) {
    return { snapshot: cached, freshness: age < SOFT_STALE_MINUTES ? 'live' : 'stale', ageMin: age };
  }
  const res = await fetchSnapshot(Boolean(mustRead || (opts && opts.refreshExpired)));
  if (res.ok && res.snapshot) {
    const ageMin = cacheAgeMinutes(res.snapshot);
    return { snapshot: res.snapshot, freshness: ageMin < SOFT_STALE_MINUTES ? 'live' : 'stale', ageMin };
  }
  if (cached && !['UNAUTHORIZED', 'BRIDGE_NOT_CONFIGURED'].includes(res.error)) {
    return { snapshot: cached, freshness: 'stale', ageMin: age, lastError: res.error };
  }
  return { snapshot: null, freshness: 'offline', ageMin: 0, lastError: res.error };
}

// ============================================================================
// Widget Router
// ============================================================================

function widgetStatus(state, isPrivate) {
  if (isPrivate) return 'Private';
  if (state.feedback) return state.feedback;
  const count = readOutbox().length;
  if (count) return count + ' queued';
  if (state.freshness === 'offline') return 'Offline';
  if (state.freshness === 'stale') return 'Cached · ' + Math.floor(state.ageMin || 0) + 'm';
  if (state.freshness === 'demo') return 'Sample';
  return '';
}

function buildWidget(world, family, state, forcePrivate, showAmounts, opts) {
  let snap = state.snapshot;
  const usesStudio = !isLockFamily(family) && ['cinema','details','finora-txns','actions'].includes(world);
  const prefs = usesStudio ? ((opts && opts.studio) || readStudio()) : {};
  opts = Object.assign({}, prefs, opts || {});
  opts.privacy = prefs.privacy === 'private' ? 'private' : opts.privacy || prefs.privacy;
  opts.stepsGoal = opts.stepsGoal || prefs.stepsGoal;
  opts.waterGoal = opts.waterGoal || prefs.waterGoal;
  const isPrivate = Boolean(forcePrivate || getGlobalPrivate() || prefs.privacy === 'private');
  if (usesStudio && snap && (opts.privacy === 'discreet' || prefs.privacy === 'discreet')) {
    snap = Object.assign({}, snap, {
      family:{ok:!!(snap.family && snap.family.ok),hidden:true},
      finora:{ok:!!(snap.finora && snap.finora.ok),hidden:true,safeToSpend:null},
      brief:{headline:'Discreet view'}
    });
    opts.discreet = true;
  }
  const w = new ListWidget();
  const effectiveHour = getEffectiveHour(opts && opts.simTime);
  const fam = (snap && snap.family) || {};
  const fin = (snap && snap.finora) || {};
  const isUrgent = Boolean(fam.overdueCount > 0 || fam.daysUntil === 0 || fin.paceState === 'over');
  w.refreshAfterDate = nextRefreshDate(new Date(), { simHour: effectiveHour, urgent: isUrgent, hasOutbox: readOutbox().length > 0 });

  if (isLockFamily(family)) return buildLockAccessory(w, family, world, state, effectiveHour, isPrivate);
  if (usesStudio) opts.paper = wallpaperImage(world,family,opts.background);
  if (usesStudio && opts.background === 'transparent') {
    // Scriptable keeps the configured artwork as the system fallback on older OS versions.
    try { w.backgroundStyle = 'transparent'; } catch (_) {}
  }
  if (snap && snap.generatedAt && dayStateKey(new Date(snap.generatedAt)) !== dayStateKey()) {
    state = Object.assign({}, state, { freshness: 'stale' });
  }
  if (['next', 'water', 'oxygen'].includes(world)) {
    w.addText('Use this parameter on the Lock Screen');
    return w;
  }

  // A withheld percentage is unknown. Never substitute a full budget for missing data.
  if (snap && world === 'finora' && snap.finora.hidden) {
    w.addText('FINORA · Private');
    return w;
  }
  if (world === 'actions') return buildQuickActionsWidget(w, snap, family, isPrivate, state, opts);
  if (!snap || (world !== 'brief' && world !== 'deck' && world !== 'cinema' && world !== 'finora-txns' && world !== 'details' && !snap[world].ok)) {
    w.addText('Orbit unavailable');
    return w;
  }
  if (world === 'finora-txns' || world === 'details') return buildDetailDeckWidget(w, snap, state, isPrivate, family, effectiveHour, opts);
  // An activity or commitment title may itself contain private text.
  if (isPrivate && (world === 'yutori' || world === 'deck' || world === 'cinema' || world === 'finora-txns' || world === 'details')) {
    snap = Object.assign({}, snap, {
      yutori: Object.assign({}, snap.yutori, { remainingActivities: [], remainingItems: [], dueTaskTitles: [], dueTasks: [], intention: '' })
    });
  }
  const targetUrl = world === 'finora' ? website('finora')
    : world === 'family' ? website('family')
      : world === 'yutori' ? website('yutori')
        : (website('yutori') || website('finora') || website('family'));
  if (world !== 'deck' && world !== 'cinema' && world !== 'finora-txns' && world !== 'details' && world !== 'actions' && validAppUrl(targetUrl)) w.url = targetUrl;

  if (world === 'cinema') {
    if (family && family !== 'medium') {
      w.backgroundColor = hex('#06070A', 1);
      w.setPadding(12, 14, 12, 14);
      const hint = w.addText('Use Medium size for Orbit Cinema');
      hint.font = Font.semiboldSystemFont(12);
      hint.textColor = hex(PALETTE.textPrimary, 0.92);
      return w;
    }
    return buildCinemaMedium(w, snap, state, isPrivate, effectiveHour, opts);
  }
  if (world === 'deck') return buildDeckMedium(w, snap, state, isPrivate, effectiveHour, opts);
  if (world === 'finora') return family === 'small' ? buildFinoraSmall(w, snap, state, isPrivate) : buildFinoraMedium(w, snap, state, isPrivate);
  if (world === 'family') return family === 'medium' ? buildFamilyMedium(w, snap, state, isPrivate) : buildFamilySmall(w, snap, state, isPrivate);
  if (world === 'yutori') return family === 'medium' ? buildYutoriMedium(w, snap, state, isPrivate) : buildYutoriSmall(w, snap, state, isPrivate);
  return buildNextUpMedium(w, snap, state, isPrivate);
}


// ============================================================================
// Companion Widgets: FINORA Recent 3 (`finora-txns`) & Quick Actions (`actions`)
// ============================================================================

function orbitNavigationUrl(id, masked, discreet) {
  return orbitQuickActionUrl(id) + (masked ? '&mask=1' : discreet ? '&discreet=1' : '');
}

function orbitQuickActionUrl(action) {
  const safe = String(action || '').replace(/[^a-z_]/gi, '');
  if (!safe) return '';
  if (typeof URLScheme !== 'undefined' && typeof URLScheme.forRunningScript === 'function') {
    const base = URLScheme.forRunningScript();
    return base + (base.includes('?') ? '&' : '?') + 'orbitAction=' + encodeURIComponent(safe);
  }
  const name = (typeof Script !== 'undefined' && Script.name) ? Script.name() : 'Orbit';
  return 'scriptable:///run/' + encodeURIComponent(name) + '?orbitAction=' + encodeURIComponent(safe);
}

// BEGIN SHARED WATERSHED — edit here, then run node orbit/sync-preview.cjs.
// All dimensions below are in the camera-locked 370 × 168 composition.
// The photographs already include a small planet. Rebuild that patch of sky
// from the local sky colours before placing a moon, stars or a rare visitor.
const WATERSHED = {
  slotMinutes: 30,
  visitorChance: 0.12,
  discoveryChance: 0.44,
  // RGB samples above and below the baked planet, at y = 8.5 and 20.5.
  skyPatch: {
    yutori_dawn: [80,92,130,109,110,138], yutori_dusk: [96,121,146,122,140,159],
    yutori_night: [30,42,58,38,50,70], yutori_complete: [115,137,151,139,154,164],
    finora_dawn: [173,172,197,191,185,201], finora_dusk: [104,117,140,126,130,148],
    finora_night: [19,23,34,26,30,42], finora_tight: [89,100,120,104,110,127],
    finora_over: [75,80,92,84,88,100]
  },
  // Bounds stay clear of the ridgelines, treetops and status text.
  views: {
    yutori: { sky: [110, 304], mist: [237, 102, 17], light: [257, 130] },
    finora: { sky: [125, 295], mist: [209, 117, 31] },
    growing: { mist: [274, 78, 14], light: [257, 114] }
  },
  cloudStrength: 1, mistStrength: 1, waterStrength: 1,
  starCount: 29, maxFireflies: 6
};

function getMoonPhase(date) {
  const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
  const synodic = 29.530588853 * 86400000;
  return (((date.getTime() - ref) % synodic) + synodic) % synodic / synodic;
}

function watershedTimePhase(hr) {
  if (hr >= 5.5 && hr < 9) return 'dawn';
  if (hr >= 9 && hr < 17) return 'day';
  if (hr >= 17 && hr < 20.5) return 'dusk';
  return 'night';
}

function watershedMoonEvent(hr, date, lunar) {
  if (watershedTimePhase(hr) !== 'night') return 'none';
  const moon = lunar === undefined ? getMoonPhase(date) : lunar;
  if (moon < 0.08 || moon > 0.92) return 'new';
  if (moon >= 0.42 && moon <= 0.58) return 'full';
  return 'none';
}

// Stable across JS engines, independent of the order scenes are visited.
function orbitNoise(seed) {
  let x = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

// Local clock and estimated synodic phase, not a location-specific ephemeris.
// Only the preview supplies overrides. A navigation tap never re-rolls a scene.
function watershedState(date, hr, mode, override) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const step = WATERSHED.slotMinutes;
  const minutes = Math.floor((hr * 60 + 1e-6) / step) * step;
  const hour = minutes / 60;
  const slot = day * 1440 + minutes;
  const instant = new Date(date.getTime());
  instant.setHours(Math.floor(hour), minutes % 60, 0, 0);
  const phase = watershedTimePhase(hour);
  const night = phase === 'night';
  const minimal = mode === 'minimal';
  const lunar = override && typeof override.lunar === 'number' ? override.lunar : getMoonPhase(instant);
  const illumination = (1 - Math.cos(2 * Math.PI * lunar)) / 2;
  // Moon transit shifts through the day with phase. Use a short arc above
  // the mountains so a late-rising moon is absent in the early evening.
  const delta = ((hour - 24 * lunar + 24) % 24) - 12;
  const moonEvent = watershedMoonEvent(hour, instant, lunar);
  const moonUp = !minimal && phase !== 'day' && moonEvent !== 'new' && illumination > 0.06 && Math.abs(delta) < 5.65;
  const skyDay = day - (hour < 5.5 ? 1 : 0);
  const visitor = mode === 'universe' && night && orbitNoise(skyDay + 93) < WATERSHED.visitorChance;
  const haze = 0.25 + 0.45 * orbitNoise(day) + 0.25 * Math.sin(hour * 0.47 + day);
  let event = 'none';
  if (!minimal && Math.floor(slot / step) % 2 === day % 2 && orbitNoise(slot + 5) < WATERSHED.discoveryChance) {
    const pick = orbitNoise(slot + 7);
    if (moonEvent === 'new') event = 'meteor';
    else if (phase === 'day') event = pick < 0.32 ? 'birds' : pick < 0.58 ? 'boat' : 'butterfly';
    else if (!night) event = pick < 0.38 ? 'birds' : pick < 0.7 ? 'boat' : 'smoke';
    else if (hour > 20 && hour < 23 && pick < 0.55) event = 'smoke';
  }
  if (visitor) event = 'visitor';
  if (!minimal && override && override.event) event = override.event;
  return { phase, hour, slot, day, month: date.getMonth(), night, minimal, haze, lunar, illumination,
    moonUp: moonUp && event !== 'visitor', delta, event, wind: orbitNoise(day + 31) < 0.5 ? -1 : 1 };
}

// Both drawing adapters receive the same geometry. Time in seconds is zero
// for every Scriptable render and for a paused browser preview.
function paintWatershed(p, env, scene, seconds) {
  const cfg = WATERSHED;
  const view = cfg.views[scene.sheet];
  const { phase, hour, day, slot, haze, wind, night, event, illumination } = env;
  const dawn = phase === 'dawn';
  const dusk = phase === 'dusk';
  const daylit = phase === 'day';
  const t = seconds || 0;
  const noise = k => orbitNoise(slot + k);
  const wave = (k, speed) => Math.sin(noise(k) * 6.283 + t * speed);
  const ink = (a) => Math.max(0, Math.min(1, a));
  const ellipse = (x, y, rx, ry, color, opacity) => {
    if (opacity > 0.001 && rx > 0 && ry > 0) p.ellipse(x, y, rx, ry, color, ink(opacity));
  };
  function glow(x, y, rx, ry, color, strength, count) {
    const n = count || 7;
    for (let i = n; i > 0; --i) {
      const r = i / n;
      ellipse(x, y, rx * r, ry * r, color, strength * (1.1 - r) * 2 / n);
    }
  }
  function line(x, y, dx, dy, color, alpha, width) {
    if (alpha > 0.001) p.line(x, y, x + dx, y + dy, color, ink(alpha), width);
  }
  const patch = cfg.skyPatch[scene.plate.replace('.jpg', '')];
  if (patch && (event !== 'visitor' || scene.detail)) {
    const center = scene.sheet === 'yutori' ? 14.5 : 12.5;
    for (let dy = -6; dy <= 6; ++dy) {
      const y = center + dy;
      const u = (y - 8.5) / 12;
      const rgb = [0, 1, 2].map(i => ('0' + Math.round(patch[i] + u * (patch[i+3] - patch[i])).toString(16)).slice(-2)).join('');
      const r = 9 - 0.13 * dy * dy;
      line(292-r, y, 2*r, 0, '#' + rgb, Math.min(1, (7-Math.abs(dy))*0.52), 1.48);
    }
  }
  if (scene.detail) return;
  // Minimal keeps the landscape and existing progress cues, with no weather.
  if (env.minimal) {
    if (scene.sheet === 'yutori' && scene.goal) ellipse(256.5,130.2,1.4,1.4,'#eefff8',0.88);
    return;
  }

  // Anchor clusters to the rocky overlook and the sapling in the grove.
  const life = scene.life;
  if (scene.seasonal) {
    const season = Math.floor(((env.month + 1) % 12) / 3);
    const tint = ['#e6f4ff','#ffc4da','#fff0a9','#ffb662'][season];
    glow(306, 46, 128, 86, tint, 0.1);
    for (let k = 0; k < 15; k++) {
      const u = (orbitNoise(k + 113) + t * 0.04) % 1;
      const x = 193 + orbitNoise(k + 55) * 155 + wave(k, 0.7) * 4;
      ellipse(x, 14 + 100*u, season ? 1 : 0.65, 0.54, tint, Math.sin(Math.PI*u)*0.65);
    }
  }
  if (life && scene.sheet === 'yutori') {
    const flowers = Math.min(28, life.active + Math.floor(life.streak / 3));
    for (let i = 0; i < flowers; i++) {
      const x = 286 + orbitNoise(73+i)*73;
      const y = 119 - (x-286)*0.16 + orbitNoise(831+i)*13;
      line(x,y,0.8,4,'#8cab65',0.63,0.58);
      const c = i%3 ? '#ffd887' : '#efe1fc';
      ellipse(x,y,1.1,0.75,c,0.88);
      ellipse(x-0.55,y-0.64,0.56,0.6,c,0.77);
    }
    if (life.streak >= 7 && !daylit) {
      const flight = ((t + 0.7) % 18) / 1.4;
      if (flight < 1) {
        const x = 343 - flight*77, y = 12 + flight*33, fade = Math.sin(flight*Math.PI);
        for (let j=0;j<7;j++) line(x+j*3,y-j*1.3,3,-1.3,'#fff2cf',fade*(0.89-j*0.12),0.85);
        glow(x,y,4,4,'#fff7ca',fade*0.75);
      }
    }
  } else if (life && scene.sheet === 'finora') {
    const stress = ink(-life.gap / 18);
    if (stress > 0) {
      for (let i=0;i<4;i++) glow(240+i*26+wave(i,0.25)*5,83+i*6,67,15,'#adbfce',stress*0.19);
    } else if (life.gap > 0) {
      glow(284,50,100,55,night ? '#71eabd' : '#ffc168',0.1+ink(life.gap/20)*0.29);
    }
  } else if (life && scene.sheet === 'growing') {
    const blooms = Math.round(life.growth * 32);
    for (let i=0;i<blooms;i++) {
      const y = 47 + orbitNoise(751+i)*43;
      const x = 223 + (orbitNoise(328+i)-0.5)*(y-28);
      ellipse(x+1,y,2.6,1.05,'#a5d889',0.48);
      ellipse(x,y,1.24,1.12,'#f7b9d4',0.8);
      ellipse(x+0.43,y-0.6,0.7,0.67,'#fff0db',0.96);
    }
    if (life.soon) {
      glow(257,115,26,24,'#ffad46',0.7);
      glow(257,115,7,8,'#fff5ba',0.95);
    }
  }
  const sky = view.sky;
  const rainy = scene.plate === 'finora_over.jpg';
  const overcast = rainy || scene.plate === 'finora_tight.jpg';
  const light = daylit ? '#fff9e0' : '#ffc48c';
  const pale = night ? '#b3d6ff' : '#e5f3ff';
  const drift = wind * Math.sin(t * 0.066 + day) * 8;
  // Stay to the left of the longest FINORA status on narrow phones.
  const moonX = 209 + env.delta * 8;
  const moonY = 12 + 0.56 * env.delta * env.delta;
  const sunX = 158 + (hour - 5.5) * 6.7;
  const sunY = 38 - 48 * Math.sin(Math.PI * (hour - 5.5) / 14);
  const bright = overcast ? 0.16 : (1 - 0.46 * haze);
  if (sky) {
    if (night) {
      // Stars are fixed within a night. A dim diagonal band emerges only
      // when the moonlight is weak.
      const darkness = 1 - (env.moonUp ? illumination * 0.69 : 0);
      for (let i = 0; i < cfg.starCount; i++) {
        const x = sky[0] + orbitNoise(i + 171) * (sky[1] - sky[0]);
        const y = 2 + orbitNoise(i + 710) * 31;
        const r = 0.2 + orbitNoise(i + 393) * 0.41;
        if (env.moonUp && Math.hypot(x - moonX, y - moonY) < 7) continue;
        ellipse(x, y, r, r, pale, darkness * (0.24 + r * 0.51 + wave(i, 0.65) * 0.08));
      }
      if (darkness > 0.8) {
        for (let i = 0; i < 19; i++) {
          const x = 158 + i * 3.2 + orbitNoise(i) * 8;
          const y = 30 - i * 1.7 + orbitNoise(i + 98) * 6;
          glow(x, y, 12, 5, '#a1ade5', 0.028, 4);
          ellipse(x + 1, y, 0.3, 0.3, '#ffffff', 0.4);
        }
      }
    }
    if (env.moonUp && !overcast) {
      // Trace the illuminated limb and elliptical terminator, reversing
      // the lit side at full moon. No background-coloured masking disc.
      const side = env.lunar < 0.5 ? 1 : -1;
      const radius = 4.5;
      const points = [];
      for (let i = 0; i <= 20; ++i) {
        const a = (i / 20 - 0.5) * Math.PI;
        const dx = side * radius * Math.cos(a);
        const y = moonY + radius * Math.sin(a);
        points.push([moonX + dx, y]);
        points.unshift([moonX + dx * (1 - 2 * illumination), y]);
      }
      glow(moonX, moonY, 19, 17, '#cedfff', 0.21 * illumination, 16);
      p.polygon(points, '#fff6dd', night ? 0.9 : 0.56);
      glow(247, 48, 42, 11, pale, illumination * 0.09);
    }
    if (!night) {
      const twilight = ink((20 - hour) / 1.5);
      glow(sunX, sunY, 57, 35, light, 0.42 * bright * twilight, 36);
      if (sunY > -4 && sunY < 33 && !overcast) {
        glow(sunX, sunY, 15, 12, '#ffe0ab', 0.54 * twilight, 16);
        ellipse(sunX, sunY, 3.4, 3.4, '#fff7df', 0.86 * twilight);
      }
      const peak = scene.sheet === 'yutori' ? 262 : 238;
      glow(peak, 48, 29, 10, light, (daylit ? 0.11 : 0.24) * bright * twilight);
      glow(peak + 21, 46, 12, 6, light, 0.19 * bright * twilight);
      glow(peak - 28 + drift, 65, 48, 14, '#192740', 0.12 * haze);
    }
    // Translucent wisps, confined to the open strip above the ridgeline.
    for (let layer = 0; layer < 2; layer++) {
      const center = 176 + 68 * orbitNoise(day + 61 * layer) + drift * (1 + layer * 0.58);
      const h = 9 + layer * 16 + wave(layer, 0.08) * 2;
      for (let i = 0; i < 10; i++) {
        const k = i + layer * 13 + day;
        const span = 8 + orbitNoise(k) * 13;
        const x = center + (i - 4.5) * 6.6;
        const y = h + (i - 5) * 0.5 + orbitNoise(k + 42) * 3;
        glow(x, y, span, 1.1 + orbitNoise(k + 841) * 2.8, night ? '#afc3dc' : daylit ? '#ffffff' : '#ffdbbd',
          (night ? 0.04 : 0.08) * (0.4 + haze) * cfg.cloudStrength, 4);
      }
    }
    if (event === 'birds' && !overcast) {
      for (let i = 0; i < 2; i++) {
        const x = 196 + Math.sin(t * 0.045 + 0.3) * wind * 41 + i * 9;
        const y = 25 + i * 3 + wave(i, 0.45);
        const wing = 0.9 + wave(i, 3.6) * 0.75;
        line(x, y, -2.1, -wing, '#162331', 0.66, 0.6);
        line(x, y, 2.1, -wing, '#162331', 0.66, 0.6);
      }
    }
    if (event === 'meteor' && night && scene.sheet === 'yutori') {
      const pass = t + 0.55;
      if (pass < 1.1) {
        const x = 140 + pass * 64;
        for (let i = 0; i < 12; i++) line(x + i * 2.5, 4 + pass * 13 + i * 0.58, 2.6, 0.6, '#e6eeff', i / 21 * Math.sin(pass * Math.PI / 1.1), 0.64);
      }
    }
  }

  const [mx, my, spread] = view.mist;
  for (let i = 0; i < 5; ++i) {
    glow(mx + (i - 2) * spread * 0.32 + drift * 0.36, my - noise(i) * 3,
      spread * 0.76, 2.5 + noise(9 + i) * 2.6, pale, cfg.mistStrength * (dawn ? 0.1 : 0.048) * (0.42 + haze), 5);
  }
  if (view.light && !daylit) {
    const [x, y] = view.light;
    const flame = 0.85 + 0.1 * wave(21, 4) + 0.05 * wave(13, 7.2);
    const color = scene.sheet === 'growing' && night ? pale : '#ffb45b';
    glow(x, y, 9, 11, color, 0.27 * flame);
    glow(x, y + 5, 16, 3, color, 0.15 * flame);
  }

  if (scene.sheet === 'yutori') {
    // Follow the bend in the physical waterfall down to its spray.
    const falls = [[228, 80.6], [230.8, 85.5], [232.1, 92.8], [233.7, 99.4], [237, 102]];
    for (let i = 0; i < 12; i++) {
      const u = (i / 3 + t * 1.25) % 4;
      const j = Math.floor(u), a = falls[j], b = falls[j + 1];
      const x = a[0] + (b[0] - a[0]) * (u - j);
      const y = a[1] + (b[1] - a[1]) * (u - j);
      line(x + noise(i) - 0.5, y, (b[0] - a[0]) * 0.23, (b[1] - a[1]) * 0.23, pale, cfg.waterStrength * (night ? 0.1 : 0.25) + (life ? life.water * 0.65 : 0), 0.58 + (life ? life.water * 1.35 : 0));
    }
    glow(237 + wave(1, 0.7), 101, 6, 2.5, pale, 0.17 + 0.05 * wave(12, 0.92));
    if (scene.goal) {
      glow(256.5, 130.2, 5.2, 5.2, '#b8ffe6', 0.32);
      ellipse(256.5, 130.2, 1.4, 1.4, '#eefff8', 0.88);
    }
  } else if (scene.sheet === 'finora') {
    const warm = !daylit && !overcast;
    const windows = [[275,106],[282,105],[307,95],[315,93],[328,108],[342,112],[351,88]];
    if (warm) {
      const occupancy = dusk ? ink((hour - 17) / 2) : dawn ? ink((9 - hour) / 3.5) : hour >= 20.5 && hour < 23 ? 0.86 : 0.23;
      windows.forEach(([x,y], i) => {
        const lit = orbitNoise(day + i * 8) < ink(occupancy + (life ? life.gap / 30 : 0));
        if (lit && life) ellipse(x,y,1.4,1.1,'#ffcd77',0.9);
        glow(x,y,4.6,3.4,lit ? '#ffb66c' : '#05090f', lit ? 0.37 : 0.76);
        glow(x,136,2.6,12,lit ? '#ffc68a' : '#060a10', lit ? 0.13 : 0.39);
      });
    }
    const moonPath = env.moonUp && night;
    for (let i = 0; i < 39; i++) {
      const y = 126 + noise(i + 291) * 34;
      const center = moonPath ? Math.max(194,moonX) : warm ? windows[i % windows.length][0] : 218;
      const x = center + (noise(i) - 0.5) * (warm && !moonPath ? 10 : 34) + wave(i, 0.6) * 1.8;
      const a = (moonPath ? 0.21 * illumination : warm ? 0.15 : 0.12) * (0.72 + wave(i, 1.2) * 0.28);
      line(x,y,0.7 + noise(i + 128) * 3,0,moonPath || !warm ? pale : '#ffc48c',a * cfg.waterStrength,0.48);
    }
    if (rainy) {
      // A few slanted drops disappear behind the distant roofline.
      for (let i = 0; i < 12; ++i) {
        const u = (noise(i + 80) + t * 0.49) % 1;
        line(150 + noise(i + 60) * 186 + u * wind * 5, 71 * u, wind * 0.6, 5, pale, 0.16 * Math.sin(Math.PI * u), 0.42);
      }
      for (let i = 0; i < 6; ++i) {
        const u = (noise(i) + t * 0.35) % 1;
        const x = 187 + noise(i + 85) * 110, y = 127 + noise(i + 52) * 23;
        ellipse(x, y, 6 * u, u, pale, (1-u) * 0.13);
        ellipse(x, y, 4.8 * u, u * 0.72, '#142332', (1-u) * 0.42);
      }
    } else if (event === 'boat' && !night) {
      const x = 212 + Math.sin(t * 0.045) * 16;
      p.polygon([[x-6,125],[x+6,125],[x+4,126.6],[x-4,126.6]], '#1a1919', 0.92);
      line(x-5,124.9,10,0,'#bb9468',0.88,0.6);
      glow(x,128,6,1,'#101923',0.45);
    } else if (event === 'smoke') {
      for (let i = 0; i < 10; ++i) {
        const u = (i / 10 + t * 0.095) % 1;
        glow(309 + wind * u * u * 8, 85 - u * 14, 1 + u * 4, 3, pale, 0.088 * (1-u), 4);
      }
    }
  } else {
    // The grove only sees reflected sky through the opening in the canopy.
    const autumn = env.month >= 8 && env.month <= 10;
    if (!night || (env.moonUp && illumination > 0.93)) {
      const tint = night ? pale : autumn ? '#ffae52' : '#fff5ba';
      for (let i = 0; i < 5; ++i) {
        const x = 266 + i * 3;
        const dx = 42 + drift * 0.5;
        p.polygon([[x,12],[x+2,12],[x-dx+5,106],[x-dx-6,106]], tint, night ? 0.023 : 0.013);
      }
      glow(222,87,22,33,tint,night ? 0.05 : autumn ? 0.14 : 0.08);
      for (let i = 0; i < 12; i++) {
        const x = 208 + noise(i) * 36 + wave(i,0.38);
        const y = 60 + noise(i+47) * 37;
        glow(x,y,3,1.5,tint,0.11 + 0.06 * wave(i,0.61),3);
        if (dawn) ellipse(x,y,0.43,0.31,tint,0.42);
      }
    }
    for (let i = 0; i < 20; ++i) {
      const u = (noise(i) + t * 0.045) % 1;
      const x = 274 + 31 * u + (noise(i+39)-0.5) * 20;
      line(x,98+46*u,1+u*3,0.22,pale,0.15 * cfg.waterStrength * Math.sin(Math.PI*u),0.52);
    }
    if (event === 'butterfly' && daylit) {
      const x = 231 + 6 * wave(19,0.64), y = 77 + 4 * wave(8,1.3);
      const wing = 0.72 + wave(17,13) * 0.49;
      for (const side of [-1,1]) ellipse(x + side * wing,y,wing,1.46,'#ffd793',0.82);
    }
    const count = daylit ? 0 : Math.min(cfg.maxFireflies, scene.memories || 0);
    for (let i = 0; i < count; i++) {
      const x = 210 + orbitNoise(13+i*7) * 42 + wave(i,0.31)*2;
      const y = 63 + orbitNoise(78+i*11) * 36 + wave(i+18,0.45)*2;
      const alpha = 0.69 + wave(i,0.83)*0.27;
      glow(x,y,4,4,'#ffd98e',alpha*0.5,5);
      ellipse(x,y,0.78,0.78,'#fff5d4',alpha);
    }
    if (count >= 2) glow(267,128,3,0.95,'#ffe7a8',0.21);
  }
}
// Shared by the installed widgets and the offline phone preview.
function orbitSuggestion(phase, due, remaining, complete) {
  if (due) return { title: due, why: 'Open task in YUTORI' };
  if (complete) return { title: 'Day complete', why: 'All daily goals met. Take a moment to rest.' };
  const prompts = {
    dawn: ['Plan your morning', 'Start with one priority.'],
    day: ['Take a short break', 'Make space for movement between tasks.'],
    dusk: ['Make time for family', 'A quiet moment together before the day ends.'],
    night: ['Reflect on your day', 'Wind down with one thought for tomorrow.']
  };
  const prompt = prompts[phase];
  if (!remaining) return { title: prompt[0], why: prompt[1] };
  const walk = /^(evening |morning |short )?walk$/i.test(remaining);
  return { title: walk ? 'Time for a walk' : remaining,
    why: 'Still on your list: ' + remaining + '. ' + prompt[1] };
}

function orbitPaymentLabel(f) {
  if (!f || f.hidden) return '';
  if (f.paymentDueToday || f.paymentInDays === 0) return 'Bill due today';
  const n = f.paymentInDays;
  return Number.isInteger(n) && n > 0 && n <= 7 ? 'Bill in ' + n + 'd' : '';
}

const ORBIT_SITES = {
  yutori: 'https://yutori.hello-ishavipanda.workers.dev/',
  finora: 'https://finora-living-world.hello-ishavipanda.workers.dev/',
  family: 'https://growingtogether.hello-ishavipanda.workers.dev/',
};
function orbitMovement(t) {
  if (t.type === 'card_payment' || t.category === 'Card payment') return 'Card payment';
  if (t.type === 'transfer' || t.category === 'Transfer') return 'Transfer';
  return '';
}
function orbitLedgerGroup(rows) {
  if (rows.length < 2) return '';
  const kind = orbitMovement(rows[0]);
  return kind && rows.every(row => orbitMovement(row) === kind)
    ? (kind === 'Transfer' ? 'TRANSFERS' : 'CARD PAYMENTS') : '';
}
function orbitWaterHint(litres,goal,pending) {
  if (pending) return 'Sync pending';
  if (!Number.isFinite(litres) || litres < 0) return 'Tap to log';
  if (!(goal > 0)) return Math.round(litres*100)/100 + ' L today';
  const ml = Math.round((goal-litres)*1000);
  if (ml <= 0) return 'Goal met';
  return (ml < 1000 ? ml + ' ml' : ml / 1000 + ' L') + ' left';
}
function orbitTxnStatus(t) {
  if (t.needsReview) return 'Check';
  if (/refund/i.test(t.type || '') && t.amount > 0) return 'Refund received';
  return t.passThrough ? (t.amount > 0 ? 'Received' : 'Owed') : '';
}
// A private or missing world has no progress data, even for decorative effects.
function orbitHistory(sheet, snap, masked) {
  const data = snap && snap[sheet === 'growing' ? 'family' : sheet];
  if (masked || !data || !data.ok || data.hidden) return null;
  const finance = sheet === 'finora';
  if (finance && data.safeToSpend === null) return null;
  const series = finance ? data.dailyNet : sheet === 'growing' ? data.memoryDays : data.rhythm30d;
  if (!Array.isArray(series) || !series.length) return null;
  const values = series.slice(-(finance ? 31 : 30));
  const peak = Math.max(1, ...values.filter(Number.isFinite));
  const scale = sheet === 'yutori' ? Math.max(1, data.dailyGoal || peak) : peak;
  const active = values.filter(n => n > 0).length;
  const total = values.reduce((sum,n) => sum + (Number.isFinite(n) ? n : 0), 0);
  const summary = finance ? active + ' spend days' : sheet === 'growing'
    ? total + (total === 1 ? ' memory' : ' memories') : active + '/' + values.length + ' active days';
  return {
    summary, period: finance ? 'This month' : 'Last ' + values.length + ' days',
    values, intensity: values.map(v => Number.isFinite(v) ? Math.max(0, Math.min(1, v / scale)) : null)
  };
}
function orbitPace(f, masked) {
  if (masked || !f || !f.ok || f.hidden || f.safeToSpend === null || !(f.budgetCap > 0) ||
      !Number.isFinite(f.expectedPct) || !Number.isFinite(f.usedPct)) return null;
  const month = Math.round(f.expectedPct), used = Math.round(f.usedPct);
  const gap = month - used;
  return { month, used, gap, text: gap === 0 ? 'On pace' :
    Math.abs(gap) + (Math.abs(gap) === 1 ? ' point ' : ' points ') + (gap > 0 ? 'under pace' : 'over pace') };
}
function orbitLife(sheet, snap, masked, waterGoal, bonus) {
  const data = snap && snap[sheet === 'growing' ? 'family' : sheet];
  if (masked || !data || !data.ok || data.hidden) return null;
  if (sheet === 'finora') return orbitPace(data, masked);
  if (sheet === 'growing') return {
    growth: Math.min(1, ((data.memoryCount || 0) + (data.doneVaccines || 0)) / 20),
    soon: data.overdueCount > 0 || (Number.isFinite(data.daysUntil) && data.daysUntil <= 7)
  };
  return {
    water: Number.isFinite(data.waterToday) && waterGoal > 0 ? Math.min(1, (data.waterToday + (bonus || 0)) / waterGoal) : 0,
    streak: Math.max(0, data.streakDays || 0), active: Math.min(30, (data.rhythm30d || []).filter(n => n > 0).length)
  };
}
const ORBIT_STUDIO = {
  pack: ['cinema', 'obsidian', 'aurora', 'minimal'],
  density: ['calm', 'balanced', 'detailed'],
  progress: ['bars', 'rings', 'dots', 'none'],
  landscape: ['auto', 'seasonal', 'dawn', 'day', 'dusk', 'night'],
  focus: ['auto', 'yutori', 'finora', 'growing'], privacy:['full','discreet','private'],
  background:['standard','transparent','wallpaper','blur']
};
function orbitLight(hr, landscape) {
  const fixed = { dawn:6.5, day:13, dusk:18.5, night:22.75 };
  return Number.isFinite(fixed[landscape]) ? fixed[landscape] : hr;
}
// END SHARED WATERSHED

// Only this adapter depends on Scriptable. Paint directly into the existing
// canvas so the widget never allocates a second full-size image.
function watershedPen(dc, scale) {
  const point = (x,y) => new Point(x * scale, y * scale);
  return {
    ellipse(x, y, rx, ry, color, opacity) {
      dc.setFillColor(hex(color, opacity));
      dc.fillEllipse(new Rect((x-rx)*scale, (y-ry)*scale, 2*rx*scale, 2*ry*scale));
    },
    line(x, y, x2, y2, color, opacity, width) {
      const path = new Path();
      path.move(point(x,y));
      path.addLine(point(x2,y2));
      dc.addPath(path);
      dc.setStrokeColor(hex(color,opacity));
      dc.setLineWidth(width*scale);
      dc.strokePath();
    },
    polygon(points, color, opacity) {
      const path = new Path();
      points.forEach(([x,y], i) => {
        if (i) path.addLine(point(x,y));
        else path.move(point(x,y));
      });
      path.closeSubpath();
      dc.addPath(path);
      dc.setFillColor(hex(color, opacity));
      dc.fillPath();
    }
  };
}

function renderCompanionCanvas(W, H, hr) {
  const dc = makeCanvas(W, H);
  const ph = watershedTimePhase(hr);
  const topTint = ph === 'dawn' ? '#17131A' : ph === 'day' ? '#101820' : ph === 'dusk' ? '#15121B' : '#0A0D14';
  fillRichGradient(dc, W, H, [topTint, '#07090D', '#040507']);
  drawGlow(dc, W * 0.80, H * 0.04, W * 0.44, ph === 'dawn' ? '#D6A488' : ph === 'day' ? '#7AA4C4' : ph === 'dusk' ? '#9CB0CE' : '#586E92', 0.14);
  strokeBorder(dc, W, H, 1.0, 0.10);
  return dc.getImage();
}

function detailStatePath() {
  const fm = FileManager.local();
  const baseDir = typeof fm.libraryDirectory === 'function' ? fm.libraryDirectory() : fm.documentsDirectory();
  const dir = fm.joinPath(baseDir, 'OrbitState');
  if (!fm.fileExists(dir) && typeof fm.createDirectory === 'function') fm.createDirectory(dir, true);
  return fm.joinPath(dir, 'OrbitDetailsState.json');
}

function readDetailState() {
  const today = dayStateKey();
  const defaults = { tab: 'finora', viewDate: today, doneIds: [] };
  try {
    const fm = FileManager.local();
    const p = detailStatePath();
    if (fm.fileExists(p)) {
      const saved = JSON.parse(fm.readString(p));
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        const merged = Object.assign({}, defaults, saved);
        if (merged.viewDate !== today) return defaults;
        if (!Array.isArray(merged.doneIds)) merged.doneIds = [];
        return merged;
      }
    }
  } catch (_) {}
  return defaults;
}

function writeDetailState(st) {
  try {
    const fm = FileManager.local();
    if (typeof fm.writeString === 'function') fm.writeString(detailStatePath(), JSON.stringify(st));
  } catch (_) {}
}

function recordDetailDoneId(doneKey) {
  if (!doneKey) return;
  const st = readDetailState();
  if (!st.doneIds.includes(doneKey)) {
    st.doneIds.push(doneKey);
    if (st.doneIds.length > 25) st.doneIds = st.doneIds.slice(-25);
    writeDetailState(st);
  }
}

// Preserve the bridge's scheduled order in both views. Older snapshots have titles only.
function routineQueue(y,hr,doneIds) {
  const openDue = (Array.isArray(y.dueTasks) && y.dueTasks.length)
    ? y.dueTasks.filter(function (t) { return t && t.id && !doneIds.includes('T:' + t.id); }).map(function (t) { return t.title; })
    : prioritizeByTime(y.dueTaskTitles, hr);
  const openRem = (Array.isArray(y.remainingItems) && y.remainingItems.length)
    ? y.remainingItems.filter(function (a) { return a && a.id && !doneIds.includes('A:' + a.id); }).map(function (a) { return a.name; })
    : prioritizeByTime(y.remainingActivities, hr);
  return {openDue,openRem};
}

function pickTopCompletableYutori(snap) {
  const y = (snap && snap.yutori) || {};
  if (!y.ok) return null;
  const doneIds = readDetailState().doneIds || [];
  const tasks = Array.isArray(y.dueTasks) ? y.dueTasks : [];
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    if (t && t.id && !doneIds.includes('T:' + t.id)) {
      return { key: 'T:' + t.id, title: t.title || 'Task', kind: 'task', payload: { action: 'yutori_task_complete', taskId: t.id } };
    }
  }
  const items = Array.isArray(y.remainingItems) ? y.remainingItems : [];
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    if (a && a.id && /^[A-Z0-9_]{2,48}$/.test(String(a.id).toUpperCase()) && !doneIds.includes('A:' + a.id)) {
      return { key: 'A:' + a.id, title: a.name || 'Habit', kind: 'habit', payload: { action: 'yutori_habit_log', activityId: String(a.id).toUpperCase(), valueNumber: 1, note: 'Widget check-in', localDate: dayStateKey() } };
    }
  }
  return null;
}

// A late tap must never complete the next item after the list has changed.
// Reuse the same gateway request ID if two instances handle the same tap.
function doneButtonId(st, target) {
  if (!st.doneButton || st.doneButton.key !== target.key) {
    st.doneButton = {key:target.key, id:makeRequestId()};
    writeDetailState(st);
  }
  return 'yutori_done_' + st.doneButton.id;
}

async function completeDisplayedItem(actionId) {
  const button = readDetailState().doneButton;
  const snap = readCache();
  const target = pickTopCompletableYutori(snap);
  if (!button || actionId !== 'yutori_done_' + button.id || !target || target.key !== button.key ||
      snap.demo || dayStateKey(new Date(snap.generatedAt)) !== dayStateKey()) return 'Check list';
  const res = await submitCaptureWithOutbox({...target.payload,requestId:button.id},4);
  if (res.ok || res.queued) recordDetailDoneId(target.key);
  return res.ok ? 'Saved' : res.queued ? 'Queued' : 'Not saved';
}

function applyDetailAction(actionId, mapOn) {
  const today = dayStateKey();
  const st = readDetailState();
  let dirty = false;
  if (!DETAIL_TABS.includes(st.tab) || st.viewDate !== today) {
    st.tab = 'finora';
    st.map = false;
    st.viewDate = today;
    st.doneIds = [];
    dirty = true;
  }
  const cur = DETAIL_TABS.indexOf(st.tab);
  // An explicit destination makes a delayed second tap harmless.
  if (actionId === 'detail_history' || actionId === 'detail_list') mapOn = actionId === 'detail_history';
  if (actionId === 'detail_map' || actionId === 'detail_history' || actionId === 'detail_list') {
    st.map = typeof mapOn === 'boolean' ? mapOn : !st.map;
    writeDetailState(st);
    return st;
  }
  if (actionId && actionId.startsWith('detail_')) st.map = false;
  if (actionId === 'detail_prev') {
    st.tab = DETAIL_TABS[(cur + DETAIL_TABS.length - 1) % DETAIL_TABS.length];
    dirty = true;
  } else if (actionId === 'detail_next') {
    st.tab = DETAIL_TABS[(cur + 1) % DETAIL_TABS.length];
    dirty = true;
  } else if (actionId && actionId.indexOf('detail_') === 0) {
    const target = actionId.slice(7);
    if (DETAIL_TABS.includes(target)) {
      st.tab = target;
      dirty = true;
    }
  }
  if (dirty) writeDetailState(st);
  return st;
}

function cleanMerchantLabel(raw, category) {
  const s = String(raw || '').trim();
  if (!s || /^(unspecified|unknown|n\/a|na|-+|none|null)$/i.test(s)) return String(category || 'Transaction').trim() || 'Transaction';
  return s;
}

function buildDetailDeckWidget(w, snap, state, isPrivate, family, effectiveHour, opts) {
  const isSmall = family === 'small';
  const st = isSmall ? { tab: 'finora' } : applyDetailAction(opts && opts.actionId, opts && opts.mapOn);
  const tab = st.tab || 'finora';
  const f = (snap && snap.finora) || {};
  const y = (snap && snap.yutori) || {};
  const g = (snap && snap.family) || {};
  const b = (snap && snap.brief) || {};
  const hideF = isPrivate || Boolean(f.hidden) || f.safeToSpend === null;
  const hideG = isPrivate || Boolean(g.hidden);
  const isGemini = b.source === 'gemini' && !isPrivate;
  const canWater = isCaptureConfigured() && !isPrivate && y.ok;
  const hr = typeof effectiveHour === 'number' ? effectiveHour : getEffectiveHour();

  w.setPadding(10, 14, 10, 14);
  w.backgroundImage = opts.paper || renderCompanionCanvas(isSmall ? 168 : 370, 168, hr);

  const statusText = widgetStatus(state, isPrivate);
  const maskNotice = source => {
    let reason = opts && opts.discreet ? 'Discreet view' : source + ' privacy settings';
    if (isPrivate) {
      reason = getGlobalPrivate() ? 'Orbit Privacy Mask' : opts && opts.privacy === 'private' ? 'Orbit Studio privacy' : 'private widget parameter';
      if (opts && opts.invalidOption) reason = 'unrecognized widget parameter';
    }
    addLabel(w, 'Details masked · ' + reason, PALETTE.textSecondary, 11, false);
    if (isPrivate && opts && opts.invalidOption) {
      w.addSpacer(3);
      addLabel(w, 'Edit Widget → Parameter → details', PALETTE.textMuted, 10, false);
    }
  };
  const addTabPill = function (hdr, label, icon, color, url, actionId) {
    const pill = hdr.addStack();
    pill.centerAlignContent();
    pill.spacing = 3;
    pill.setPadding(4, 6, 4, 6);
    pill.cornerRadius = 8;
    pill.backgroundColor = opts.background === 'transparent' ? hex('#0A1220',0.43) : hex('#FFFFFF',0.06);
    pill.borderColor = hex(color, 0.28);
    pill.borderWidth = 0.8;
    if (actionId && typeof pill.setAction === 'function') pill.setAction(label, { id: actionId });
    else if (url) pill.url = url;
    addCinemaSymbol(pill, icon, 8.5, color);
    addLabel(pill, label, PALETTE.textPrimary, 8.2, true);
  };

  const addOpenLink = function (hdr, url, color) {
    if (!validAppUrl(url)) return;
    hdr.addSpacer(5);
    const link = hdr.addStack();
    link.centerAlignContent();
    link.setPadding(3, 5, 3, 5);
    link.cornerRadius = 7;
    link.backgroundColor = hex('#FFFFFF', 0.05);
    link.borderColor = hex(color, 0.24);
    link.borderWidth = 0.7;
    link.url = url;
    addCinemaSymbol(link, 'arrow.up.right', 8, color);
  };

  const txns = !hideF && f.ok && Array.isArray(f.recentTxns) ? f.recentTxns.slice(0,isSmall ? 2 : 3) : [];
  const group = orbitLedgerGroup(txns);
  const history = isSmall || tab === 'brief' ? null : orbitHistory(tab,snap,isPrivate);
  function mapControl(hdr, color) {
    if (!history) return;
    // A native toggle uses the system's full control height in a medium widget.
    const id = st.map ? 'detail_list' : 'detail_history';
    addTabPill(hdr, st.map ? 'List' : 'Map', st.map ? 'list.bullet' : 'square.grid.3x3.fill',
      color, orbitNavigationUrl(id, isPrivate, opts && opts.discreet), id);
    hdr.addSpacer(5);
  }
  // Only the body is interactive. Website arrows and form links stay outside it.
  function panel(label, id) {
    const stack = w.addStack();
    stack.layoutVertically();
    if (typeof stack.setAction === 'function') stack.setAction(label,{id});
    return stack;
  }
  if (history && st.map) {
    const hdr = w.addStack(); hdr.centerAlignContent();
    const color = tab === 'finora' ? PALETTE.mint : tab === 'growing' ? PALETTE.lavender : PALETTE.gold;
    addLabel(hdr, {finora:'NET SPENDING',growing:'MEMORIES',yutori:'ACTIVITY'}[tab],color,10,true);
    const plan = tab === 'finora' ? finoraPlanGap(f) : null;
    if (plan && !statusText) {
      hdr.addSpacer(5);
      addLabel(hdr, plan.gap === 0 ? 'On plan' : formatInrCompact(Math.abs(plan.gap)) +
        (plan.gap < 0 ? ' over pace' : ' under pace'), plan.gap < 0 ? PALETTE.amber : color, 8, true);
    }
    hdr.addSpacer();
    if (statusText) addLabel(hdr,statusText,PALETTE.amber,8,true);
    mapControl(hdr,color);
    w.addSpacer(3);
    renderOrbitMap(panel('Show list','detail_list'),history,tab === 'finora' ? orbitPace(f,isPrivate) : null,color);
  } else if (tab === 'finora') {
    const hdr = w.addStack();
    hdr.centerAlignContent();
    const recent = hdr.addStack();
    recent.centerAlignContent();
    recent.spacing = 4;
    if (typeof recent.setAction === 'function') recent.setAction('Refresh recent transactions', { id:'detail_finora' });
    else recent.url = orbitNavigationUrl('detail_finora',isPrivate,opts && opts.discreet);
    addCinemaSymbol(recent, 'arrow.clockwise', 10, PALETTE.mint);
    addLabel(recent, group || 'RECENT', PALETTE.mint, group ? 8.4 : 9, true);
    if (!hideF && !isSmall && f.ok && !statusText && snap.generatedAt) {
      const updated = new Date(snap.generatedAt);
      if (Number.isFinite(updated.getTime())) {
        const clock = ('0'+updated.getHours()).slice(-2) + ':' + ('0'+updated.getMinutes()).slice(-2);
        addLabel(recent, clock, PALETTE.textSecondary, 8.5, false);
      }
    }
    if (!isSmall && state.freshness === 'stale' && !hideF) {
      hdr.addSpacer(5);
      addLabel(hdr, 'Cached · ' + Math.floor(state.ageMin || 0) + 'm', PALETTE.amber, 8, true);
    } else if (!isSmall && statusText && statusText !== 'Sample') {
      hdr.addSpacer(5);
      addLabel(hdr, statusText, PALETTE.amber, 8, true);
    } else if (!group && f.ok && !hideF && !isSmall && (orbitPaymentLabel(f) || f.pendingReviewCount > 0)) {
      hdr.addSpacer(6);
      const rev = hdr.addStack();
      rev.setPadding(1.5, 5, 1.5, 5);
      rev.cornerRadius = 6;
      rev.backgroundColor = hex(PALETTE.amber, 0.14);
      addLabel(rev, orbitPaymentLabel(f) || (f.pendingReviewCount + ' to review'), PALETTE.amber, 8.5, true);
    }
    hdr.addSpacer();
    mapControl(hdr,PALETTE.mint);
    addTabPill(hdr, 'Expense', 'plus', PALETTE.mint, orbitQuickActionUrl('cash'), null);
    addOpenLink(hdr, website('finora'), PALETTE.mint);
    w.addSpacer(6);
    if (!f.ok) {
      addLabel(w, 'FINORA unavailable — tap Orbit to refresh.', PALETTE.textMuted, 11, false);
    } else if (hideF) {
      maskNotice('FINORA or Bridge');
    } else {
      if (!txns.length) {
        addLabel(w, 'No recent transactions yet.', PALETTE.textSecondary, 11, false);
      } else {
        const selected = /^detail_txn_([012])$/.exec(opts.actionId || '');
        const transaction = selected && txns[Number(selected[1])];
        if (transaction) {
          const view = panel('Return to recent transactions','detail_finora');
          addLabel(view, cleanMerchantLabel(transaction.merchant, transaction.category), PALETTE.textPrimary, 13, true);
          view.addSpacer(4);
          addLabel(view, [transaction.dateShort, transaction.timeShort, transaction.category].filter(Boolean).join(' · '),
            PALETTE.textSecondary, 10, false);
          view.addSpacer(5);
          const amount = Number(transaction.amount);
          const status = orbitTxnStatus(transaction) || (orbitMovement(transaction) ? 'Money movement' : transaction.type) || 'Transaction';
          addLabel(view, (amount < 0 ? '−' : '+') + '₹' + Math.abs(amount).toLocaleString('en-IN') + ' · ' + status, PALETTE.mint, 12, true);
          view.addSpacer(4);
          addLabel(view, '‹ Back to recent', PALETTE.textMuted, 9, false);
        } else txns.forEach(function (t, i) {
          const row = w.addStack();
          if (!isSmall && typeof row.setAction === 'function') row.setAction('Inspect transaction',{id:'detail_txn_'+i});
          row.centerAlignContent();
          row.setPadding(2.2, 0, 2.2, 0);
          const left = row.addStack();
          left.layoutVertically();
          const titleRow = left.addStack();
          titleRow.centerAlignContent();
          titleRow.spacing = 4;
          const label = cleanMerchantLabel(t.merchant, t.category);
          const merch = titleRow.addText(truncateDeckText(label, isSmall ? 14 : 24));
          merch.font = Font.semiboldSystemFont(11);
          merch.textColor = hex(PALETTE.textPrimary, 0.96);
          merch.lineLimit = 1;
          if (t.needsReview) {
            const badge = titleRow.addStack();
            badge.setPadding(1, 3.5, 1, 3.5); badge.cornerRadius = 4; badge.backgroundColor = hex(PALETTE.amber, 0.14);
            addLabel(badge, 'Check', PALETTE.amber, 8, true);
          } else if (orbitTxnStatus(t)) {
            const badge = titleRow.addStack();
            badge.setPadding(1, 3.5, 1, 3.5); badge.cornerRadius = 4; badge.backgroundColor = hex('#FFFFFF', 0.08);
            addLabel(badge, orbitTxnStatus(t), PALETTE.textSecondary, 8, true);
          }
          const movement = orbitMovement(t);
          const category = group ? (t.amount > 0 ? 'In' : 'Out') : movement || t.category;
          const sub = [t.dateShort, isSmall ? '' : t.timeShort, category].filter(Boolean).join(' · ');
          if (sub) addLabel(left, sub, PALETTE.textSecondary, 8.5, false);
          row.addSpacer();
          const amtNum = Number(t.amount) || 0;
          const isPos = amtNum > 0;
          const amount = Math.abs(amtNum).toLocaleString('en-IN', { maximumFractionDigits: 2 });
          const amtEl = row.addText((isPos ? '+' : amtNum < 0 ? '−' : '') + '₹' + amount);
          amtEl.minimumScaleFactor = 0.76;
          amtEl.font = Font.semiboldSystemFont(11.5);
          amtEl.textColor = hex(movement ? '#CCDBF2' : isPos ? PALETTE.mint : PALETTE.textPrimary, 0.98);
          amtEl.lineLimit = 1;
          if (i < txns.length - 1) {
            w.addSpacer(1.5);
            const div = w.addStack();
            div.size = new Size(0, 1);
            div.backgroundColor = hex('#FFFFFF', 0.06);
            w.addSpacer(1.5);
          }
        });
      }
    }
  } else if (tab === 'yutori') {
    const hdr = w.addStack();
    hdr.centerAlignContent();
    addCinemaSymbol(hdr, 'figure.walk', 10, '#FFDA92');
    hdr.addSpacer(5);
    addLabel(hdr, 'YUTORI', '#FFDA92', 9, true);
    hdr.addSpacer();
    if (statusText && !isSmall) addLabel(hdr, statusText, PALETTE.amber, 8, true);
    mapControl(hdr,'#FFDA92');
    if (canWater) addTabPill(hdr, '+500 ml', 'drop.fill', '#96E7FF', orbitQuickActionUrl('water'), 'water_plus');
    else addTabPill(hdr, 'Log', 'plus', '#FFDA92', orbitQuickActionUrl('water'), null);
    addOpenLink(hdr, website('yutori'), '#FFDA92');
    w.addSpacer(6);
    if (!y.ok) {
      addLabel(w, 'YUTORI unavailable — tap Orbit to refresh.', PALETTE.textMuted, 11, false);
    } else if (isPrivate) {
      maskNotice('YUTORI');
    } else {
      const content = history ? panel('Activity map','detail_history') : panel('Next tab','detail_next');
      const doneIds = Array.isArray(st.doneIds) ? st.doneIds : [];
      const topTarget = pickTopCompletableYutori(snap);
      const metrics = [
        Number.isFinite(y.completedToday) && y.dailyGoal > 0 ? y.completedToday + '/' + y.dailyGoal + ' habits' : '',
        Number.isFinite(y.streakDays) ? y.streakDays + 'd streak' : '',
        Number.isFinite(y.stepsToday) ? y.stepsToday.toLocaleString('en-IN') + (opts.stepsGoal ? '/' + opts.stepsGoal.toLocaleString('en-IN') : '') + ' steps' : ''
      ].filter(Boolean);
      if (metrics.length) {
        const mLine = content.addText(metrics.join('   ·   '));
        mLine.font = Font.semiboldSystemFont(10.5);
        mLine.textColor = hex(PALETTE.textSecondary,1);
        mLine.lineLimit = 1;
        mLine.minimumScaleFactor = 0.81;
        content.addSpacer(7);
      }
      const {openDue,openRem} = routineQueue(y,hr,doneIds);
      const nextItems = openDue.concat(openRem).slice(0, 2);
      if (nextItems.length) {
        nextItems.forEach(function (item, idx) {
          const r = content.addStack(); r.centerAlignContent(); r.spacing = 5;
          const task = idx < openDue.length;
          addLabel(r, task ? 'TASK' : 'HABIT', task ? '#FFDA92' : PALETTE.mint, 8, true);
          const txt = r.addText(smartHeadline(item));
          txt.font = idx ? Font.mediumSystemFont(10.5) : Font.semiboldSystemFont(11.5);
          txt.textColor = hex(PALETTE.textPrimary, 0.92);
          txt.lineLimit = idx ? 1 : 2;
          txt.minimumScaleFactor = 0.86;
          r.addSpacer();
          if (idx === 0 && topTarget && topTarget.title === item && !snap.demo && isCaptureConfigured() && typeof r.setAction === 'function') {
            addTabPill(r, 'Done', 'checkmark', PALETTE.mint, null, doneButtonId(st,topTarget));
          }
          if (idx === 0) content.addSpacer(5);
        });
      } else {
        addLabel(content, 'All planned items clear for today.', PALETTE.mint, 10.5, false);
      }
    }
  } else if (tab === 'growing') {
    const hdr = w.addStack();
    hdr.centerAlignContent();
    addCinemaSymbol(hdr, 'heart.fill', 10, '#E5C7FF');
    hdr.addSpacer(5);
    addLabel(hdr, 'GROWING', '#E5C7FF', 9, true);
    hdr.addSpacer();
    if (statusText && !isSmall) addLabel(hdr,statusText,PALETTE.amber,8,true);
    mapControl(hdr,'#E5C7FF');
    addTabPill(hdr, 'Memory', 'plus', '#E5C7FF', orbitQuickActionUrl('memory'), null);
    addOpenLink(hdr, website('family'), '#E5C7FF');
    w.addSpacer(6);
    if (!g.ok) {
      addLabel(w, 'Growing Together unavailable — tap Orbit to refresh.', PALETTE.textMuted, 11, false);
    } else if (hideG) {
      maskNotice('Growing Together or Bridge');
    } else {
      const content = history ? panel('Memories map','detail_history') : panel('Next tab','detail_next');
      const careTitle = careHeadline(g.nextTitle || 'No scheduled visit');
      const titleEl = content.addText(careTitle);
      titleEl.font = Font.semiboldSystemFont(12);
      titleEl.textColor = hex(g.overdueCount > 0 ? '#FF9A94' : PALETTE.textPrimary, 0.98);
      titleEl.lineLimit = 1;
      const careSub = [
        g.childName ? (g.childName + (g.ageShort ? (' · ' + g.ageShort) : '')) : '',
        g.nextDateShort || g.nextDayShort || '',
        typeof g.daysUntil === 'number' ? (g.daysUntil < 0 ? (Math.abs(g.daysUntil) + 'd overdue') : g.daysUntil === 0 ? 'Today' : ('in ' + g.daysUntil + 'd')) : ''
      ].filter(Boolean).join(' · ');
      if (careSub) { content.addSpacer(2); addLabel(content, careSub, PALETTE.textMuted, 9, false); }
      if (g.prepAction) { content.addSpacer(3); addLabel(content, g.prepAction, PALETTE.textSecondary, 9.5, false); }
      if (g.latestMemoryTitle) {
        content.addSpacer(6);
        const divider = content.addStack();
        divider.size = new Size(0,1);
        divider.backgroundColor = hex('#FFFFFF',0.16);
        content.addSpacer(5);
        const memEl = content.addText('Memory  ·  “' + g.latestMemoryTitle + '”' + (typeof g.daysSinceMemory === 'number' ? (' · ' + g.daysSinceMemory + 'd ago') : ''));
        memEl.font = Font.mediumSystemFont(10);
        memEl.textColor = hex('#E5C7FF', 0.92);
        memEl.lineLimit = 1;
      }
    }
  } else {
    const hdr = w.addStack();
    hdr.centerAlignContent();
    addCinemaSymbol(hdr, isGemini ? 'sparkles' : 'text.alignleft', 10, '#FFDA92');
    hdr.addSpacer(5);
    addLabel(hdr, isGemini ? 'AI SUMMARY' : 'DAILY SUMMARY', '#FFDA92', 9, true);
    hdr.addSpacer();
    if (statusText && !isSmall) addLabel(hdr,statusText,PALETTE.amber,8,true);
    addTabPill(hdr, 'AI Log', 'sparkles', '#FFDA92', orbitQuickActionUrl('capture'), null);
    w.addSpacer(5);
    if (isPrivate) {
      maskNotice('Orbit');
    } else {
      const hTxt = panel('Next tab','detail_next').addText(b.headline || 'Today at a glance');
      hTxt.font = Font.semiboldSystemFont(11.5);
      hTxt.textColor = hex(PALETTE.textPrimary, 0.98);
      hTxt.lineLimit = 1;
      w.addSpacer(3);
      const due = routineQueue(y,hr,st.doneIds || []).openDue;
      const bill = orbitPaymentLabel(f);
      const visit = g.nextDayShort || g.nextDateShort;
      const spending = bill || (f.pendingReviewCount > 0 ? 'Review ' + f.pendingReviewCount +
        (f.pendingReviewCount === 1 ? ' transaction' : ' transactions') : b.moneyStory);
      const routine = due.length ? 'Task · ' + due[0] : b.rhythmStory;
      const care = g.overdueCount > 0 ? 'Overdue · Review care schedule' : visit && g.nextTitle
        ? visit + ' · ' + careHeadline(g.nextTitle) : b.gentlePrompt;
      const lines = [
        f.ok && spending && !hideF ? ['wallet.pass', PALETTE.mint, spending, 'detail_finora'] : null,
        y.ok && routine ? ['figure.walk', '#FFDA92', routine, 'detail_yutori'] : null,
        g.ok && care && !hideG ? ['heart.fill', '#E5C7FF', care, 'detail_growing'] : null
      ].filter(Boolean);
      lines.forEach(function (pair, idx) {
        const r = w.addStack(); r.centerAlignContent(); r.spacing = 5;
        if (typeof r.setAction === 'function') r.setAction('Show '+pair[3].slice(7),{id:pair[3]});
        addCinemaSymbol(r, pair[0], 9, pair[1]);
        const t = r.addText(pair[2]);
        t.font = Font.systemFont(9.6);
        t.textColor = hex(PALETTE.textSecondary, 0.94);
        t.lineLimit = 1;
        t.minimumScaleFactor = 0.85;
        r.addSpacer();
        addCinemaSymbol(r,'chevron.right',8,pair[1]);
        if (idx < lines.length - 1) w.addSpacer(2.5);
      });
    }
  }

  w.addSpacer();

  if (!isSmall) {
    const dock = w.addStack();
    dock.centerAlignContent();
    dock.setPadding(3, 0, 0, 0);
    addActionButton(dock, '', 'detail_prev', {
      symbol: 'chevron.left', size: 9.5, padding: 4.5, label: 'Previous detail',
      color: PALETTE.textPrimary, background: '#FFFFFF', opacity: 0.08
    });
    dock.addSpacer();
    [
      ['finora', 'FINORA', PALETTE.mint],
      ['yutori', 'YUTORI', '#FFDA92'],
      ['growing', 'GROWING', '#E5C7FF'],
      ['brief', 'BRIEF', '#FFDA92']
    ].forEach(function (item) {
      const active = tab === item[0];
      const cell = dock.addStack();
      cell.layoutVertically();
      cell.centerAlignContent();
      cell.setPadding(2, 6, 2, 6);
      if (typeof cell.setAction === 'function') cell.setAction(item[1], { id: 'detail_' + item[0] });
      else cell.url = orbitNavigationUrl('detail_' + item[0], isPrivate, opts && opts.discreet);
      addLabel(cell, item[1], active ? item[2] : '#C6D1E2', 8.3, true);
      cell.addSpacer(1.5);
      const bar = cell.addStack();
      bar.size = new Size(18, 1.8);
      bar.cornerRadius = 1;
      bar.backgroundColor = hex(item[2], active ? 0.95 : 0);
    });
    dock.addSpacer();
    addActionButton(dock, '', 'detail_next', {
      symbol: 'chevron.right', size: 9.5, padding: 4.5, label: 'Next detail',
      color: PALETTE.textPrimary, background: '#FFFFFF', opacity: 0.08
    });
  }
  return w;
}

// Favorites live only in Keychain. A control ID carries an opaque one-use
// confirmation reference, never an amount, title, token or destination URL.
const FAVORITES_KEY = 'orbit.favorites';
const CONFIRM_KEY = 'orbit.confirmFavorite';

function readFavorites() {
  try { return JSON.parse(getKey(FAVORITES_KEY) || '{}') || {}; } catch (_) { return {}; }
}

function favoriteEntry(key, snap) {
  const source = snap && (key === 'cash' ? snap.finora : snap.family);
  if (!source || !source.ok || source.hidden || snap.demo || (key === 'cash' && source.safeToSpend === null)) return null;
  const saved = readFavorites();
  if (key === 'cash' && saved.merchant && Number.isFinite(saved.amount) && saved.amount >= 0.01 && saved.amount <= 500000)
    return {action:'finora_cash_expense', amount:saved.amount, merchant:saved.merchant, category:saved.category || 'Miscellaneous'};
  if (key === 'memory' && saved.memory)
    return {action:'family_memory_add', title:saved.memory, category:'Milestone'};
  return null;
}

async function editFavorites() {
  const saved = readFavorites();
  const fields = await promptQuickFields('Quick Log favorites · clear fields to remove',[
    ['Expense amount in ₹', saved.amount], ['Merchant', saved.merchant], ['Category', saved.category],
    ['Repeatable memory title', saved.memory]
  ]);
  if (!fields) return;
  const [money,merchant,category,memory] = fields.map(v=>v.trim());
  const amount = Number(money);
  if ((money || merchant) && (!merchant || !/^\d+(?:\.\d{1,2})?$/.test(money) || amount < 0.01 || amount > 500000))
    return notifySimple('Check expense','Enter both a merchant and a positive amount up to ₹500,000 with at most two decimal places.');
  if (merchant.length > 24 || category.length > 24 || memory.length > 32)
    return notifySimple('Shorten the text','Use up to 24 characters for merchant and category, and 32 for a favorite memory.');
  if (Keychain.contains(CONFIRM_KEY)) Keychain.remove(CONFIRM_KEY);
  Keychain.set(FAVORITES_KEY,JSON.stringify({amount,merchant,category,memory}));
  await notifySimple('Favorites saved','Tap Expense or Memory on the Actions widget, then confirm. Clear its fields to return to the regular form.');
}

async function handleFavorite(actionId) {
  if (actionId === 'preset_cancel') {
    if (Keychain.contains(CONFIRM_KEY)) Keychain.remove(CONFIRM_KEY);
    return '';
  }
  const match = /^preset_save_(cash|memory)_([a-z0-9]+)$/.exec(actionId);
  if (!match) return '';
  let pending;
  try { pending = JSON.parse(getKey(CONFIRM_KEY)); } catch (_) {}
  if (!pending || pending.key !== match[1] || pending.id !== match[2] ||
      pending.day !== dayStateKey() || Date.now() > pending.expires) return 'Tap again';
  const entry = favoriteEntry(pending.key,readCache());
  if (!entry || JSON.stringify(entry) !== pending.entry || pending.destination !== getKey(KEYS.captureUrl)) return 'Tap again';
  Keychain.remove(CONFIRM_KEY);
  const result = await submitCaptureWithOutbox({...entry, requestId:pending.id},4);
  return result.ok ? 'Saved' : result.queued ? 'Queued' : 'Not saved';
}

function showFavorite(w,key,entry) {
  const id = makeRequestId();
  Keychain.set(CONFIRM_KEY, JSON.stringify({key,id,day:dayStateKey(),expires:Date.now()+120000,
    entry:JSON.stringify(entry),destination:getKey(KEYS.captureUrl)}));
  w.url = orbitQuickActionUrl(key);
  w.addSpacer();
  addLabel(w,key === 'cash' ? 'SAVE EXPENSE?' : 'SAVE MEMORY?',PALETTE.mint,10,true);
  w.addSpacer(5);
  const title = w.addText(key === 'cash' ? '₹' + entry.amount.toLocaleString('en-IN') + ' · ' + entry.merchant : entry.title);
  title.font = Font.semiboldSystemFont(13);
  title.textColor = hex(PALETTE.textPrimary,1);
  title.lineLimit = 2;
  title.minimumScaleFactor = 0.75;
  if (key === 'cash') addLabel(w,entry.category,PALETTE.textSecondary,9,false);
  w.addSpacer(7);
  const controls = w.addStack();
  controls.centerAlignContent();
  controls.addButton('Save',{id:'preset_save_'+key+'_'+id});
  controls.addSpacer(4);
  controls.addButton('Cancel',{id:'preset_cancel'});
  w.addSpacer(5);
  addLabel(w,'Custom entry ↗',PALETTE.textSecondary,9,false);
  w.addSpacer();
  return w;
}

function buildQuickActionsWidget(w, snap, family, isPrivate, state, opts) {
  const isSmall = family === 'small';
  // Small widgets have a single URL. Native controls take precedence over it.
  if (isSmall) w.url = orbitQuickActionUrl('quick');
  const f = (snap && snap.finora) || {};
  const g = (snap && snap.family) || {};
  const y = (snap && snap.yutori) || {};
  const hideF = isPrivate || Boolean(f.hidden);
  const hideG = isPrivate || Boolean(g.hidden);
  const wBonus = getOptimisticWaterBonus();
  const subWater = !isPrivate && y.ok
    ? orbitWaterHint(y.waterToday,opts.waterGoal || 2.5,wBonus) : 'Tap to log';
  const subExp = (!hideF && f.ok && f.pendingReviewCount > 0) ? (f.pendingReviewCount + ' to review') : 'Quick cash';
  const subMem = !hideG && g.ok && g.daysSinceMemory === 0 ? 'Today' :
    !hideG && g.ok && g.daysSinceMemory > 0 ? g.daysSinceMemory + 'd ago' : 'Log moment';
  const subAi = 'Text / Voice';
  const status = widgetStatus(state, isPrivate);

  const padX = isSmall ? 9 : 12;
  const padY = isSmall ? 9 : 11;
  const gap = isSmall ? 7 : 8;
  const favorites = {};
  if (!isPrivate && !(opts && opts.discreet) && isCaptureConfigured() && typeof w.addButton === 'function') {
    for (const key of ['cash','memory']) favorites[key] = favoriteEntry(key,snap);
  }
  const tileW = isSmall ? 61 : 148;
  const tileH = isSmall ? (status ? 52 : 60) : 50;
  w.setPadding(padY, padX, padY, padX);
  w.backgroundImage = opts.paper || renderCompanionCanvas(isSmall ? 168 : 370, 168, getEffectiveHour());

  for (const key of ['cash','memory']) {
    if (favorites[key] && opts && opts.actionId === 'preset_'+key) return showFavorite(w,key,favorites[key]);
  }
  if (!isSmall || status) {
    const hdr = w.addStack();
    hdr.centerAlignContent();
    if (!isSmall) addLabel(hdr, 'QUICK LOG', PALETTE.textMuted, 8.5, true);
    hdr.addSpacer();
    if (status) addLabel(hdr, status, PALETTE.amber, 8.5, true);
    w.addSpacer(isSmall ? 4 : 6);
  } else {
    w.addSpacer();
  }

  const clear = opts.background === 'transparent' || !!opts.paper;
  const mkTile = function (row, label, sub, icon, color, opts) {
    const tile = row.addStack();
    tile.layoutVertically();
    tile.centerAlignContent();
    tile.setPadding(4, 4, 4, 4);
    tile.cornerRadius = 12;
    tile.backgroundColor = clear ? hex('#0A1220',0.48) : hex('#FFFFFF', 0.05);
    tile.borderColor = hex('#FFFFFF', 0.11);
    tile.borderWidth = 0.8;
    tile.size = new Size(tileW, tileH);
    if (opts && opts.actionId && typeof tile.setAction === 'function') {
      tile.setAction(label, { id: opts.actionId });
    } else if (opts && opts.url) {
      tile.url = opts.url;
    }
    addCinemaSymbol(tile, icon, isSmall ? 13.5 : 14.5, color);
    tile.addSpacer(3);
    const t = tile.addText(label);
    t.font = Font.semiboldSystemFont(isSmall ? 9.5 : 11);
    t.textColor = hex(PALETTE.textPrimary, 0.94);
    t.lineLimit = 1;
    t.minimumScaleFactor = 0.78;
    t.centerAlignText();
    if (sub) {
      const s = tile.addText(sub);
      s.font = Font.mediumSystemFont(isSmall ? 8.1 : 9);
      s.textColor = hex('#D2DDEC', 0.98);
      s.lineLimit = 1;
      s.minimumScaleFactor = 0.8;
      s.centerAlignText();
    }
  };

  const tiles = {
    water: ['+500 ml', subWater, 'drop.fill', PALETTE.cyan],
    cash: ['+ Expense', favorites.cash ? '₹' + favorites.cash.amount.toLocaleString('en-IN') : subExp, 'wallet.pass', PALETTE.mint],
    memory: ['+ Memory', favorites.memory ? 'Favorite' : subMem, 'heart.fill', PALETTE.lavender],
    capture: ['AI Log', subAi, 'sparkles', PALETTE.gold]
  };
  const order = (opts && opts.order) || Object.keys(tiles);
  for (let n = 0; n < 4; n += 2) {
    if (n) w.addSpacer(gap);
    const row = w.addStack();
    row.centerAlignContent();
    row.addSpacer();
    for (const key of order.slice(n, n + 2)) {
      if (key === order[n+1]) row.addSpacer(gap);
      const actionId = key === 'water' && !isPrivate && isCaptureConfigured() ? 'water_plus' :
        favorites[key] ? 'preset_'+key : null;
      mkTile(row, ...tiles[key], { actionId, url: orbitQuickActionUrl(key) });
    }
    row.addSpacer();
  }
  w.addSpacer();
  return w;
}

// ============================================================================
// CINEMA COMPACT DECK — 3 Bespoke Vector Scenes + Persistent 5-Control Dock
// (Separate state & opt-in `cinema` parameter; leaves `deck` untouched!)
// ============================================================================

function cinemaStatePath() {
  const fm = FileManager.local();
  const baseDir = (typeof fm.libraryDirectory === 'function') ? fm.libraryDirectory() : fm.documentsDirectory();
  const dir = fm.joinPath(baseDir, 'OrbitState');
  if (!fm.fileExists(dir) && typeof fm.createDirectory === 'function') fm.createDirectory(dir, true);
  return fm.joinPath(dir, 'OrbitCinemaState.json');
}

function readCinemaState(defaults) {
  const fm = FileManager.local();
  const p = cinemaStatePath();
  if (!fm.fileExists(p)) return Object.assign({}, defaults);
  const raw = fm.readString(p);
  const saved = JSON.parse(raw);
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Malformed Cinema state');
  return Object.assign({}, defaults, saved);
}

function writeCinemaState(st) {
  const fm = FileManager.local();
  if (typeof fm.writeString === 'function') fm.writeString(cinemaStatePath(), JSON.stringify(st));
}

// Smart opening priority (runs on first use or new local day; never overrides manual browsing!)
function pickInitialCinemaSheet(snap) {
  const f = (snap && snap.finora) || {};
  const g = (snap && snap.family) || {};
  const y = (snap && snap.yutori) || {};
  if (g.ok && (g.overdueCount > 0 || g.daysUntil === 0)) return 'growing';
  if (y.ok && (y.dueTodayTasks > 0 || (Array.isArray(y.dueTaskTitles) && y.dueTaskTitles.length > 0))) return 'yutori';
  if (f.ok && (f.paceState === 'over' || (typeof f.safeToSpend === 'number' && f.safeToSpend <= 0))) return 'finora';
  if (y.ok && (Math.max(0, (y.dailyGoal || 0) - (y.completedToday || 0)) > 0)) return 'yutori';
  if (g.ok && g.latestMemoryTitle && !g.hidden) return 'growing';
  return CINEMA_SHEETS.find(function (k) { return snap && snap[k === 'growing' ? 'family' : k] && snap[k === 'growing' ? 'family' : k].ok; }) || 'yutori';
}

function applyCinemaAction(actionId, snap, initialSheet) {
  const today = dayStateKey();
  const smart = initialSheet && CINEMA_SHEETS.includes(initialSheet) ? initialSheet : pickInitialCinemaSheet(snap);
  const defaults = { sheet: smart, detail: false, viewDate: today };
  let st = defaults;
  let dirty = false;
  try {
    st = readCinemaState(defaults);
  } catch (_) {
    return defaults;
  }
  if (!CINEMA_SHEETS.includes(st.sheet)) { st.sheet = smart; dirty = true; }
  if (st.viewDate !== today) {
    st.sheet = smart;
    st.detail = false;
    st.viewDate = today;
    dirty = true;
  }
  const cur = CINEMA_SHEETS.indexOf(st.sheet);
  if (actionId === 'cinema_prev') {
    st.sheet = CINEMA_SHEETS[(cur + CINEMA_SHEETS.length - 1) % CINEMA_SHEETS.length];
    st.detail = false;
    dirty = true;
  } else if (actionId === 'cinema_next') {
    st.sheet = CINEMA_SHEETS[(cur + 1) % CINEMA_SHEETS.length];
    st.detail = false;
    dirty = true;
  } else if (actionId === 'cinema_yutori' || actionId === 'cinema_finora' || actionId === 'cinema_growing') {
    const target = actionId.slice(7);
    if (target === st.sheet) st.detail = !st.detail;
    else { st.sheet = target; st.detail = false; }
    dirty = true;
  } else if (actionId === 'cinema_detail') {
    st.detail = !st.detail;
    dirty = true;
  }
  if (dirty) {
    try { writeCinemaState(st); } catch (_) {}
  }
  return st;
}

// Compute actual minus planned remaining balance at the exact same latest finite index.
function finoraPlanGap(f) {
  const burn = Array.isArray(f && f.burnSeries) ? f.burnSeries : [];
  const ideal = Array.isArray(f && f.idealSeries) ? f.idealSeries : [];
  const len = Math.min(burn.length, ideal.length);
  for (let i = len - 1; i >= 0; i--) {
    const a = burn[i];
    const p = ideal[i];
    if (typeof a === 'number' && Number.isFinite(a) && typeof p === 'number' && Number.isFinite(p)) {
      return { index: i, actual: Math.round(a), planned: Math.round(p), gap: Math.round(a - p) };
    }
  }
  return null;
}

function cinemaHeadlineFont(preset, size, italic) {
  const s = preset === 'compact' ? Math.round(size * 0.88) : size;
  if (preset === 'modern') return Font.semiboldSystemFont ? Font.semiboldSystemFont(s) : Font.boldSystemFont(s);
  try {
    return new Font(italic ? 'Palatino-Italic' : 'Georgia-Bold', s);
  } catch (_) {
    return serifFont(s, italic);
  }
}

// Pure presentation model — zero duplicate facts between scene and persistent footer!
function careHeadline(raw) {
  return String(raw).replace(/\s+\+(\d+)$/,(_,count) => ' (' + (Number(count)+1) + ' due)');
}

function buildCinemaModel(snap, sheet, isPrivate, effectiveHour, opts) {
  const f = (snap && snap.finora) || {};
  const g = (snap && snap.family) || {};
  const y = (snap && snap.yutori) || {};
  const b = (snap && snap.brief) || {};
  const hideF = isPrivate || Boolean(f.hidden) || f.safeToSpend === null;
  const hideG = isPrivate || Boolean(g.hidden);
  const pack = SCENE_PACKS[(opts && opts.pack) || 'cinema'] || SCENE_PACKS.cinema;
  const phase = watershedTimePhase(effectiveHour);
  const isNight = phase === 'night';
  const canWater = Boolean(opts && opts.captureConfigured) && !isPrivate && y.ok;
  const wBonus = getOptimisticWaterBonus();
  const waterVal = (typeof y.waterToday === 'number' ? y.waterToday : 0) + wBonus;

  // Each active scene can replace its footer value to avoid repeating the headline.
  const mf = mindfulFinance(f);
  const gOverdue = Boolean(!hideG && g.ok && g.overdueCount > 0);
  const gDueTxt = !g.ok ? '—' : gOverdue ? 'Overdue' : (typeof g.daysUntil === 'number' ? (g.daysUntil === 0 ? 'Care today' : ('Care in ' + g.daysUntil + 'd')) : 'Care');
  const footer = {
    yutori: { id: 'cinema_yutori', icon: 'figure.walk', label: isPrivate ? 'Today' : y.ok ? ((y.completedToday || 0) + '/' + Math.max(1, y.dailyGoal || 5)) : '—', urgent: false },
    finora: {
      id: 'cinema_finora',
      icon: 'wallet.pass',
      label: hideF ? 'Budget' : !f.ok ? '—' : (mf.overCap ? 'Over' : (formatInr(mf.targetDaily) + '/day')),
      urgent: Boolean(!hideF && f.ok && f.paceState === 'over')
    },
    growing: { id: 'cinema_growing', icon: gOverdue ? 'exclamationmark.triangle.fill' : 'heart', label: hideG ? 'Care' : gDueTxt, urgent: !hideG && gOverdue }
  };

  const sceneMood = isPrivate ? 'calm' : b.sceneMood || (gOverdue || (!hideF && f.paceState === 'over') ? 'alert' : 'calm');
  const cue = !isPrivate && b.cinemaCue ? String(b.cinemaCue).trim() : '';
  const aiSource = !isPrivate && b.source === 'gemini' ? 'gemini' : '';

  if (sheet === 'yutori') {
    const {openDue:due,openRem:rem} = routineQueue(y,effectiveHour,readDetailState().doneIds);
    const goalMet = !isPrivate && y.ok && (y.dailyGoal || 0) > 0 && (y.completedToday || 0) >= (y.dailyGoal || 0) && !due.length;
    const suggestion = orbitSuggestion(phase, due[0], rem[0], goalMet);
    const rawHead = !y.ok ? 'Check routine' : isPrivate ? 'Daily routine' : suggestion.title;
    const headline = isPrivate ? rawHead : smartHeadline(rawHead);
    const metrics = [];
    if (y.ok && !isPrivate && typeof y.stepsToday === 'number') metrics.push({ icon: 'shoeprints.fill', text: y.stepsToday.toLocaleString('en-IN') + (opts && opts.stepsGoal ? '/' + opts.stepsGoal.toLocaleString('en-IN') : '') });
    if (y.ok && !isPrivate && (Number.isFinite(y.waterToday) || wBonus > 0)) {
      const value = Math.round(waterVal * 100) / 100;
      const goal = opts && opts.waterGoal;
      const text = wBonus > 0 ? 'Queued' : value + (goal && value < goal ? '/' + goal : '') + ' L' + (goal && value >= goal ? ' ✓' : '');
      metrics.push({icon:'drop.fill',text,waterPlus:canWater});
    }
    if (!isPrivate && y.ok && Number.isFinite(y.completedToday) && y.dailyGoal > 0) {
      metrics.push({ icon: 'checkmark.circle', text: y.completedToday + '/' + y.dailyGoal, ratio:y.completedToday / y.dailyGoal });
    }
    const story = !isPrivate && b.rhythmStory ? String(b.rhythmStory).trim() : '';
    const following = due[1] || rem[0];
    const detailLine = isPrivate
      ? 'Personal routine details masked.'
      : !y.ok ? 'Routine data unavailable.' : due.length ? [suggestion.why, following && 'Next · ' + following].filter(Boolean).join('    ')
      : [suggestion.why, story || cue, typeof y.sleepToday === 'number' ? ('Sleep ' + y.sleepToday + 'h') : ''].filter(Boolean).join(' · ');
    return { sheet: 'yutori', title: 'YUTORI', eyebrowRight: phase.toUpperCase(), accent: pack.yutori.accent, headline: headline, italic: false, metrics: metrics, detailLine: detailLine, cue: cue, aiSource: aiSource, rhythm7d: (!isPrivate && Array.isArray(y.rhythm7d)) ? y.rhythm7d : [], goalMet: goalMet, sceneMood: sceneMood, isNight: isNight, footer: footer, pack: pack };
  }

  if (sheet === 'finora') {
    const gapInfo = (!hideF && f.ok) ? finoraPlanGap(f) : null;
    let headline = 'On plan';
    if (!f.ok) headline = 'Check ledger';
    else if (hideF) headline = 'Daily budget';
    else if (mf.overCap) headline = (typeof f.overCapBy === 'number' && f.overCapBy > 0) ? (formatInrCompact(f.overCapBy) + ' over cap') : 'Pause optional spend';
    else if (gapInfo) {
      if (gapInfo.gap < 0) headline = formatInrCompact(Math.abs(gapInfo.gap)) + ' over pace';
      else if (gapInfo.gap > 0) headline = formatInrCompact(gapInfo.gap) + ' under pace';
      else headline = 'On plan';
    } else if (f.pendingReviewCount > 0) headline = 'Review ' + f.pendingReviewCount + ' items';
    else headline = f.moodLabel || 'On plan';

    const eyebrowRight = hideF ? 'PRIVATE' : !f.ok ? 'CHECK' : (mf.overCap ? 'OVER CAP' : f.paceState === 'watch' ? 'TIGHT' : 'ON PLAN') + (typeof f.daysLeft === 'number' ? (' · ' + f.daysLeft + 'D LEFT') : '');
    const metrics = [];
    if (f.ok && !hideF) metrics.push({ icon: 'shield.fill', text: formatInrCompact(mf.bufferReserve) + ' kept' });
    if (f.ok && !hideF && orbitPaymentLabel(f)) metrics.push({ icon: 'calendar', text: orbitPaymentLabel(f), warn: true });
    else if (f.ok && !hideF && f.pendingReviewCount > 0) metrics.push({ icon: 'exclamationmark.triangle.fill', text: 'Review ' + f.pendingReviewCount, warn: true });
    else if (f.ok && !hideF && f.topCategory && typeof f.topCategory.sharePct === 'number') {
      const catName = String(f.topCategory.name || '');
      const catIcon = /hous|rent|emi/i.test(catName) ? 'house.fill' : 'chart.pie.fill';
      metrics.push({ icon: catIcon, text: catName.slice(0, 10) + ' ' + f.topCategory.sharePct + '%' });
    }
    const prevMonthName = (function (period) {
      const m = /^(\d{4})-(\d{2})$/.exec(String(period || ''));
      if (!m) return 'last mo';
      const idx = (parseInt(m[2], 10) + 10) % 12;
      return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][idx];
    })(f.period);
    const commitNote = (f.unpaidCommitted > 0) ? (' · Bills ' + formatInrCompact(f.unpaidCommitted) + ' unpaid') : '';
    const deltaNote = (f.topCategory && f.topCategory.name)
      ? (' · ' + f.topCategory.name + (typeof f.topCategoryDeltaPct === 'number'
        ? ((f.topCategoryDeltaPct >= 0 ? ' up ' : ' down ') + Math.abs(f.topCategoryDeltaPct) + '% vs ' + prevMonthName)
        : ''))
      : '';
    const revNote = f.pendingReviewCount > 0 ? (f.pendingReviewCount + ' unreviewed · ') : '';
    const story = !hideF && b.moneyStory ? String(b.moneyStory).trim() : '';
    const detailLine = hideF
      ? 'Amounts masked in privacy mode.'
      : (mf.overCap
        ? (revNote + (story || 'Pause optional spend') + commitNote + deltaNote)
        : (gapInfo
          ? (revNote + 'Actual ' + formatInrCompact(gapInfo.actual) + ' vs Plan ' + formatInrCompact(gapInfo.planned) + (story ? (' · ' + story) : '') + commitNote + deltaNote)
          : (revNote + (story || cue || ('Actual vs Plan' + commitNote + deltaNote)))));
    return { sheet: 'finora', title: 'FINORA', eyebrowRight: eyebrowRight, accent: !hideF && mf.overCap ? pack.warn : pack.finora.accent, headline: headline, italic: false, metrics: metrics, detailLine: detailLine, cue: cue, aiSource: aiSource, gapInfo: gapInfo, overCap: !hideF && mf.overCap, sceneMood: sceneMood, isNight: isNight, footer: footer, pack: pack };
  }

  // Growing sheet — care visit or quiet memory quote ONLY when day is truly complete & no urgent care
  const hasDueTasks = y.ok && (y.dueTodayTasks > 0 || (Array.isArray(y.dueTaskTitles) && y.dueTaskTitles.length > 0));
  const memoryMode = g.ok && !hideG && !gOverdue && !(typeof g.daysUntil === 'number' && g.daysUntil <= 7) && Boolean(g.latestMemoryTitle) && (y.ok && !hasDueTasks && y.completedToday >= Math.max(1, y.dailyGoal || 5));
  const rawTitle = hideG ? 'Care schedule' : (!g.ok ? 'Check care log' : memoryMode ? ('“' + g.latestMemoryTitle + '”') : (g.nextTitle || 'All caught up'));
  const headline = memoryMode ? rawTitle : careHeadline(rawTitle);
  const eyebrowRight = hideG ? 'PRIVATE' : gOverdue ? 'OVERDUE' : (typeof g.daysUntil === 'number' ? (g.daysUntil === 0 ? 'DUE TODAY' : g.daysUntil <= 14 ? ('DUE IN ' + g.daysUntil + 'D') : ('IN ' + g.daysUntil + 'D')) : (memoryMode ? 'MEMORY' : 'CALM'));

  const metrics = [];
  if (g.ok && !hideG && g.childName) metrics.push({ icon: 'figure.and.child.holdinghands', text: g.childName + (g.ageShort ? (' · ' + g.ageShort) : '') });
  if (g.ok && !hideG && (g.nextDayShort || g.nextDateShort) && !memoryMode) metrics.push({ icon: 'calendar', text: g.nextDayShort || g.nextDateShort });
  else if (g.ok && memoryMode && typeof g.memoryCount === 'number') metrics.push({ icon: 'book.closed.fill', text: String(g.memoryCount) + ' saved' });
  // One story at a time. Personal memories have their own row in Details.
  const date = g.nextDayShort || g.nextDateShort;
  const detailLine = hideG ? 'Personal care details masked.'
    : !g.ok ? 'Care data unavailable.'
    : memoryMode ? [Number.isFinite(g.daysSinceMemory) ? (g.daysSinceMemory === 0 ? 'Saved today' : 'Saved ' + g.daysSinceMemory + 'd ago') : '',
        Number.isFinite(g.memoryCount) ? g.memoryCount + ' memories' : ''].filter(Boolean).join(' · ') || 'Family memory'
    : [date, g.nextStage ? 'Stage ' + g.nextStage : '', g.prepAction || (g.prepStatus === 'booked' ? 'Visit booked' : date ? 'Check the visit plan' : 'Review the care schedule')].filter(Boolean).join(' · ');
  return {
    sheet: 'growing', title: 'GROWING', eyebrowRight: eyebrowRight, accent: gOverdue ? pack.warn : pack.growing.accent,
    headline: headline, supBadge: '', italic: memoryMode, metrics: metrics,
    detailLine: detailLine, cue: '', aiSource: '', overdue: gOverdue, doneVaccines: g.doneVaccines || 0, totalVaccines: Math.max(1, g.totalVaccines || 1),
    sceneMood: sceneMood, isNight: isNight, footer: footer, pack: pack
  };
}

function addCinemaSymbol(parent, name, size, colorHex) {
  if (typeof SFSymbol === 'undefined' || !SFSymbol.named) return;
  const sym = SFSymbol.named(name) || SFSymbol.named('circle.fill');
  if (!sym) return;
  if (typeof sym.applyFont === 'function') sym.applyFont(Font.mediumSystemFont ? Font.mediumSystemFont(size) : Font.systemFont(size));
  const img = parent.addImage(sym.image);
  img.imageSize = new Size(size, size);
  img.tintColor = hex(colorHex, 1);
}

function buildCinemaMedium(w, snap, state, isPrivate, effectiveHour, opts) {
  const first = opts.initialSheet || (opts.focus !== 'auto' && opts.focus) || null;
  const act = opts.preview ? {sheet:first || pickInitialCinemaSheet(snap),detail:false}
    : applyCinemaAction(opts.actionId, isPrivate ? null : snap, first || (isPrivate ? 'yutori' : null));
  const landscapeHour = orbitLight(effectiveHour, opts.landscape);
  const model = buildCinemaModel(snap, act.sheet, isPrivate, effectiveHour, {
    pack: opts && opts.pack,
    stepsGoal: opts.density === 'calm' ? null : opts.stepsGoal || 8000,
    waterGoal: opts.density === 'calm' ? null : opts.waterGoal || 2.5,
    captureConfigured: isCaptureConfigured()
  });
  model.life = orbitLife(act.sheet,snap,isPrivate,opts.waterGoal || 2.5,getOptimisticWaterBonus());
  model.seasonal = opts.landscape === 'seasonal';
  model.theme = opts.pack;
  if (act.sheet === 'yutori') model.eyebrowRight = watershedTimePhase(landscapeHour).toUpperCase();
  const data = snap[act.sheet === 'growing' ? 'family' : act.sheet] || {};
  if (!isPrivate && !data.hidden && data.ok) {
    if (act.sheet === 'yutori') {
      const water = (data.waterToday || 0) + getOptimisticWaterBonus();
      for (const m of model.metrics) {
        if (m.icon === 'shoeprints.fill') m.ratio = data.stepsToday / (opts.stepsGoal || 8000);
        if (m.icon === 'drop.fill') m.ratio = water / (opts.waterGoal || 2.5);
      }
      model.footer.yutori.label = Number.isFinite(data.streakDays) ? data.streakDays + 'd streak' : model.footer.yutori.label;
    } else if (act.sheet === 'finora') {
      const pace = orbitPace(data,false);
      if (pace) {
        const bill = model.metrics.find(m => m.icon === 'calendar');
        model.metrics = [{icon:'calendar',text:'Month '+pace.month+'%',ratio:pace.month/100},
          {icon:'wallet.pass',text:'Budget '+pace.used+'%',ratio:pace.used/100,warn:pace.gap < 0}];
        if (bill) model.metrics.push(bill);
      }
    } else if (!model.italic && data.totalVaccines > 0 && model.metrics.length < 3) {
      model.metrics.push({icon:'checkmark.circle', text:data.doneVaccines+'/'+data.totalVaccines+' doses', ratio:data.doneVaccines/data.totalVaccines});
    }
  }
  if (act.sheet === 'growing' && !isPrivate && data.ok && !data.hidden) {
    model.footer.growing.label = model.italic ? 'Memories' : 'Care';
    if (model.italic) model.eyebrowRight = 'MEMORY';
  }
  if (opts.density === 'calm') model.metrics = model.metrics.slice(0,2);
  const fontPreset = (opts && opts.font) || 'editorial';
  const pack = model.pack;
  const isDetail = Boolean(act.detail);

  w.setPadding(12, 14, 7, 14);
  // Render at exact pt dimensions (370×168) with respectScreenScale=true -> native crisp Retina at 1/4th RAM!
  w.backgroundImage = opts.paper || renderCinemaCanvas(370, 168, model, snap, isPrivate, landscapeHour, isDetail, opts.pack === 'minimal' ? 'minimal' : opts.sky);

  // Upper 71%: single cinematic story OR detail view (tap headline to toggle detail!)
  // The website link must be outside the tappable story, so the story
  // control cannot intercept an explicit request to open the web app.
  const eyebrowRow = w.addStack();
  eyebrowRow.centerAlignContent();
  addLabel(eyebrowRow, model.title, model.accent, 9.5, true);
  if (model.aiSource === 'gemini') {
    eyebrowRow.addSpacer(6);
    const aiPill = eyebrowRow.addStack();
    aiPill.centerAlignContent();
    aiPill.spacing = 2.5;
    aiPill.setPadding(1, 4.5, 1, 4.5);
    aiPill.backgroundColor = hex('#050608', 0.56);
    aiPill.cornerRadius = 4;
    addCinemaSymbol(aiPill, 'sparkles', 7.2, model.accent);
    addLabel(aiPill, 'AI', model.accent, 6.8, true);
  }
  const statusText = widgetStatus(state, isPrivate);
  if (statusText) {
    eyebrowRow.addSpacer(6);
    addLabel(eyebrowRow, statusText, PALETTE.amber, 8, true);
  }
  eyebrowRow.addSpacer();
  if (model.eyebrowRight) {
    // Keep the small status legible even against snow and bright sky.
    const status = eyebrowRow.addStack();
    status.setPadding(1, 4, 1, 4);
    status.backgroundColor = hex('#050608', 0.60);
    status.cornerRadius = 4;
    const er = status.addText(model.eyebrowRight);
    er.font = Font.semiboldSystemFont(7.8);
    er.textColor = hex(PALETTE.textPrimary, 0.96);
    er.lineLimit = 1;
  }
  const sheetAppUrl = model.sheet === 'finora' ? website('finora') : model.sheet === 'growing' ? website('family') : website('yutori');
  if (validAppUrl(sheetAppUrl)) {
    eyebrowRow.addSpacer(4);
    const open = eyebrowRow.addStack();
    open.setPadding(1.5, 3.5, 1.5, 3.5);
    open.backgroundColor = hex('#050608', 0.56);
    open.cornerRadius = 4;
    open.url = sheetAppUrl;
    addCinemaSymbol(open, 'arrow.up.right', 7.2, model.accent);
  }

  const stage = w.addStack();
  stage.layoutVertically();
  if (opts.background === 'transparent') {
    stage.backgroundColor = hex('#071020',0.4);
    stage.cornerRadius = 11;
    stage.setPadding(0,7,5,7);
  } else stage.setPadding(0,2,0,2);
  if (typeof stage.setAction === 'function') stage.setAction('Toggle detail', { id: 'cinema_detail' });
  else stage.url = orbitNavigationUrl('cinema_detail', isPrivate, opts && opts.discreet);
  stage.addSpacer(isDetail ? 6 : 8);

  if (isDetail) {
    const dt = stage.addText(model.headline + (model.supBadge ? (' ' + model.supBadge) : ''));
    dt.font = cinemaHeadlineFont(fontPreset, 16, model.italic);
    dt.textColor = hex(PALETTE.textPrimary, 1);
    dt.lineLimit = model.headline.length > 30 ? 2 : 1;
    dt.minimumScaleFactor = 0.78;
    stage.addSpacer(4);
    const body = stage.addText(model.detailLine);
    body.font = Font.mediumSystemFont(11);
    body.textColor = hex(PALETTE.textSecondary, 0.96);
    body.lineLimit = 2;
    body.minimumScaleFactor = 0.84;
  } else {
    const hRow = stage.addStack();
    hRow.bottomAlignContent();
    const hBox = hRow.addStack();
    hBox.size = new Size(model.supBadge ? 176 : 234, 0);
    hBox.bottomAlignContent();
    const wrap = model.headline.length > 24;
    const hTxt = hBox.addText(model.headline);
    hTxt.font = cinemaHeadlineFont(fontPreset, wrap ? 16 : model.headline.length > 16 ? 19 : 23, model.italic);
    hTxt.textColor = hex(PALETTE.textPrimary, 1);
    hTxt.lineLimit = wrap ? 2 : 1;
    hTxt.minimumScaleFactor = 0.8;
    hBox.addSpacer();
    if (model.supBadge) {
      hRow.addSpacer(3);
      const sup = hRow.addText(model.supBadge);
      sup.font = Font.boldSystemFont(11);
      sup.textColor = hex(model.accent, 0.95);
    }
    hRow.addSpacer();

    if (!wrap && opts.density === 'detailed' && !isPrivate && !data.hidden) {
      const left = Math.max(0, data.dailyGoal - data.completedToday);
      const progress = act.sheet === 'yutori' && data.dailyGoal > 0 && Number.isFinite(left)
        ? (left === 0 ? 'Goal met' : left + (left === 1 ? ' activity left' : ' activities left')) + ' · ' : '';
      const hint = stage.addText(model.life && act.sheet === 'finora' ? model.life.text : progress + model.detailLine);
      hint.font = Font.mediumSystemFont(9); hint.textColor = hex('#DBEAFF',0.95); hint.lineLimit = 1;
    }
    stage.addSpacer(wrap || opts.density === 'detailed' ? 3 : 7);

    // Compact icon-led metric strip (ZERO duplicates with footer!)
    const mRow = stage.addStack();
    mRow.centerAlignContent();
    model.metrics.forEach(function (m, idx) {
      const withMeter = Number.isFinite(m.ratio) && opts.progress !== 'none';
      const column = mRow.addStack();
      column.layoutVertically();
      const item = column.addStack();
      const metricColor = m.warn ? pack.warn : m.icon === 'drop.fill' ? pack.water : model.accent;
      item.centerAlignContent();
      item.spacing = 4;
      if (m.waterPlus) {
        item.setPadding(2.5, 6.5, 2.5, 6.5);
        item.backgroundColor = hex(pack.water, 0.16);
        item.cornerRadius = 9;
        if (typeof item.setAction === 'function') item.setAction('Log 0.5L water', { id: 'water_plus' });
        else item.url = orbitQuickActionUrl('water');
      }
      if (withMeter && opts.progress === 'rings') {
        addMeter(item,'rings',m.ratio,metricColor);
      } else addCinemaSymbol(item, m.icon, 11, metricColor);
      if (withMeter && opts.progress !== 'rings') {
        column.addSpacer(3);
        addMeter(column,opts.progress,m.ratio,metricColor);
      }
      const t = item.addText(m.text + (m.waterPlus ? ' +' : ''));
      t.font = Font.semiboldSystemFont(11);
      t.minimumScaleFactor = 0.78;
      t.textColor = hex(m.warn ? pack.warn : PALETTE.textPrimary, 0.94);
      t.lineLimit = 1;
      if (idx < model.metrics.length - 1) mRow.addSpacer(9);
    });
    mRow.addSpacer();
  }

  w.addSpacer();

  // Lower 29%: persistent 5-control dock (‹ | Yutori | Finora | Growing | ›)
  const dock = w.addStack();
  dock.centerAlignContent();
  dock.setPadding(4, 2, 1, 2);
  if (opts.background === 'transparent') {
    dock.backgroundColor = hex('#071020',0.42);
    dock.cornerRadius = 12;
  }

  addActionButton(dock, '', 'cinema_prev', {
    symbol: 'chevron.left', size: 11, padding: 6, label: 'Previous sheet',
    color: PALETTE.textPrimary, background: '#FFFFFF', opacity: 0.08
  });
  dock.addSpacer();

  ['yutori', 'finora', 'growing'].forEach(function (key) {
    const fItem = model.footer[key];
    const active = model.sheet === key;
    const tint = fItem.urgent ? pack.warn : (active ? model.accent : '#9EB0C5');
    const col = dock.addStack();
    col.layoutVertically();
    col.centerAlignContent();
    col.setPadding(3, 8, 3, 8);
    if (typeof col.setAction === 'function') col.setAction(key, { id: fItem.id });
    else col.url = orbitNavigationUrl(fItem.id, isPrivate, opts && opts.discreet);

    const inner = col.addStack();
    inner.centerAlignContent();
    inner.spacing = 4;
    addCinemaSymbol(inner, fItem.icon, 10.5, tint);
    const lbl = inner.addText(fItem.label);
    lbl.font = Font.semiboldSystemFont(10.5);
    lbl.textColor = hex(active ? PALETTE.textPrimary : '#CBDBEC', 1);
    lbl.lineLimit = 1;
    lbl.minimumScaleFactor = 0.78;

    col.addSpacer(2.5);
    const u = col.addStack();
    u.size = new Size(20, 2);
    u.cornerRadius = 1;
    u.backgroundColor = active ? hex(model.accent, 0.96) : hex('#FFFFFF', 0);
    dock.addSpacer();
  });

  addActionButton(dock, '', 'cinema_next', {
    symbol: 'chevron.right', size: 11, padding: 6, label: 'Next sheet',
    color: PALETTE.textPrimary, background: '#FFFFFF', opacity: 0.08
  });
  return w;
}

// Parse baby age in weeks (e.g. '7w', '3m', '1y') so growth rings reflect real age chapter.
function parseAgeWeeks(ageShort) {
  const m = /^(\d+(?:\.\d+)?)\s*([dwmy])/i.exec(String(ageShort || '').trim());
  if (!m) return 6;
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === 'd') return n / 7;
  if (unit === 'm') return n * 4.345;
  if (unit === 'y') return n * 52.14;
  return n;
}


// ============================================================================
// Tactile Obsidian Diorama Plates (Pre-baked 740×336 JPEGs + Vector Fallback)
// ============================================================================

// All four special photographs use dusk lighting. Other phases keep their
// own landscape, with the status still visible in the headline and dock.
function selectPlateName(sheet, hr, model, snap, isPrivate) {
  const phase = watershedTimePhase(hr);
  const base = sheet + '_' + phase + '.jpg';
  if (phase !== 'dusk' || isPrivate || !model) return base;
  if (sheet === 'yutori' && model.goalMet) return 'yutori_complete.jpg';
  if (sheet === 'growing' && model.overdue && !(snap && snap.family && snap.family.hidden)) return 'growing_overdue.jpg';
  if (sheet === 'finora') {
    const f = (snap && snap.finora) || {};
    if (f.hidden || f.safeToSpend === null || f.ok === false) return base;
    if (f.paceState === 'over' || model.overCap) return 'finora_over.jpg';
    if (f.paceState === 'watch') return 'finora_tight.jpg';
  }
  return base;
}

function plateDirPath() {
  const fm = FileManager.local();
  const baseDir = (typeof fm.libraryDirectory === 'function') ? fm.libraryDirectory() : fm.documentsDirectory();
  const dir = fm.joinPath(baseDir, 'OrbitPlates_v4');
  if (!fm.fileExists(dir) && typeof fm.createDirectory === 'function') fm.createDirectory(dir, true);
  return dir;
}

function cachedPlateCount() {
  try {
    const fm = FileManager.local();
    const dir = plateDirPath();
    return PLATE_FILES.filter(function (f) { return fm.fileExists(fm.joinPath(dir, f)); }).length;
  } catch (_) { return 0; }
}

function readCachedPlate(name) {
  if (!PLATE_FILES.includes(name)) return null;
  try {
    const fm = FileManager.local();
    const path = fm.joinPath(plateDirPath(), name);
    if (!fm.fileExists(path)) return null;
    if (typeof Image !== 'undefined' && typeof Image.fromFile === 'function') {
      return Image.fromFile(path);
    }
    return null;
  } catch (_) { return null; }
}

function isValidJpegBytes(bytes) {
  if (!bytes || typeof bytes.length !== 'number') return false;
  return bytes.length > 1000 && bytes.length <= PLATE_MAX_BYTES && (bytes[0] & 0xff) === 0xff && (bytes[1] & 0xff) === 0xd8;
}

async function syncDioramaPlates(opts) {
  const force = Boolean(opts && opts.force);
  const timeoutSec = (opts && opts.timeoutSec) || APP_TIMEOUT_SEC;
  const customBase = getKey(KEYS.plateBaseUrl);
  const baseUrl = (customBase && /^https:\/\/[a-z0-9.-]+\/.*\/$/i.test(customBase)) ? customBase : PLATE_BASE_URL;
  const fm = FileManager.local();
  const dir = plateDirPath();
  let downloaded = 0;
  let skipped = 0;
  let failed = 0;
  const downloadOne = async function (name) {
    const dest = fm.joinPath(dir, name);
    if (!force && fm.fileExists(dest)) { skipped++; return; }
    try {
      const req = new Request(baseUrl + name);
      req.timeoutInterval = timeoutSec;
      const data = await req.load();
      const status = (req.response && req.response.statusCode) || 200;
      const bytes = (data && typeof data.getBytes === 'function') ? data.getBytes() : null;
      if (status < 200 || status >= 300 || !isValidJpegBytes(bytes)) { failed++; return; }
      if (typeof fm.write === 'function') { fm.write(dest, data); downloaded++; }
      else failed++;
    } catch (_) { failed++; }
  };
  for (let i = 0; i < PLATE_FILES.length; i += 4) {
    await Promise.all(PLATE_FILES.slice(i, i + 4).map(downloadOne));
  }
  if (failed === 0) pruneOldPlateDirs_(fm);
  return { ok: failed === 0, downloaded: downloaded, skipped: skipped, failed: failed, cached: cachedPlateCount() };
}

// Reclaim orphaned cache folders from earlier plate revisions once v4 is fully cached.
function pruneOldPlateDirs_(fm) {
  try {
    const baseDir = (typeof fm.libraryDirectory === 'function') ? fm.libraryDirectory() : fm.documentsDirectory();
    if (typeof fm.remove !== 'function') return;
    ['OrbitPlates', 'OrbitPlates_v2', 'OrbitPlates_v3'].forEach(function (oldName) {
      const oldPath = fm.joinPath(baseDir, oldName);
      if (fm.fileExists(oldPath)) { try { fm.remove(oldPath); } catch (_) {} }
    });
  } catch (_) {}
}

// Compact verbose task titles (e.g. "Complete PFIS v1.0.2 dashboard" -> "PFIS dashboard")
function smartHeadline(raw) {
  const s = String(raw || '').trim();
  if (!s) return s;
  let compact = s
    .replace(/\s*\bv\d+\.\d+(?:\.\d+)?\b/ig, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (/^(complete|finish|ship)\s+.*dashboard/i.test(compact)) {
    compact = compact.replace(/^(complete|finish|ship)\s+/i, 'Ship ');
  } else if (compact.length > 20) {
    compact = compact.replace(/^(work on|do)\s+/i, '').trim();
  }
  return compact ? (compact.charAt(0).toUpperCase() + compact.slice(1)) : s;
}

// Tactile Obsidian Dioramas (when plates cached) + Precision Vector Fallback:
//   1. YUTORI  → Living Solar Day-Arc (06:00–23:00 clock beacon + ritual pearls + active ring)
//   2. FINORA  → Mindful Reservoir Waterline (20% hatched bedrock cushion + balance vs dashed plan)
//   3. GROWING → First-Year Botanical Rings (age chapters + dose pearls + memory spores + care beacon)
function drawMicroLabel(dc, text, x, y, size, colorHex, alpha) {
  if (!text || typeof dc.drawText !== 'function' || typeof dc.setFont !== 'function' || typeof dc.setTextColor !== 'function') return;
  dc.setFont(Font.semiboldSystemFont ? Font.semiboldSystemFont(size) : Font.systemFont(size));
  dc.setTextColor(hex(colorHex || '#C4D0DF', alpha === undefined ? 0.72 : alpha));
  dc.drawText(String(text), new Point(x, y));
}

function renderCinemaCanvas(W, H, model, snap, isPrivate, hr, isDetail, skyMode) {
  const s = W / 370;
  const dc = makeCanvas(W, H);
  const pack = model.pack;
  const splitY = Math.round(H * 0.71);
  const phase = watershedTimePhase(hr);
  const isNight = phase === 'night';
  const moodBoost = model.sceneMood === 'celebrate' ? 1.3 : (model.sceneMood === 'alert' ? 1.2 : 1.0);

  // Load camera-locked Shared Watershed plate (0 network calls); fallback cleanly to vector!
  let plateName = selectPlateName(model.sheet, hr, model, snap, isPrivate);
  const baseName = model.sheet + '_' + phase + '.jpg';
  let plateImg = readCachedPlate(plateName);
  if (!plateImg && plateName !== baseName) {
    plateName = baseName;
    plateImg = readCachedPlate(baseName);
  }
  const hasPlate = Boolean(plateImg && typeof dc.drawImageInRect === 'function');
  if (hasPlate) {
    dc.drawImageInRect(plateImg, new Rect(0, 0, W, H));
    const family = (snap && snap.family) || {};
    const env = watershedState(new Date(), hr, skyMode || 'natural');
    paintWatershed(watershedPen(dc, s), env, {
      sheet: model.sheet, plate: plateName, detail: isDetail,
      goal: !isPrivate && model.goalMet, life: !isPrivate && model.life, seasonal: model.seasonal,
      memories: isPrivate || family.hidden ? 0 : Math.max(0, Number(family.memoryCount) || 0)
    }, 0);
    if (model.theme && model.theme !== 'cinema') {
      dc.setFillColor(hex(model.theme === 'aurora' ? '#087d82' : '#050611',model.theme === 'aurora' ? 0.22 : model.theme === 'minimal' ? 0.64 : 0.42));
      dc.fillRect(new Rect(0,0,W,H));
    }
    if (isDetail) {
      dc.setFillColor(hex('#050608', 0.60));
      dc.fillRect(new Rect(0, 0, W, splitY));
    }
  } else {
    const bgStops = model.sheet === 'yutori'
      ? (isNight ? ['#050608', '#070A12', '#090D18'] : ['#050608', '#0B090E', '#141016'])
      : model.sheet === 'finora'
        ? ['#050608', '#060B0D', '#081214']
        : (model.overdue ? ['#050608', '#0F080A', '#180C0E'] : ['#050608', '#090811', '#100C1A']);
    fillRichGradient(dc, W, splitY + 1, bgStops);
  }

  if (model.sheet === 'yutori') {
    const y = (snap && snap.yutori) || {};
    const goal = isPrivate ? 8 : Math.max(1, Math.min(10, Number(y.dailyGoal) || 8));
    const done = isPrivate ? 0 : Math.max(0, Math.min(goal, Number(y.completedToday) || 0));
    const cx = W * 0.805; const cy = splitY - 16 * s; const r = 56 * s;
    const dayT = Math.max(0.03, Math.min(0.97, (hr - 6) / 17));
    const ptOf = function (t) {
      const a = Math.PI + t * Math.PI;
      return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
    };
    const orbCol = isNight ? '#C9D4E8' : pack.yutori.accent;

    if (isDetail && model.rhythm7d.length) {
      // Clean 7-bar activity rhythm panel when viewing Detail
      drawRoundedFill(dc, W * 0.56, 10 * s, W * 0.40, splitY - 20 * s, 10 * s, hex('#0A0C12', 0.88));
      const maxR = Math.max(1, Math.max.apply(null, model.rhythm7d.map(function (v) { return Number(v) || 0; })));
      const bx0 = W * 0.595; const bw = 11 * s; const gap = 7 * s; const baseY = splitY - 18 * s;
      model.rhythm7d.slice(-7).forEach(function (val, i) {
        if (val === null || val === undefined) return;
        const bh = val === 0 ? 3 * s : Math.max(6 * s, Math.round((val / maxR) * 50 * s));
        drawRoundedFill(dc, bx0 + i * (bw + gap), baseY - bh - 8 * s, bw, bh, 2.5 * s, hex(pack.yutori.accent, i === 6 ? 0.96 : 0.42));
        const dLbl = ['S', 'M', 'T', 'W', 'T', 'F', 'S'][new Date(Date.now() - (6 - i) * 86400000).getDay()];
        drawMicroLabel(dc, i === 6 ? '•' : dLbl, bx0 + i * (bw + gap) + 2.5 * s, baseY - 6 * s, 6.2 * s, i === 6 ? pack.yutori.accent : '#9EB0C5', i === 6 ? 0.95 : 0.62);
      });
    } else if (!hasPlate) {
      const sunPt = ptOf(dayT);
      drawGlow(dc, sunPt.x, sunPt.y, 46 * s, model.goalMet ? PALETTE.mint : orbCol, 0.24 * moodBoost);

      // Horizon baseline (06:00 → 23:00)
      const hp = new Path();
      hp.move(new Point(cx - r - 18 * s, cy));
      hp.addLine(new Point(cx + r + 14 * s, cy));
      dc.addPath(hp); dc.setStrokeColor(hex('#FFFFFF', 0.14)); dc.setLineWidth(1.0 * s); dc.strokePath();

      // Dotted full 24h day arc
      for (let d = 0; d < 24; d += 2) {
        const p0 = ptOf(d / 24); const p1 = ptOf((d + 1) / 24);
        const ap = new Path(); ap.move(new Point(p0.x, p0.y)); ap.addLine(new Point(p1.x, p1.y));
        dc.addPath(ap); dc.setStrokeColor(hex('#FFFFFF', 0.14)); dc.setLineWidth(1.2 * s); dc.strokePath();
      }

      // Solid elapsed arc up to current clock hour
      const elSteps = 24;
      const elPath = new Path();
      const firstP = ptOf(0); elPath.move(new Point(firstP.x, firstP.y));
      for (let k = 1; k <= elSteps; k++) {
        const ep = ptOf((k / elSteps) * dayT);
        elPath.addLine(new Point(ep.x, ep.y));
      }
      dc.addPath(elPath); dc.setStrokeColor(hex(orbCol, 0.65)); dc.setLineWidth(2.0 * s); dc.strokePath();

      // Ritual pearls placed directly along your day arc (done = mint, active = gold ring, ahead = hollow)
      for (let i = 0; i < goal; i++) {
        const tSlot = 0.06 + (i / Math.max(1, goal - 1)) * 0.88;
        const p = ptOf(tSlot);
        const isDone = i < done;
        const isNow = !isPrivate && !isDone && i === done;
        if (isNow) {
          strokeRing(dc, p.x, p.y, 7.2 * s, hex(pack.yutori.accent, 0.42), 1.2 * s);
          drawCircle(dc, p.x, p.y, 3.4 * s, hex(pack.yutori.accent, 0.96));
        } else if (isDone) {
          drawCircle(dc, p.x, p.y, 3.0 * s, hex(PALETTE.mint, 0.92));
        } else {
          drawCircle(dc, p.x, p.y, 2.7 * s, hex('#06070A', 1));
          strokeRing(dc, p.x, p.y, 2.7 * s, hex('#FFFFFF', 0.28), 1.0 * s);
        }
      }

      // Live solar/lunar beacon sitting at exact clock hour
      drawGlow(dc, sunPt.x, sunPt.y, 12 * s, orbCol, 0.36);
      drawCircle(dc, sunPt.x, sunPt.y, 4.0 * s, hex('#FFFFFF', 0.98));

      drawMicroLabel(dc, '06', cx - r - 6 * s, cy + 4 * s, 6.4 * s, '#C4D0DF', 0.58);
      drawMicroLabel(dc, '23', cx + r - 4 * s, cy + 4 * s, 6.4 * s, '#C4D0DF', 0.58);
    }
  } else if (model.sheet === 'finora') {
    const f = (snap && snap.finora) || {};
    const hide = isPrivate || Boolean(f.hidden) || f.safeToSpend === null;
    const mf = mindfulFinance(f);
    const accent = hide ? pack.finora.accent : mf.overCap ? pack.warn : (f.paceState === 'watch' ? '#F5B85B' : pack.finora.accent);
    const x0 = W * (hasPlate ? 0.56 : 0.55); const x1 = W * 0.96; const topY = hasPlate ? H * 0.14 : 22 * s; const botY = hasPlate ? H * 0.53 : (splitY - 14 * s);
    const cushY = topY + (botY - topY) * 0.78;

    const showFinChart = !hasPlate || isDetail;
    if (!hasPlate) {
    // Grounded hatched bedrock representing protected 20% savings cushion
    dc.setFillColor(hex('#8EE9DC', 0.06));
    dc.fillRect(new Rect(x0, cushY, x1 - x0, botY - cushY));
    dc.setStrokeColor(hex('#8EE9DC', 0.18)); dc.setLineWidth(0.9 * s);
    for (let hx = x0 - 16 * s; hx < x1; hx += 7 * s) {
      const hp = new Path();
      hp.move(new Point(Math.max(x0, hx), botY));
      hp.addLine(new Point(Math.min(x1, hx + (botY - cushY)), Math.max(cushY, botY - Math.min(x1 - hx, botY - cushY))));
      dc.addPath(hp); dc.strokePath();
    }
    const cushLine = new Path(); cushLine.move(new Point(x0, cushY)); cushLine.addLine(new Point(x1, cushY));
    dc.addPath(cushLine); dc.setStrokeColor(hex('#8EE9DC', 0.44)); dc.setLineWidth(1.0 * s); dc.strokePath();
    }

    // Shared-scale labeled chart: always shown on vector fallback, and on Detail View over Watershed plate!
    if (showFinChart && !hide && Array.isArray(f.burnSeries) && Array.isArray(f.idealSeries)) {
      const len = Math.min(f.burnSeries.length, f.idealSeries.length);
      let scaleMax = Math.max(1, Number(f.budgetCap) || 1);
      for (let i = 0; i < len; i++) {
        if (typeof f.burnSeries[i] === 'number' && Number.isFinite(f.burnSeries[i])) scaleMax = Math.max(scaleMax, f.burnSeries[i]);
        if (typeof f.idealSeries[i] === 'number' && Number.isFinite(f.idealSeries[i])) scaleMax = Math.max(scaleMax, f.idealSeries[i]);
      }
      const px = function (i) { return x0 + (x1 - x0) * (i / Math.max(1, len - 1)); };
      const py = function (v) { return botY - (botY - topY) * Math.max(0, Math.min(1, v / scaleMax)); };

      const pts = [];
      for (let i = 0; i < len; i++) {
        if (typeof f.burnSeries[i] === 'number' && Number.isFinite(f.burnSeries[i])) pts.push({ i: i, x: px(i), y: py(f.burnSeries[i]), v: f.burnSeries[i] });
      }
      if (pts.length >= 2) {
        const area = new Path();
        area.move(new Point(pts[0].x, pts[0].y));
        for (let i = 1; i < pts.length; i++) area.addLine(new Point(pts[i].x, pts[i].y));
        area.addLine(new Point(pts[pts.length - 1].x, botY));
        area.addLine(new Point(pts[0].x, botY));
        area.closeSubpath();
        dc.addPath(area); dc.setFillColor(hex(accent, 0.14)); dc.fillPath();

        // Subtle tension wedge where actual balance dipped below planned pace
        for (let i = 0; i < pts.length - 1; i++) {
          const pA = pts[i]; const pB = pts[i + 1];
          const plA = f.idealSeries[pA.i]; const plB = f.idealSeries[pB.i];
          if (typeof plA !== 'number' || typeof plB !== 'number') continue;
          if ((pA.v + pB.v) < (plA + plB)) {
            const w = new Path();
            w.move(new Point(pA.x, py(plA))); w.addLine(new Point(pB.x, py(plB)));
            w.addLine(new Point(pB.x, pB.y)); w.addLine(new Point(pA.x, pA.y));
            w.closeSubpath();
            dc.addPath(w); dc.setFillColor(hex(accent, 0.22)); dc.fillPath();
          }
        }
      }

      // Dashed ideal linear plan hairline
      dc.setStrokeColor(hex('#FFFFFF', 0.34)); dc.setLineWidth(1.1 * s);
      for (let seg = 0; seg < 14; seg += 2) {
        const a = Math.floor((seg / 14) * (len - 1));
        const bIdx = Math.min(len - 1, Math.floor(((seg + 1) / 14) * (len - 1)));
        const va = f.idealSeries[a]; const vb = f.idealSeries[bIdx];
        if (typeof va !== 'number' || !Number.isFinite(va) || typeof vb !== 'number' || !Number.isFinite(vb)) continue;
        const dp = new Path(); dp.move(new Point(px(a), py(va))); dp.addLine(new Point(px(bIdx), py(vb)));
        dc.addPath(dp); dc.strokePath();
      }

      // Crisp actual waterline + glowing meniscus point
      if (pts.length >= 2) {
        const al = new Path(); al.move(new Point(pts[0].x, pts[0].y));
        for (let i = 1; i < pts.length; i++) al.addLine(new Point(pts[i].x, pts[i].y));
        dc.addPath(al); dc.setStrokeColor(hex(accent, 0.96)); dc.setLineWidth(2.0 * s); dc.strokePath();
        const last = pts[pts.length - 1];
        drawGlow(dc, last.x, last.y, 12 * s, accent, 0.38);
        drawCircle(dc, last.x, last.y, 3.2 * s, hex('#FFFFFF', 0.98));
        drawMicroLabel(dc, 'Now', Math.min(W * 0.90, last.x + 5 * s), Math.max(topY, last.y - 10 * s), 6.2 * s, accent, 0.86);
      }
      drawMicroLabel(dc, 'Cap', x0 + 2 * s, topY - 9 * s, 6.2 * s, '#C4D0DF', 0.62);
      drawMicroLabel(dc, '20% kept', x1 - 32 * s, botY + 2 * s, 5.9 * s, '#8EE9DC', 0.72);
      // Clean miniature vector legend swatches (zero raw Unicode bullets!)
      drawCircle(dc, x0 + 3 * s, botY + 5 * s, 2.0 * s, hex(accent, 0.96));
      drawMicroLabel(dc, 'Actual', x0 + 8 * s, botY + 2 * s, 5.9 * s, '#E2E8F0', 0.74);
      const lp = new Path(); lp.move(new Point(x0 + 36 * s, botY + 5 * s)); lp.addLine(new Point(x0 + 44 * s, botY + 5 * s));
      dc.addPath(lp); dc.setStrokeColor(hex('#FFFFFF', 0.55)); dc.setLineWidth(1.0 * s); dc.strokePath();
      drawMicroLabel(dc, 'Plan', x0 + 47 * s, botY + 2 * s, 5.9 * s, '#C4D0DF', 0.68);
    }

    if (!hasPlate) {
      const ax = new Path(); ax.move(new Point(x0, topY)); ax.addLine(new Point(x0, botY)); ax.addLine(new Point(x1, botY));
      dc.addPath(ax); dc.setStrokeColor(hex('#FFFFFF', 0.14)); dc.setLineWidth(1.0 * s); dc.strokePath();
    }
  } else {
    // First-Year Botanical Growth Rings (real age chapter + dose pearls + memory spores + visit beacon!)
    const g = (snap && snap.family) || {};
    const hide = isPrivate || Boolean(g.hidden);
    const ac = model.overdue ? pack.warn : pack.growing.accent;
    const cx = W * 0.795; const cy = splitY * 0.50;
    const ageWks = hide ? 0 : parseAgeWeeks(g.ageShort);
    const chapters = [0, 6, 10, 14, 26]; // Birth, 6w, 10w, 14w, 6m
    const radii = [14, 24, 34, 44, 54];

    if (!hasPlate) {
    drawGlow(dc, cx, cy, 62 * s, ac, (model.overdue ? 0.24 : 0.16) * moodBoost);
    drawCircle(dc, cx, cy, 3.3 * s, hex('#FFFFFF', 0.90));

    radii.forEach(function (rr, i) {
      const rScaled = rr * s;
      const reached = !hide && ageWks >= chapters[i];
      if (reached) {
        strokeRing(dc, cx, cy, rScaled, hex(ac, Math.max(0.24, 0.58 - i * 0.10)), 1.4 * s);
      } else {
        for (let deg = 0; deg < 360; deg += 18) {
          const a0 = (deg * Math.PI) / 180;
          const a1 = ((deg + 9) * Math.PI) / 180;
          const p = new Path();
          p.move(new Point(cx + Math.cos(a0) * rScaled, cy + Math.sin(a0) * rScaled));
          p.addLine(new Point(cx + Math.cos(a1) * rScaled, cy + Math.sin(a1) * rScaled));
          dc.addPath(p); dc.setStrokeColor(hex('#FFFFFF', 0.13)); dc.setLineWidth(1.0 * s); dc.strokePath();
        }
      }
    });

    // Completed dose pearls nestled inside inner reached rings
    const pearlCount = hide ? 0 : Math.min(12, Math.max(0, Number(model.doneVaccines) || 0));
    for (let k = 0; k < pearlCount; k++) {
      const rr = (k < 4 ? 14 : 24) * s;
      const ang = -Math.PI * 0.85 + k * 0.62;
      drawCircle(dc, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, 2.2 * s, hex(ac, 0.90));
    }

    // Subtle warm gold memory spores (masked under :private)
    const memCount = hide ? 0 : Math.min(8, Math.max(0, Number(g.memoryCount) || 0));
    for (let m = 0; m < memCount; m++) {
      const ang = pseudoRand(m * 19 + 3) * Math.PI * 2;
      const rr = (15 + pseudoRand(m * 11 + 7) * 16) * s;
      drawCircle(dc, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, 1.5 * s, hex('#FFE1A3', 0.84));
    }

    // Upcoming / overdue visit beacon perched on the next unreached ring
    let nextRingIdx = chapters.findIndex(function (cw) { return cw > ageWks; });
    if (nextRingIdx === -1) nextRingIdx = radii.length - 1;
    const br = radii[nextRingIdx] * s;
    const bx = cx + Math.cos(-0.68) * br; const by = cy + Math.sin(-0.68) * br;
    drawGlow(dc, bx, by, 10 * s, ac, 0.36);
    drawCircle(dc, bx, by, 3.3 * s, hex(model.overdue ? pack.warn : '#FFFFFF', 0.96));

    }
  }

  // Calm dark left gradient behind editorial typography (keeps contrast >= 4.5:1)
  if (!hasPlate) for (let i = 0; i < 16; i++) {
    const a = 0.72 * (1 - i / 16) * (1 - i / 16);
    dc.setFillColor(hex('#050609', a));
    dc.fillRect(new Rect((W * 0.56 * i) / 16, 0, (W * 0.56) / 16 + 1, splitY));
  }

  if (hasPlate) {
    // Seamless obsidian dock blend — zero harsh horizontal seam!
    const sep = new Path(); sep.move(new Point(16 * s, splitY)); sep.addLine(new Point(W - 16 * s, splitY));
    dc.addPath(sep); dc.setStrokeColor(hex('#FFFFFF', 0.055)); dc.setLineWidth(0.8 * s); dc.strokePath();
  } else {
    dc.setFillColor(hex(pack.footerBg, 0.98));
    dc.fillRect(new Rect(0, splitY, W, H - splitY));
    const sep = new Path(); sep.move(new Point(12 * s, splitY)); sep.addLine(new Point(W - 12 * s, splitY));
    dc.addPath(sep); dc.setStrokeColor(hex(pack.footerLine, 0.12)); dc.setLineWidth(1.0 * s); dc.strokePath();
    drawGlassSheen(dc, W);
  }
  strokeBorder(dc, W, H, 1.1, 0.10);
  return dc.getImage();
}

// ============================================================================
// 0. ORBIT · DECK — Dinner-Deck Dual-Axis Interactive Medium Widget
// ============================================================================

function buildDeckMedium(w, snap, state, isPrivate, effectiveHour, opts) {
  const deckState = applyDeckAction(opts && opts.actionId, opts && opts.initialCard);
  const idx = deckState.index;
  const isDetail = Boolean(deckState.detail);
  const atmo = timeAtmosphere(effectiveHour);

  const f = snap.finora || {};
  const g = snap.family || {};
  const y = snap.yutori || {};
  const b = snap.brief || {};

  // Data-state accent always wins over time-of-day micro-tint
  let accent = PALETTE.mint;
  let cardLabel = 'ORBIT · NOW';
  let detailLabel = 'Actions';
  if (idx === 0) {
    const acts = Array.isArray(b.actions) ? b.actions : [];
    const hasHigh = acts.some(function (a) { return a.urgency === 'high'; });
    accent = hasHigh ? PALETTE.amber : PALETTE.mint;
    cardLabel = '✦ ORBIT · NOW';
    detailLabel = 'Queue';
  } else if (idx === 1) {
    const ft = finoraTheme(f.paceState || 'calm');
    accent = ft.accent;
    cardLabel = '✦ FINORA';
    detailLabel = 'Breakdown';
  } else if (idx === 2) {
    const yt = yutoriTheme(effectiveHour, y.todayState);
    accent = yt.accent;
    cardLabel = '✦ YUTORI';
    detailLabel = 'Health';
  } else {
    const gt = familyTheme(g.careSeason, g.prepStatus);
    accent = gt.accent;
    cardLabel = '✦ GROWING';
    detailLabel = 'Care';
  }
  if (isPrivate) accent = '#9AA8BC';

  w.setPadding(13, 15, 11, 15);
  w.backgroundImage = renderDeckCanvas(680, 316, atmo, accent, idx, isDetail, snap, isPrivate, effectiveHour);

  // Header row (fixed calm visual anchor across all 8 views)
  const top = w.addStack();
  top.centerAlignContent();
  addLabel(top, cardLabel, accent, 9.6, true);
  top.addSpacer(6);
  addLabel(top, (idx === 0 || idx === 2) ? atmo.focusTag : atmo.period.toUpperCase(), '#6E7B8C', 7.4, true);
  top.addSpacer();
  if (b.source === 'gemini' && !isPrivate) {
    addPill(top, 'STORY', PALETTE.lavender);
    top.addSpacer(5);
  }
  const qCount = readOutbox().length;
  if (qCount > 0) {
    addPill(top, 'Q:' + qCount, PALETTE.amber);
    top.addSpacer(5);
  }
  addActionButton(top, '', 'refresh', { symbol: 'arrow.clockwise', size: 10, padding: 5, color: '#C4D0DF', background: '#FFFFFF', opacity: 0.10 });
  top.addSpacer(5);
  addFreshnessDot(top, state.freshness, accent);

  w.addSpacer(7);

  // Card body — deterministic tabular sans for numbers, Palatino serif for stories
  if (idx === 0) renderDeckNowCard(w, snap, b, accent, isPrivate, isDetail, effectiveHour);
  else if (idx === 1) renderDeckFinoraCard(w, f, b, accent, isPrivate, isDetail);
  else if (idx === 2) renderDeckYutoriCard(w, y, b, accent, isPrivate, isDetail, effectiveHour);
  else renderDeckGrowingCard(w, g, b, accent, isPrivate, isDetail);

  w.addSpacer();

  // Dinner-Deck footer rhythm with compact circular Back (‹) button on front view
  const footer = w.addStack();
  footer.centerAlignContent();
  if (isDetail) {
    addActionButton(footer, 'Back', 'back', {
      symbol: 'chevron.left', size: 10, fontSize: 10, padding: 5,
      color: '#050608', background: accent, opacity: 0.96, radius: 12
    });
    footer.addSpacer();
    addLabel(footer, (idx + 1) + ' / ' + DECK_CARD_COUNT + ' · Detail', PALETTE.textMuted, 9.2, false);
  } else {
    addActionButton(footer, '', 'prev', {
      symbol: 'chevron.left', size: 9.5, padding: 4.5, label: 'Previous card',
      color: PALETTE.textPrimary, background: '#FFFFFF', opacity: 0.14
    });
    footer.addSpacer(6);
    addLabel(footer, (idx + 1) + ' / ' + DECK_CARD_COUNT, PALETTE.textMuted, 9.8, true);
    footer.addSpacer();
    addActionButton(footer, detailLabel, 'details', {
      fontSize: 10, padding: 5, color: PALETTE.textPrimary, background: '#FFFFFF', opacity: 0.14, radius: 12
    });
    if (idx === 2 && !isPrivate) {
      footer.addSpacer(5);
      addActionButton(footer, '+0.5L', 'water_plus', {
        fontSize: 9.5, padding: 4.5, label: 'Log 0.5L water',
        color: '#050608', background: PALETTE.cyan, opacity: 0.92, radius: 12
      });
    }
    footer.addSpacer(6);
    addActionButton(footer, 'Next', 'next', {
      symbol: 'chevron.right', symbolPosition: 'trailing', size: 10, fontSize: 10, padding: 5,
      color: '#050608', background: accent, opacity: 0.96, radius: 12
    });
  }

  return w;
}

function renderDeckNowCard(w, snap, b, accent, isPrivate, isDetail, hr) {
  const acts = Array.isArray(b.actions) ? b.actions : [];
  if (!isDetail) {
    const f = snap.finora || {};
    const y = snap.yutori || {};
    const g = snap.family || {};
    const greet = w.addText(greetingForHour(hr));
    greet.font = Font.boldSystemFont(19);
    greet.textColor = hex(PALETTE.textPrimary, 1);
    greet.lineLimit = 1;
    w.addSpacer(3);
    const story = isPrivate
      ? (acts.length ? (acts.length + ' items waiting across your orbit.') : 'Calm orbit tonight.')
      : (b.headline || (acts.length ? acts[0].text : 'All clear — calm orbit today.'));
    const st = w.addText(story);
    st.font = serifFont(12.2, true);
    st.textColor = hex(PALETTE.textSecondary, 0.96);
    st.lineLimit = 2;
    st.minimumScaleFactor = 0.85;
    w.addSpacer(6);
    const fBit = isPrivate || f.hidden ? (f.moodLabel || 'FINORA') : (f.moodLabel || 'On pace');
    const yBit = (y.completedToday || 0) + '/' + Math.max(1, y.dailyGoal || 5);
    const gBit = isPrivate || g.hidden ? (g.statusTone === 'overdue' ? 'Overdue' : 'Care') : (formatDaysUntil(g.daysUntil, g.overdueCount) || 'Up to date');
    const pulse = w.addText('◐ ' + fBit + '   ·   ☼ ' + yBit + '   ·   ♡ ' + gBit);
    pulse.font = Font.semiboldSystemFont(9.2);
    pulse.textColor = hex(PALETTE.textMuted, 0.95);
    pulse.lineLimit = 1;
    return;
  }
  const shown = acts.slice(0, 3);
  if (!shown.length) {
    const clear = w.addText('All clear — no open items right now.');
    clear.font = serifFont(12.5, true);
    clear.textColor = hex(PALETTE.mint, 0.95);
    return;
  }
  shown.forEach(function (act, i) {
    const row = w.addStack();
    row.centerAlignContent();
    addLabel(row, act.world || 'ORBIT', accent, 8, true);
    row.addSpacer(6);
    const txt = row.addText(isPrivate ? maskedAction(act) : String(act.text || ''));
    txt.font = Font.mediumSystemFont(10.5);
    txt.textColor = hex(PALETTE.textPrimary, 0.94);
    txt.lineLimit = 1;
    txt.minimumScaleFactor = 0.82;
    if (i < shown.length - 1) w.addSpacer(4);
  });
}

function renderDeckFinoraCard(w, f, b, accent, isPrivate, isDetail) {
  const hide = isPrivate || f.hidden || f.safeToSpend === null;
  const remPct = typeof f.remainingPct === 'number' ? f.remainingPct : Math.max(0, 100 - (f.usedPct || 0));
  const mf = mindfulFinance(f);
  if (!isDetail) {
    const col = w.addStack();
    col.layoutVertically();
    col.size = new Size(196, 0);
    const heroRow = col.addStack();
    heroRow.bottomAlignContent();
    const hero = heroRow.addText(hide ? (f.moodLabel || 'On pace') : mf.heroText);
    hero.font = Font.boldSystemFont(hide || mf.overCap ? 22 : 26);
    hero.textColor = hex(PALETTE.textPrimary, 1);
    hero.lineLimit = 1;
    hero.minimumScaleFactor = 0.72;
    if (!hide) {
      heroRow.addSpacer(5);
      const unit = heroRow.addText(mf.unitText);
      unit.font = Font.semiboldSystemFont(10);
      unit.textColor = hex(accent, 0.96);
    }
    col.addSpacer(3);
    const sub = col.addText(hide ? (remPct + '% left · ' + (f.daysLeft || 0) + 'd left') : (mf.cushionText + ' · ' + (f.daysLeft || 0) + 'd'));
    sub.font = Font.mediumSystemFont(9.5);
    sub.textColor = hex(PALETTE.textSecondary, 0.94);
    sub.lineLimit = 1;
    if (!hide) {
      col.addSpacer(2);
      const topCat = (f.topCategory && f.topCategory.name) ? (' · ' + f.topCategory.name + (f.topCategory.sharePct ? (' ' + f.topCategory.sharePct + '%') : '')) : '';
      const burn = col.addText('Burn ' + formatInrCompact(f.avgDailySpend || 0) + '/d' + topCat);
      burn.font = Font.mediumSystemFont(9.1);
      burn.textColor = hex(accent, 0.92);
      burn.lineLimit = 1;
      burn.minimumScaleFactor = 0.8;
    }
    return;
  }
  const topCat = (!hide && f.topCategory && f.topCategory.name) ? (f.topCategory.name + (f.topCategory.sharePct ? (' ' + f.topCategory.sharePct + '%') : '')) : 'Balanced';
  const capNote = mf.overCap ? 'Over monthly cap' : ('Hard cap ' + formatInr(mf.hardCapDaily) + '/d · Top: ' + topCat);
  const line1 = w.addText(hide ? ('Mood: ' + (f.moodLabel || 'On pace') + ' · ' + (f.pendingReviewCount || 0) + ' review') : capNote);
  line1.font = Font.semiboldSystemFont(10.2);
  line1.textColor = hex(PALETTE.textPrimary, 0.95);
  line1.lineLimit = 1;
  w.addSpacer(4);
  const moneyStory = hide
    ? ((f.pendingReviewCount || 0) > 0 ? (f.pendingReviewCount + ' unreviewed item(s) waiting.') : 'Spending pace stays masked in privacy mode.')
    : (b.moneyStory || (f.paceState === 'over' ? 'Pause non-essentials to protect savings rhythm.' : 'Keep the 20% cushion untouched when possible.'));
  const ms = w.addText(moneyStory);
  ms.font = serifFont(11.6, true);
  ms.textColor = hex(PALETTE.textSecondary, 0.96);
  ms.lineLimit = 2;
  ms.minimumScaleFactor = 0.85;
}

function renderDeckYutoriCard(w, y, b, accent, isPrivate, isDetail, hr) {
  const goal = Math.max(1, y.dailyGoal || 5);
  const done = Math.max(0, y.completedToday || 0);
  if (!isDetail) {
    const col = w.addStack();
    col.layoutVertically();
    col.size = new Size(218, 0);
    const dueTasks = prioritizeByTime(y.dueTaskTitles, hr);
    const rem = prioritizeByTime(y.remainingActivities, hr);
    const items = [];
    if (dueTasks.length) items.push(truncateDeckText(dueTasks[0], 22));
    for (let i = 0; i < rem.length && items.length < 2; i++) items.push(truncateDeckText(rem[i], 16));
    const title = col.addText(isPrivate ? (done + ' / ' + goal + ' today') : (items.length ? ('Now: ' + items[0]) : 'All clear tonight'));
    title.font = Font.boldSystemFont(16.5);
    title.textColor = hex(PALETTE.textPrimary, 1);
    title.lineLimit = 1;
    title.minimumScaleFactor = 0.78;
    if (!isPrivate && items.length > 1) {
      col.addSpacer(2);
      const next = col.addText('Next: ' + items[1]);
      next.font = Font.mediumSystemFont(9.8);
      next.textColor = hex(PALETTE.textSecondary, 0.94);
      next.lineLimit = 1;
    }
    col.addSpacer(3);
    const sub = col.addText(done + '/' + goal + ' done · ' + (y.streakDays || 0) + 'd streak · ' + timeLeftTodayLabel(new Date()));
    sub.font = Font.mediumSystemFont(9.4);
    sub.textColor = hex(PALETTE.textMuted, 0.95);
    sub.lineLimit = 1;
    return;
  }
  const bits = [];
  const wBonus = getOptimisticWaterBonus();
  const totalWater = (typeof y.waterToday === 'number' ? y.waterToday : 0) + wBonus;
  if (!isPrivate && typeof y.sleepToday === 'number') bits.push('Sleep ' + y.sleepToday + 'h');
  if (!isPrivate && (typeof y.waterToday === 'number' || wBonus > 0)) bits.push('Water ' + (Math.round(totalWater * 10) / 10) + 'L');
  if (!isPrivate && typeof y.stepsToday === 'number') bits.push(Math.round(y.stepsToday / 100) / 10 + 'k steps');
  const hLine = w.addText(bits.length ? bits.join(' · ') : (done + '/' + goal + ' habits · ' + (y.streakDays || 0) + 'd streak'));
  hLine.font = Font.semiboldSystemFont(10.5);
  hLine.textColor = hex(PALETTE.textPrimary, 0.95);
  hLine.lineLimit = 1;
  w.addSpacer(4);
  const rStory = isPrivate
    ? 'Keep tonight calm and steady.'
    : (b.rhythmStory || y.intention || 'Pick one small habit to close tonight.');
  const rs = w.addText(rStory);
  rs.font = serifFont(11.6, true);
  rs.textColor = hex(PALETTE.textSecondary, 0.96);
  rs.lineLimit = 2;
  rs.minimumScaleFactor = 0.85;
}

function renderDeckGrowingCard(w, g, b, accent, isPrivate, isDetail) {
  const hide = isPrivate || g.hidden;
  const totalV = Math.max(1, g.totalVaccines || 14);
  const doneV = Math.max(0, g.doneVaccines || 0);
  if (!isDetail) {
    const col = w.addStack();
    col.layoutVertically();
    col.size = new Size(218, 0);
    const title = col.addText(hide ? 'Care schedule' : (g.nextTitle || 'All caught up'));
    title.font = Font.boldSystemFont(17);
    title.textColor = hex(PALETTE.textPrimary, 1);
    title.lineLimit = 1;
    title.minimumScaleFactor = 0.78;
    col.addSpacer(3);
    const when = formatDaysUntil(g.daysUntil, g.overdueCount) || 'Up to date';
    const sub = col.addText(hide ? when : ((g.childName || 'Little one') + ' · ' + (g.ageShort || '') + ' · ' + (g.nextDayShort || g.nextDateShort || '') + ' · ' + when));
    sub.font = Font.mediumSystemFont(9.8);
    sub.textColor = hex(PALETTE.textSecondary, 0.92);
    sub.lineLimit = 1;
    if (!hide && g.latestMemoryTitle) {
      col.addSpacer(2);
      const mem = col.addText('Last: “' + String(g.latestMemoryTitle).slice(0, 26) + '”');
      mem.font = serifFont(10.2, true);
      mem.textColor = hex(PALETTE.textMuted, 0.96);
      mem.lineLimit = 1;
    }
    return;
  }
  const prep = w.addText(hide ? ('Dose ' + doneV + ' of ' + totalV) : ((g.prepAction || 'Schedule confirmed') + ' · Dose ' + doneV + '/' + totalV));
  prep.font = Font.semiboldSystemFont(10.5);
  prep.textColor = hex(PALETTE.textPrimary, 0.95);
  prep.lineLimit = 1;
  w.addSpacer(4);
  const gStory = hide
    ? 'Personal details masked in privacy mode.'
    : (b.gentlePrompt || (g.latestMemoryTitle ? ('Latest: “' + g.latestMemoryTitle + '”') : 'Notice one quiet moment together today.'));
  const gs = w.addText(gStory);
  gs.font = serifFont(11.6, true);
  gs.textColor = hex(PALETTE.textSecondary, 0.96);
  gs.lineLimit = 2;
  gs.minimumScaleFactor = 0.85;
}

function drawDeckProgressArc(dc, cx, cy, r, ratio, accent) {
  const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
  strokeRing(dc, cx, cy, r, hex('#FFFFFF', 0.14), 6.5);
  if (clamped <= 0) return;
  const endDeg = Math.round(360 * clamped);
  for (let deg = 0; deg <= endDeg; deg += 4) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const px = cx + Math.cos(rad) * r;
    const py = cy + Math.sin(rad) * r;
    drawCircle(dc, px, py, 3.25, hex(accent, 0.96));
  }
}

function drawDeckFlushBar(dc, W, y, ratio, accent, segments) {
  const x0 = 30;
  const totalW = W - 60;
  const h = 7;
  if (segments && segments > 1) {
    const count = Math.max(1, Math.min(8, segments));
    const filled = ratio <= 0 ? 0 : (ratio >= 1 ? count : Math.min(count, Math.max(1, Math.round(ratio * count))));
    const gap = 8;
    const segW = (totalW - gap * (count - 1)) / count;
    for (let i = 0; i < count; i++) {
      const sx = x0 + i * (segW + gap);
      if (i < filled) {
        drawRoundedFill(dc, sx, y, segW, h, h / 2, hex(accent, 0.96));
      } else {
        const p = new Path();
        p.addRoundedRect(new Rect(sx, y, segW, h), h / 2, h / 2);
        dc.addPath(p);
        dc.setStrokeColor(hex('#FFFFFF', 0.24));
        dc.setLineWidth(1.2);
        dc.strokePath();
      }
    }
    return;
  }
  drawRoundedFill(dc, x0, y, totalW, h, h / 2, hex('#FFFFFF', 0.14));
  const fillW = Math.round(totalW * Math.max(0, Math.min(1, ratio)));
  if (fillW > 0) {
    drawRoundedFill(dc, x0, y, Math.max(h, fillW), h, h / 2, hex(accent, 0.96));
  }
}

function renderDeckCanvas(W, H, atmo, accent, idx, isDetail, snap, isPrivate, effectiveHour) {
  const dc = makeCanvas(W, H);
  fillRichGradient(dc, W, H, atmo.stops);
  drawGlow(dc, W * 0.86, H * 0.22, W * 0.34, accent, atmo.haloAlpha);
  drawGlow(dc, W * 0.14, H * 0.82, W * 0.26, atmo.halo, atmo.haloAlpha * 0.55);

  const pCount = isDetail ? 5 : 9;
  for (let i = 0; i < pCount; i++) {
    const px = W * (0.54 + pseudoRand(i * 29 + idx * 7 + 3) * 0.43);
    const py = H * (0.14 + pseudoRand(i * 17 + idx * 5 + 11) * 0.58);
    const pr = 1.2 + pseudoRand(i * 11 + 2) * 1.4;
    drawCircle(dc, px, py, pr, hex(accent, 0.22));
  }

  if (!isDetail && snap) {
    if (idx === 0) {
      // Quiet concentric orbit motif
      const ocx = W * 0.86; const ocy = H * 0.43;
      strokeRing(dc, ocx, ocy, 54, hex('#FFFFFF', 0.06), 1.2);
      strokeRing(dc, ocx, ocy, 34, hex(accent, 0.16), 1.3);
      drawCircle(dc, ocx + 34, ocy, 4.5, hex(accent, 0.85));
      drawCircle(dc, ocx, ocy, 6, hex('#FFFFFF', 0.28));
    } else if (idx === 1) {
      const f = snap.finora || {};
      const hide = isPrivate || f.hidden || f.safeToSpend === null;
      const remPct = typeof f.remainingPct === 'number' ? f.remainingPct : Math.max(0, 100 - (f.usedPct || 0));
      const burn = Array.isArray(f.burnSeries) ? f.burnSeries : [];
      if (!hide && burn.length > 1) {
        const x0 = W * 0.57; const x1 = W * 0.955;
        const y0 = H * 0.24; const y1 = H * 0.62;
        const maxVal = Math.max(f.budgetCap || 1, 1);
        const pxOf = function (i) { return x0 + (x1 - x0) * (i / (burn.length - 1)); };
        const pyOf = function (v) { return y1 - (y1 - y0) * (Math.max(0, Math.min(maxVal, v)) / maxVal); };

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
          dc.setFillColor(hex(ahead ? PALETTE.mint : accent, ahead ? 0.16 : 0.24));
          dc.fillPath();
        }
        dc.setStrokeColor(hex('#FFFFFF', 0.36)); dc.setLineWidth(1.5);
        for (let s = 0; s < 14; s += 2) {
          const tA = s / 14; const tB = Math.min(1, (s + 1) / 14);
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
          const line = new Path(); line.move(pts[0]);
          for (let i = 1; i < pts.length; i++) line.addLine(pts[i]);
          dc.addPath(line); dc.setStrokeColor(hex(accent, 0.36)); dc.setLineWidth(6); dc.strokePath();
          dc.addPath(line); dc.setStrokeColor(hex(accent, 0.98)); dc.setLineWidth(2.6); dc.strokePath();
          const last = pts[pts.length - 1];
          drawGlow(dc, last.x, last.y, 18, accent, 0.42);
          drawCircle(dc, last.x, last.y, 4.5, hex('#FFFFFF', 0.98));
        }
      }
      drawDeckFlushBar(dc, W, H * 0.72, remPct / 100, accent, 0);
    } else if (idx === 2) {
      const y = snap.yutori || {};
      const goal = Math.max(1, y.dailyGoal || 5);
      const done = Math.max(0, y.completedToday || 0);
      const mx = W * 0.875; const my = H * 0.42; const mr = 22;
      drawGlow(dc, mx, my, mr * 2.8, '#F3E7C6', 0.16);
      drawCircle(dc, mx, my, mr, hex('#F3E7C6', 0.80));
      if (effectiveHour >= 17 || effectiveHour < 6) {
        const phase = getMoonPhase(new Date());
        if (Math.abs(phase - 0.5) > 0.08) {
          drawCircle(dc, mx + Math.sin(phase * Math.PI * 2) * mr * 1.25, my, mr * 0.94, hex(atmo.stops[0], 0.96));
        }
      }
      drawDeckFlushBar(dc, W, H * 0.72, done / goal, accent, goal);
    } else {
      const g = snap.family || {};
      const totalV = Math.max(1, g.totalVaccines || 14);
      const doneV = Math.max(0, g.doneVaccines || 0);
      drawDeckProgressArc(dc, W * 0.875, H * 0.43, 30, doneV / totalV, accent);
      drawDeckFlushBar(dc, W, H * 0.72, doneV / totalV, accent, 0);
    }
  }

  drawGlassSheen(dc, W);
  strokeBorder(dc, W, H, 1.5, 0.11);
  return dc.getImage();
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

  const mf = mindfulFinance(f);
  const heroRow = left.addStack();
  heroRow.bottomAlignContent();
  const hero = heroRow.addText(hide ? (f.moodLabel || 'On pace') : mf.heroText);
  hero.font = Font.boldSystemFont(hide || mf.overCap ? 22 : 27);
  hero.textColor = hex(PALETTE.textPrimary, 1);
  hero.minimumScaleFactor = 0.72;
  hero.lineLimit = 1;
  if (!hide) {
    heroRow.addSpacer(5);
    const unit = heroRow.addText(mf.unitText);
    unit.font = Font.semiboldSystemFont(10.2);
    unit.textColor = hex(theme.accent, 0.96);
  }

  left.addSpacer(3);
  const sub = left.addText(
    hide
      ? (remPct + '% left · ' + (f.daysLeft || 0) + 'd left')
      : (isMonthEnd && typeof f.projectedDelta === 'number'
        ? (mf.cushionText + ' · ' + (f.daysLeft || 0) + 'd')
        : (mf.cushionText + ' · ' + (f.daysLeft || 0) + 'd'))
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

  const mfSmall = mindfulFinance(f);
  w.addSpacer(10);
  addLabel(w, hide ? 'Remaining' : (mfSmall.overCap ? 'Guardrail' : 'Mindful / day'), PALETTE.textSecondary, 9.8, false);
  const hero = w.addText(hide ? (remPct + '% left') : (mfSmall.overCap ? 'Pause' : formatInrCompact(mfSmall.targetDaily)));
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
  const prepLine = hide ? 'Care schedule' : (g.prepStatus === 'calm' && g.latestMemoryTitle)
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
  addLabel(w, hide ? 'Family care' : (g.prepAction || 'On track'), PALETTE.textPrimary, 10.5, false);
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
    if (!items.length && y.dueTodayTasks > 0) items.push('• Review tasks');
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

    const safeTxt = isPrivate ? maskedAction(act) : act.text;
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
// 5. Lock Screen accessories and private summaries
// ============================================================================

function maskedAction(action) {
  if (action.world === 'FINORA') return 'Review finances';
  if (action.world === 'GROWING') return 'Review care';
  return 'Review today';
}

// BEGIN ORBIT LOCK MODEL
// This is an allowlist, not a sanitizer. Free-form titles and brief/AI text
// never become lock-screen copy, even for an old :amounts configuration.
function lockModel(snap, world, hr, privacy, freshness, pendingWater) {
  const item = (title, hint, target, compact) => ({
    title, hint: hint || '', target: target || '', compact: compact || 'Orbit'
  });
  if (privacy) return item('Private', '', '', 'Private');
  if (!snap || freshness === 'offline') return item('Offline', 'Open Orbit to reconnect', '', 'Offline');
  if (freshness === 'stale') return item('Refresh needed', 'Open Orbit to update', '', 'Refresh');

  const visible = data => data && data.ok && !data.hidden ? data : null;
  const y = visible(snap.yutori);
  const g = visible(snap.family);
  const f = visible(snap.finora);
  const unavailable = item('No update', 'Open Orbit to check', '', '—');
  const active = Number.isFinite(y && y.completedToday) && y.completedToday >= 0 &&
    Number.isFinite(y.dailyGoal) && y.dailyGoal > 0;
  if (world === 'water') {
    if (!y || (y.waterToday != null && (!Number.isFinite(y.waterToday) || y.waterToday < 0)))
      return item('No data', 'Check YUTORI sync', '', 'No data');
    if (pendingWater > 0) return item('Sync pending', 'Water awaiting sync', 'yutori', 'Queued');
    if (y.waterToday == null) return item('No log', 'No water recorded today', 'yutori', 'No log');
    const litres = Math.round(y.waterToday * 100) / 100;
    return item(litres + ' L', 'Logged today', 'yutori', litres + ' L');
  }
  if (world === 'oxygen') {
    if (!active) return unavailable;
    const progress = y.completedToday + '/' + y.dailyGoal;
    return item(progress, 'Daily Oxygen', 'yutori', progress);
  }

  const all = ['next', 'cinema', 'brief', 'deck'].includes(world);
  const care = all || world === 'family';
  const tasks = all || world === 'yutori';
  const money = all || world === 'finora';
  const quietHours = hr >= 23 || hr < 6;
  const rest = item('Rest well', '', '', 'Rest');
  const clear = item('All clear', '', '', 'Clear');
  if (quietHours) return rest;
  if (care && g) {
    if (g.overdueCount > 0 || g.daysUntil < 0)
      return item('Care overdue', 'Check the schedule', 'family', 'Care');
    if (g.daysUntil === 0)
      return item('Care due today', 'Check the visit plan', 'family', 'Care');
  }
  if (money && f && f.paymentDueToday === true)
    return item('Payment due today', 'Check payment status', 'finora', 'Due');
  if (tasks && y && (y.dueTodayTasks > 0 || (Array.isArray(y.dueTaskTitles) && y.dueTaskTitles.length)))
    return item(y.dueTodayTasks > 0 ? y.dueTodayTasks + (y.dueTodayTasks === 1 ? ' open task' : ' open tasks') : 'Open tasks',
      'View in YUTORI', 'yutori', 'Task');
  if (care && g && g.daysUntil === 1)
    return item('Care due tomorrow', g.prepStatus === 'booked' ? 'Pack the records' : 'Confirm the visit', 'family', 'Care');
  if (money && f && (f.paceState === 'over' || f.overCapBy > 0))
    return item('Check spending', 'Review the plan', 'finora', 'Plan');

  if (tasks && active && y.completedToday < y.dailyGoal) {
    const names = Array.isArray(y.remainingActivities) ? y.remainingActivities : [];
    const wrongTime = hr < 11 ? /\b(afternoon|evening|night)\b/i :
      hr < 17 ? /\b(morning|evening|night)\b/i :
      hr < 21 ? /\b(morning|afternoon|night)\b/i : /\b(morning|afternoon)\b/i;
    const has = re => names.some(name => typeof name === 'string' && !wrongTime.test(name) && re.test(name));
    if (hr < 11 && has(/\b(movement|exercise|stretch|workout|yoga|walk)\b/i))
      return item('Morning movement', 'Start with 5 minutes', 'yutori', 'Move');
    if (hr >= 11 && hr < 17 && has(/\b(water|hydration|hydrate)\b/i))
      return item('Hydration break', 'Log a drink', 'yutori', 'Drink');
    if (hr >= 17 && hr < 21 && has(/\b(walk|steps|stroll)\b/i))
      return item('Evening walk', 'Start with 5 minutes', 'yutori', 'Walk');
    if (hr >= 21 && has(/\b(reflect|reflection|gratitude|journal)\b/i))
      return item('Time to reflect', 'One thing you enjoyed', 'yutori', 'Reflect');
    if (has(/\b(meditate|meditation|breathe)\b/i) && hr < 11)
      return item('A quiet minute', 'Pause and breathe', 'yutori', 'Pause');
  }
  if (money && f && f.pendingReviewCount > 0 && hr < 21)
    return item('Review transactions', 'Check pending entries', 'finora', 'Review');
  if (tasks && active && y.completedToday < y.dailyGoal)
    return item('Check your routine', 'Choose one small step', 'yutori', 'Today');
  if ((care && !g) || (tasks && !active) || (money && !f)) return unavailable;
  return clear;
}
// END ORBIT LOCK MODEL

function isLockFamily(family) {
  return ['accessoryInline', 'accessoryCircular', 'accessoryRectangular'].includes(family);
}

// The same selection drives all three accessory sizes. Only explicit
// measurement modes show a number. The default circle shows water.
function buildLockAccessory(w, family, world, state, hr, privacy) {
  const circle = family === 'accessoryCircular';
  const mode = circle && world === 'yutori' ? 'oxygen' : world;
  if (circle) w.addAccessoryWidgetBackground = true;
  const snap = state.snapshot;
  const previousDay = snap && snap.generatedAt && dayStateKey(new Date(snap.generatedAt)) !== dayStateKey();
  const freshness = previousDay ? 'stale' : state.freshness;
  const bonus = mode === 'water' && !privacy && snap && !snap.demo ? getOptimisticWaterBonus() : 0;
  const cue = lockModel(snap, mode, hr, privacy, freshness, bonus);
  const label = privacy ? 'Orbit' : mode === 'water' ? 'Water' : mode === 'oxygen' ? 'Habits' : 'Orbit';
  const demo = Boolean(snap && snap.demo && !privacy);
  const url = !demo && cue.target ? website(cue.target) : '';
  if (url) w.url = url;
  function add(text, size, bold, center) {
    const t = w.addText(text);
    t.font = bold ? Font.semiboldSystemFont(size) : Font.mediumSystemFont(size);
    t.lineLimit = 1;
    t.minimumScaleFactor = 0.72;
    if (center) t.centerAlignText();
  }
  if (family === 'accessoryInline') {
    add((demo ? 'Demo · ' : '') + ((mode === 'water' || mode === 'oxygen') ? label + ' · ' : '') + cue.title, 12, false, false);
  } else if (circle) {
    w.setPadding(0, 0, 0, 0);
    w.addSpacer();
    add(demo ? 'Demo' : label, 9, false, true);
    add(cue.compact, 13, true, true);
    w.addSpacer();
  } else {
    w.setPadding(0, 0, 0, 0);
    w.addSpacer();
    add(demo ? 'ORBIT · SAMPLE' : label === 'Orbit' && cue.target ? 'ORBIT · NEXT UP' : label.toUpperCase(), 9, true, false);
    add(cue.title, 13, true, false);
    if (cue.hint) add(cue.target === 'yutori' && !url && cue.compact === 'Task' ? 'Check your task list' : cue.hint, 10.5, false, false);
    w.addSpacer();
  }
  return w;
}

// ============================================================================
// In-App Studio Menu
// ============================================================================

async function previewLockScreen() {
  const choices = [
    ['Next Up · Rectangle', 'next', 'accessoryRectangular', 'presentAccessoryRectangular'],
    ['Water · Circle', 'water', 'accessoryCircular', 'presentAccessoryCircular'],
    ['Daily Oxygen · Circle', 'oxygen', 'accessoryCircular', 'presentAccessoryCircular'],
    ['Next Up · Inline', 'next', 'accessoryInline', 'presentAccessoryInline']
  ];
  const menu = new Alert();
  menu.title = 'Lock Screen';
  menu.message = 'Use Orbit under the clock. Leave the parameter blank for Next Up or Water. Enter oxygen for Daily Oxygen.';
  for (const choice of choices) menu.addAction(choice[0]);
  menu.addCancelAction('Close');
  const selection = choices[await menu.presentSheet()];
  if (!selection) return;
  const [, world, family, present] = selection;
  const state = await loadSnapshotForWidget(false);
  const widget = buildWidget(world, family, state, false, false);
  if (typeof widget[present] !== 'function') {
    await notifySimple('Preview unavailable', 'Update Scriptable on your iPhone to preview Lock Screen widgets.');
    return;
  }
  await widget[present]();
}

function studioPreferences(raw) {
  const prefs = {pack:'cinema', density:'balanced', progress:'bars', landscape:'auto', focus:'auto', privacy:'full', background:'standard'};
  for (const key of Object.keys(ORBIT_STUDIO)) {
    if (raw && ORBIT_STUDIO[key].includes(raw[key])) prefs[key] = raw[key];
  }
  if (raw && Number.isInteger(raw.stepsGoal) && raw.stepsGoal > 0 && raw.stepsGoal <= 999999) prefs.stepsGoal = raw.stepsGoal;
  if (raw && Number.isFinite(raw.waterGoal) && raw.waterGoal >= 0.01 && raw.waterGoal <= 99) prefs.waterGoal = raw.waterGoal;
  return prefs;
}
function readStudio() {
  try { return studioPreferences(JSON.parse(getKey('orbit.studio') || '{}')); }
  catch (_) { return studioPreferences(); }
}
// Wallpaper setup is app-only. The widget reads one local crop, never Photos or a WebView.
const WALLPAPER_PARTS = ['cinema','details','actions','wide'];
const WALLPAPER_MODES = ['wallpaper','blur'];
function wallpaperPath(fm,name) {
  return fm.joinPath(fm.libraryDirectory(),'OrbitWallpaper' + name);
}

function wallpaperImage(world,family,mode) {
  if (!WALLPAPER_MODES.includes(mode) || !['small','medium'].includes(family)) return null;
  const part = world === 'finora-txns' ? 'details' : world === 'actions' && family === 'medium' ? 'wide' : world;
  if (!WALLPAPER_PARTS.includes(part) || (family === 'small' && part !== 'actions')) return null;
  try {
    const fm = FileManager.local();
    const path = fm.joinPath(wallpaperPath(fm,''),part+'-'+mode+'.png');
    return fm.fileExists(path) ? fm.readImage(path) : null;
  } catch (_) { return null; }
}

// Local, network-free editor. Start with two medium rows and a lower-left square.
// Adjustable rectangles also cover zoom, different icon sizes and moved widgets.
function wallpaperEditor(png) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>
*{box-sizing:border-box}body{margin:0;background:#0b1120;color:#f6f8ff;font:14px -apple-system,system-ui;text-align:center;padding:14px}
h2{margin:0;font-size:20px}p{color:#c3d2e4;margin:7px auto;max-width:355px;line-height:1.4}
#screen{position:relative;margin:12px auto;border-radius:20px;overflow:hidden;width:fit-content;touch-action:none}
#photo{display:block;height:min(53vh,134vw);max-width:90vw;pointer-events:none}
.tile{position:absolute;display:grid;place-items:center;border:1px solid #fffc;border-radius:12px;color:white;font-weight:650;overflow:hidden;touch-action:none;user-select:none}
.tile span{position:relative;text-shadow:0 1px 3px black}.tile canvas{position:absolute;width:100%;height:100%}
label{margin:10px auto;max-width:360px;display:grid;grid-template-columns:65px 1fr 38px;align-items:center;text-align:left}
input{width:100%;accent-color:#7cdec9}output{text-align:right;font-variant-numeric:tabular-nums}
button{color:#a5f5e4;font:inherit;background:#173239;border:0;padding:10px 12px;border-radius:14px}
</style></head><body>
<h2>Match your Home Screen</h2><p>Drag each frame into place. Tap Done above to review and save.</p>
<div id="screen"><img id="photo" alt="" src="data:image/png;base64,${png}"></div>
<label>Blur<input type="range" id="blur" min="3" max="30" value="15"><output></output></label>
<label>Shade<input type="range" id="shade" min="20" max="80" value="52"><output></output></label>
<label>Size<input type="range" id="scale" min="80" max="112" value="100"><output></output></label>
<button id="mode">Show unblurred</button> <button id="reset">Reset positions</button>
<p>Use a screenshot of an empty page. The labels only guide placement.</p>
<script>
const el=id=>document.getElementById(id), photo=el('photo'),screenBox=el('screen');
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);return c};
const clamp=(n,max)=>Math.max(0,Math.min(n,max));
let frames=[],blurred,previewBlur=true;
function reset(){
  frames=[.104,.334,.564].map((y,i)=>({x:.066,y,square:i===2}));
  el('scale').value=100;
  paint();
}
function bounds(i,wide=false){
  const f=frames[i],k=Number(el('scale').value)/100;
  const w=(f.square && !wide ? .407 : .868)*k,h=.407*k*photo.naturalWidth/photo.naturalHeight;
  const x=wide ? .5-w/2 : clamp(f.x,1-w);
  return {x,y:clamp(f.y,1-h),w,h};
}
// Small, separable box passes inside the setup view. Blur the full wallpaper
// before cropping so a widget edge does not turn into a hard seam.
function soften(){
  const w=Math.min(photo.naturalWidth,384),h=Math.round(w*photo.naturalHeight/photo.naturalWidth);
  const c=canvas(w,h),ctx=c.getContext('2d');
  ctx.drawImage(photo,0,0,w,h);
  const frame=ctx.getImageData(0,0,w,h),a=frame.data,b=new Uint8ClampedArray(a.length);
  const radius=Number(el('blur').value);
  function sweep(src,dst,count,lines,step,stride){
    const span=radius*2+1;
    for(let line=0;line<lines;line++){
      for(let color=0;color<3;color++){
        const start=line*stride+color;
        let sum=0;
        for(let j=-radius;j<=radius;j++)sum+=src[start+clamp(j,count-1)*step];
        for(let j=0;j<count;j++){
          dst[start+j*step]=sum/span;
          sum+=src[start+Math.min(count-1,j+radius+1)*step]-src[start+Math.max(0,j-radius)*step];
        }
      }
    }
  }
  for(let pass=0;pass<3;pass++){sweep(a,b,w,h,4,4*w);sweep(b,a,h,w,4*w,4)}
  ctx.putImageData(frame,0,0);blurred=c;
}
function draw(i,mode,wide=false){
  const r=bounds(i,wide),image=mode==='blur'?blurred:photo;
  const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
  const c=canvas(r.w*photo.naturalWidth,r.h*photo.naturalHeight),ctx=c.getContext('2d');
  ctx.drawImage(image,r.x*w,r.y*h,r.w*w,r.h*h,0,0,c.width,c.height);
  const shade=Number(el('shade').value)/100;
  const tint=ctx.createLinearGradient(0,0,c.width,c.height);
  tint.addColorStop(0,'rgba(8,16,34,'+Math.min(.9,shade+.08)+')');
  tint.addColorStop(1,'rgba(10,17,32,'+shade+')');
  ctx.fillStyle=tint;ctx.fillRect(0,0,c.width,c.height);
  return c;
}
function paint(){
  frames.forEach((f,i)=>{
    const node=el('tile'+i),r=bounds(i);
    Object.assign(node.style,{left:r.x*100+'%',top:r.y*100+'%',width:r.w*100+'%',height:r.h*100+'%'});
    node.firstChild.replaceWith(draw(i,previewBlur?'blur':'wallpaper'));
  });
  document.querySelectorAll('input').forEach(input=>input.nextElementSibling.textContent=input.value+(input.id==='blur'?'':'%'));
}
function start(){
  ['Cinema','Details','Actions'].forEach((name,i)=>{
    const node=document.createElement('div');node.id='tile'+i;node.className='tile';
    node.innerHTML='<canvas></canvas><span>'+name+'</span>';screenBox.append(node);
    node.onpointerdown=e=>{
      node.setPointerCapture(e.pointerId);
      const r=bounds(i),box=screenBox.getBoundingClientRect();
      node.onpointermove=move=>{
        frames[i].x=clamp(r.x+(move.clientX-e.clientX)/box.width,1-r.w);
        frames[i].y=clamp(r.y+(move.clientY-e.clientY)/box.height,1-r.h);
        paint();
      };
    };
    node.onlostpointercapture=()=>node.onpointermove=null;
  });
  el('reset').onclick=reset;
  el('mode').onclick=()=>{previewBlur=!previewBlur;el('mode').textContent=previewBlur?'Show unblurred':'Show blur';paint()};
  el('shade').oninput=el('scale').oninput=paint;
  el('blur').oninput=()=>{soften();paint()};
  soften();reset();
  window.exportCrop=(i,mode)=>draw(Math.min(i,2),mode,i===3).toDataURL('image/png').split(',')[1];
}
if(photo.complete&&photo.naturalWidth)start();else photo.onload=start;
</script></body></html>`;
}

function clearWallpaper(fm,name) {
  const path = wallpaperPath(fm,name);
  if (fm.fileExists(path)) fm.remove(path);
}

async function setupWallpaper() {
  const fm = FileManager.local();
  const intro = new Alert();
  intro.title = 'Wallpaper setup';
  intro.message = 'Take a screenshot of an empty Home Screen page in edit mode. Orbit saves only the matching and blurred widget crops on this device. Choose a clean image without icons or personal details.';
  intro.addAction('Choose screenshot');
  intro.addDestructiveAction('Remove saved backgrounds');
  intro.addCancelAction('Cancel');
  const choice = await intro.presentSheet();
  if (choice < 0) return;
  if (choice === 1) {
    for (const suffix of ['','-new','-prior']) clearWallpaper(fm,suffix);
    const prefs = readStudio();
    if (WALLPAPER_MODES.includes(prefs.background)) {
      prefs.background = 'standard';
      Keychain.set('orbit.studio',JSON.stringify(prefs));
    }
    return notifySimple('Backgrounds removed','Widgets use their regular artwork on the next refresh.');
  }
  let photo;
  try { photo = await Photos.fromLibrary(); } catch (_) { return; }
  if (!photo) return;
  const {width,height} = photo.size;
  if (!(width >= 300 && height >= 1.45*width && height <= 2.6*width))
    return notifySimple('Check screenshot','Choose a full portrait iPhone Home Screen screenshot.');
  const scaled = new DrawContext();
  scaled.respectScreenScale = false;
  scaled.opaque = true;
  const scaledHeight = Math.round(800*height/width);
  scaled.size = new Size(800,scaledHeight);
  scaled.drawImageInRect(photo,new Rect(0,0,800,scaledHeight));
  photo = null;
  const view = new WebView();
  const current = wallpaperPath(fm,''), next = wallpaperPath(fm,'-new'), prior = wallpaperPath(fm,'-prior');
  try {
    await view.loadHTML(wallpaperEditor(Data.fromPNG(scaled.getImage()).toBase64String()));
    await view.present(false);
    const confirm = new Alert();
    confirm.title = 'Use these backgrounds?';
    confirm.message = 'Applies to Cinema, Details and Actions on refresh. Individual background parameters override Studio.';
    confirm.addAction('Save & use blur');
    confirm.addAction('Save & use wallpaper match');
    confirm.addCancelAction('Discard');
    const mode = await confirm.presentSheet();
    if (mode < 0) return;
    clearWallpaper(fm,'-new');
    fm.createDirectory(next,true);
    for (let i=0;i<WALLPAPER_PARTS.length;i++) {
      for (const effect of WALLPAPER_MODES) {
        const png = await view.evaluateJavaScript("window.exportCrop("+i+",'"+effect+"')",false);
        const image = Image.fromData(Data.fromBase64String(png));
        if (!image) throw new Error('Crop unavailable');
        fm.writeImage(fm.joinPath(next,WALLPAPER_PARTS[i]+'-'+effect+'.png'),image);
      }
    }
    clearWallpaper(fm,'-prior');
    if (fm.fileExists(current)) fm.move(current,prior);
    fm.move(next,current);
    const prefs = readStudio();
    prefs.background = mode === 0 ? 'blur' : 'wallpaper';
    Keychain.set('orbit.studio',JSON.stringify(prefs));
    clearWallpaper(fm,'-prior');
  } catch (_) {
    if (!fm.fileExists(current) && fm.fileExists(prior)) fm.move(prior,current);
    clearWallpaper(fm,'-new');
    return notifySimple('Setup incomplete','Check the screenshot and available storage, then try again.');
  }
  await notifySimple('Wallpaper saved','Drag widgets to the selected positions. Repeat setup after changing wallpaper or layout.');
}

async function editStudio() {
  let draft = readStudio();
  const labels = {pack:'Appearance', density:'Detail level', progress:'Progress', landscape:'Landscape',
    focus:'Opening scene', privacy:'Home privacy', background:'Background'};
  const keys = Object.keys(labels);
  const caption = key => ({cinema:'Cinematic',auto:'Automatic',full:'Full',discreet:'Discreet',private:'Private',blur:'Wallpaper blur',wallpaper:'Wallpaper match'})[key] ||
    key[0].toUpperCase() + key.slice(1);
  while (true) {
    const menu = new Alert();
    menu.title = 'Orbit Studio';
    menu.message = 'For Cinema, Details and Actions. Widget options override style defaults. Privacy restrictions always apply.';
    menu.addAction('Preview Cinema');
    keys.forEach(k => menu.addAction(labels[k] + ' · ' + caption(draft[k])));
    menu.addAction('Goals · ' + (draft.stepsGoal || 8000) + ' steps · ' + (draft.waterGoal || 2.5) + ' L');
    menu.addAction('Save on this device');
    menu.addAction('Restore style defaults');
    menu.addCancelAction('Discard');
    const i = await menu.presentSheet();
    if (i < 0) return;
    if (i === 0) {
      const state = await loadSnapshotForWidget(false, {cacheOnly:true});
      const preview = buildWidget('cinema','medium',state,false,false,{studio:draft, preview:true});
      await preview.presentMedium();
    } else if (i <= keys.length) {
      const k = keys[i-1], pick = new Alert();
      pick.title = labels[k];
      if (k === 'background') pick.message = 'Transparent uses the system on iOS 27.2+. Match and blur use local images from Orbit → Wallpaper setup.';
      if (k === 'privacy') pick.message = 'Discreet hides financial, family and brief details. Private also hides your routine. The global mask overrides both.';
      ORBIT_STUDIO[k].forEach(v => pick.addAction((v === draft[k] ? '✓ ' : '') + caption(v)));
      pick.addCancelAction('Back');
      const index = await pick.presentSheet();
      const selected = ORBIT_STUDIO[k][index];
      if (k === 'background' && WALLPAPER_MODES.includes(selected) && !wallpaperImage('cinema','medium',selected)) {
        await notifySimple('Set up your wallpaper first','Save your preferences, then choose Wallpaper setup in the main Orbit menu.');
      } else if (index >= 0) draft[k] = selected;
    } else if (i === keys.length+1) {
      const input = await promptQuickFields('Steps and daily water (litres)', [
        ['Daily steps',draft.stepsGoal || 8000],['Litres',draft.waterGoal || 2.5]]);
      if (!input) continue;
      const goals = studioPreferences({stepsGoal:Number(input[0]), waterGoal:Number(input[1])});
      if (!goals.stepsGoal || !goals.waterGoal) await notifySimple('Check goals','Enter positive steps and litres.');
      else { draft.stepsGoal = goals.stepsGoal; draft.waterGoal = goals.waterGoal; }
    } else if (i === keys.length+2) {
      const restart = readStudio().focus !== draft.focus;
      Keychain.set('orbit.studio', JSON.stringify(draft));
      if (restart) {
        // Invalidate only the opening selection. Subsequent navigation stays manual.
        try { writeCinemaState({viewDate:''}); } catch (_) {}
      }
      return notifySimple('Studio saved','Applies when widgets refresh. Use cinema, details or actions for Studio defaults.');
    } else draft = studioPreferences({privacy:draft.privacy});
  }
}

function addMeter(parent, style, ratio, color) {
  const ring = style === 'rings';
  const size = ring ? new Size(15,15) : new Size(62,5);
  if (style !== 'dots' && typeof parent.addProgress === 'function') {
    const meter = parent.addProgress(Math.max(0,Math.min(100,ratio * 100)), {
      style: ring ? 'circular' : 'linear', thickness: ring ? 2 : 3,
      progressColor:hex(color,1), trackColor:hex('#FFFFFF',0.19)
    });
    meter.size = size;
  } else parent.addImage(progressImage(style,ratio,color)).imageSize = size;
}

function progressImage(style, ratio, color) {
  const ring = style === 'rings';
  const dc = makeCanvas(ring ? 15 : 66, ring ? 15 : 5);
  const portion = Math.min(1,Math.max(0,ratio));
  if (style === 'bars') {
    drawRoundedFill(dc,0,1,66,3,1.5,hex('#FFFFFF',0.19));
    if (portion > 0) drawRoundedFill(dc,0,1,66*portion,3,1.5,hex(color,0.99));
  } else {
    const count = ring ? 36 : 10;
    for (let i=0;i<count;i++) {
      const a = i/count*Math.PI*2;
      dc.setFillColor(hex(color,i < Math.round(portion*count) ? 1 : 0.2));
      dc.fillEllipse(ring ? new Rect(6.5+6*Math.sin(a),6.5-6*Math.cos(a),2,2) : new Rect(6.8*i,0,4.6,4.6));
    }
  }
  return dc.getImage();
}

function renderOrbitMap(w, history, pace, accent) {
  const dc = makeCanvas(312,82);
  const cols = Math.ceil(history.values.length / 3);
  const stride = 139 / cols;
  const last = history.values.filter(Number.isFinite).length - 1;
  history.intensity.forEach((v,i) => {
    const x = 170 + i%cols*stride, y = 9 + Math.floor(i/cols)*16;
    if (i === last) drawRoundedFill(dc,x-1.5,y-1.5,14,14,4,hex('#FFFFFF',0.97));
    drawRoundedFill(dc,x,y,11,11,3,hex('#13202A',1));
    drawRoundedFill(dc,x,y,11,11,3,hex(accent,v === null ? 0.035 : v === 0 ? 0.13 : 0.26 + v*0.74));
  });
  drawMicroLabel(dc,history.summary,0,5,14,accent,1);
  drawMicroLabel(dc,history.period,0,26,10,'#CDD8E4',0.9);
  if (pace) {
    drawMicroLabel(dc,pace.text,0,42,10,pace.gap < 0 ? '#FFAC90' : accent,1);
    [pace.month,pace.used].forEach((pct,i)=>{
      const x = i*157;
      drawMicroLabel(dc,(i ? 'Budget ' : 'Month ') + pct+'%',x,61,9,'#EFF6FF',1);
      drawRoundedFill(dc,x+72,65,70,4,2,hex('#FFFFFF',0.15));
      if (pct > 0) drawRoundedFill(dc,x+72,65,70*Math.min(1,pct/100),4,2,hex(i ? accent : '#B8C8FF',1));
    });
  } else {
    drawMicroLabel(dc,'Oldest to today · brighter days have more logs',0,62,9,'#B5C3D3',0.95);
  }
  const image = w.addImage(dc.getImage());
  image.imageSize = new Size(312,82);
}

async function showStudioMenu() {
  const menu = new Alert();
  menu.title = 'Orbit v' + SCHEMA_VERSION;
  const cfg = isConfigured();
  const capCfg = isCaptureConfigured();
  const qLen = readOutbox().length;
  const priv = getGlobalPrivate();
  menu.message = (cfg ? 'Read bridge live' : 'Demo mode') + (capCfg ? ' · Capture live' : ' · Capture optional') + (qLen ? (' · ' + qLen + ' queued') : '') + (priv ? ' · Masked' : '');
  menu.addAction('Preview Orbit');
  menu.addAction('Smart Capture');
  menu.addAction('Quick Log');
  menu.addAction('Brief Summary');
  menu.addAction('Force Refresh' + (qLen ? (' + Flush ' + qLen) : ''));
  menu.addAction('Sync Diorama Plates (' + cachedPlateCount() + '/' + PLATE_FILES.length + ')');
  menu.addAction('Connect Read Bridge');
  menu.addAction('Website links');
  menu.addAction('Connect Quick Capture');
  menu.addAction(priv ? 'Disable Privacy Mask' : 'Enable Privacy Mask');
  menu.addAction('Diagnostics');
  menu.addAction('Preview Lock Screen');
  menu.addAction('Orbit Studio');
  menu.addAction('Quick Log favorites');
  menu.addAction('Wallpaper setup');
  if (qLen) menu.addAction('Review queued retries');
  menu.addCancelAction('Close');

  const idx = await menu.presentSheet();
  if (idx === -1) return;
  if (idx === 0) {
    const state = await loadSnapshotForWidget(false);
    const widget = buildWidget('cinema', 'medium', state, false, true);
    await widget.presentMedium();
    return;
  }
  if (idx === 1) { await runSmartCaptureFlow(); return; }
  if (idx === 2) { await runQuickLogMenu(); return; }
  if (idx === 3) { await notifySimple('Orbit · Next Up', formatBriefText((await loadSnapshotForWidget(false)).snapshot, priv)); return; }
  if (idx === 4) {
    const fl = capCfg ? await flushOutbox(APP_TIMEOUT_SEC) : { sent: 0, remaining: qLen };
    const pl = cachedPlateCount() < PLATE_FILES.length ? await syncDioramaPlates({ force: false, timeoutSec: 12 }) : { downloaded: 0 };
    const r = await fetchSnapshot(true, { timeoutSec: APP_TIMEOUT_SEC });
    const extra = [fl.sent ? ('Synced ' + fl.sent + ' queued.') : '', pl.downloaded ? ('Cached ' + pl.downloaded + ' diorama plate(s).') : ''].filter(Boolean).join(' ');
    await notifySimple(r.ok ? 'Refreshed' : 'Failed', r.ok ? ('Updated in ' + r.ms + 'ms.' + (extra ? ('\n' + extra) : '')) : (r.error || 'Error'));
    return;
  }
  if (idx === 5) {
    const pl = await syncDioramaPlates({ force: true, timeoutSec: APP_TIMEOUT_SEC });
    await notifySimple('Diorama Plates', 'Cached: ' + pl.cached + '/' + PLATE_FILES.length + ' · Downloaded: ' + pl.downloaded + (pl.failed ? (' · Failed: ' + pl.failed) : ''));
    return;
  }
  if (idx === 6) { await promptCredentials(); return; }
  if (idx === 7) return manageWebsites();
  if (idx === 8) { await promptCaptureCredentials(); return; }
  if (idx === 9) { Keychain.set(KEYS.privateMode, priv ? 'false' : 'true'); await notifySimple('Privacy Mask Updated', priv ? 'Amounts visible.' : 'Amounts masked.'); return; }
  if (idx === 11) return previewLockScreen();
  if (idx === 12) return editStudio();
  if (idx === 13) return editFavorites();
  if (idx === 14) return setupWallpaper();
  if (idx === 15) return reviewQueue();
  if (idx === 10) {
    const c = readCache();
    const nextR = nextRefreshDate(new Date(), { hasOutbox: qLen > 0 });
    await notifySimple('Orbit Diagnostics', [
      'Version: ' + SCHEMA_VERSION,
      'Read Bridge: ' + (cfg ? 'Connected' : 'Demo'),
      'Capture Gateway: ' + (capCfg ? 'Connected' : 'Not configured'),
      'Diorama plates: ' + cachedPlateCount() + '/' + PLATE_FILES.length,
      'Outbox queue: ' + qLen + ' item(s)',
      'Next auto-refresh: ' + nextR.toTimeString().slice(0, 5),
      'Cache age: ' + (c ? (Math.round(cacheAgeMinutes(c)) + ' min') : 'None'),
      'Last fetch: ' + ((c && c.fetchMs) ? (c.fetchMs + 'ms') : 'N/A'),
      'FINORA: ' + (c && c.finora ? (c.finora.ok ? ('OK · ' + c.finora.moodLabel) : c.finora.error) : 'N/A'),
      'Growing: ' + (c && c.family ? (c.family.ok ? ('OK · ' + c.family.prepStatus) : c.family.error) : 'N/A'),
      'YUTORI: ' + (c && c.yutori ? (c.yutori.ok ? ('OK · ' + c.yutori.completedToday + '/' + c.yutori.dailyGoal) : c.yutori.error) : 'N/A')
    ].join('\n'));
  }
}

async function promptCaptureCredentials() {
  const a = new Alert();
  a.title = 'Connect Quick Capture';
  a.message = 'Optional separate write app (token stored in iOS Keychain).';
  a.addTextField('Capture Web App URL (https://.../exec)', getKey(KEYS.captureUrl));
  a.addSecureTextField('ORBIT_WRITE_TOKEN (24+ chars)', getKey(KEYS.captureToken));
  a.addAction('Save & Test'); a.addCancelAction('Cancel');
  if ((await a.presentAlert()) !== 0) return;
  const url = a.textFieldValue(0).trim();
  const token = a.textFieldValue(1).trim();
  if (!validBridge(url, token)) return notifySimple('Check credentials', 'Use the /exec URL and 24–512 character ORBIT_WRITE_TOKEN.');
  const ping = await postCaptureGateway({ action: 'ping' }, APP_TIMEOUT_SEC, { url: url, token: token });
  if (!ping.ok) return notifySimple('Connection unchanged', ping.error);
  Keychain.set(KEYS.captureUrl, url);
  Keychain.set(KEYS.captureToken, token);
  await notifySimple('Capture Connected', 'Ping ' + ping.ms + 'ms · AI Parse: ' + (ping.aiParseEnabled ? 'Ready' : 'OFF (manual forms ready)'));
}

async function runDirectQuickAction(actionKey) {
  if (actionKey === 'capture') { await runSmartCaptureFlow(); return; }
  let payload = null;
  if (actionKey === 'water') {
    const confirm = new Alert();
    confirm.title = 'Log 500 ml of water?';
    confirm.addAction('Log water');
    confirm.addCancelAction('Cancel');
    if (await confirm.presentAlert() !== 0) return;
    const result = await logWaterOnce();
    return notifySimple('Orbit', result.ignored ? 'Already tapped.' : result.ok ? 'Saved 500 ml.' :
      result.queued ? 'Queued for sync.' : 'Not saved: ' + result.error);
  } else if (actionKey === 'cash') {
    const f = await promptQuickFields('Cash Expense', [['Amount (INR)', ''], ['Merchant / Item', ''], ['Category (e.g. Food)', 'Miscellaneous']]);
    const amt = f ? Number(f[0].replace(/[₹,\s]/g, '')) : 0;
    if (!f || !Number.isFinite(amt) || amt <= 0) return notifySimple('Invalid amount', 'Enter a positive number.');
    payload = { action: 'finora_cash_expense', amount: amt, merchant: f[1].trim() || 'Cash', category: f[2].trim() || 'Miscellaneous' };
  } else if (actionKey === 'memory') {
    const f = await promptQuickFields('Log Memory / First', [['Title (e.g. First Big Smile)', ''], ['Details (optional)', '']]);
    if (!f || !f[0].trim()) return;
    payload = { action: 'family_memory_add', title: f[0].trim(), note: f[1].trim(), category: 'Milestone' };
  }
  if (!payload) return;
  const res = await submitCaptureWithOutbox(payload, APP_TIMEOUT_SEC);
  await notifySimple(res.ok ? 'Saved!' : (res.queued ? 'Queued Offline' : 'Failed'), res.ok ? 'Synced to Google Sheets.' : (res.queued ? 'Saved to outbox (' + res.error + '). Will retry on refresh.' : res.error));
}

async function runQuickLogMenu() {
  const m = new Alert();
  m.title = 'Quick Log';
  m.addAction('YUTORI · +0.5L Water');
  m.addAction('YUTORI · Add Task');
  m.addAction('YUTORI · Log Reflection');
  m.addAction('Growing · Log Memory / First');
  m.addAction('Growing · Add Prep Note');
  m.addAction('FINORA · Cash Expense (NEEDS_REVIEW)');
  m.addAction('FINORA · Tag [PASS-THROUGH]');
  m.addAction('AI Log');
  m.addCancelAction('Cancel');
  const pick = await m.presentSheet();
  if (pick === -1) return;

  let payload = null;
  if (pick === 0) {
    const result = await logWaterOnce();
    return notifySimple('Orbit', result.ignored ? 'Already tapped.' : result.ok ? 'Saved 500 ml.' :
      result.queued ? 'Queued for sync.' : 'Not saved: ' + result.error);
  } else if (pick === 7) {
    return runSmartCaptureFlow();
  } else if (pick === 1) {
    const f = await promptQuickFields('Add YUTORI Task', [['Task title', ''], ['Note (optional)', '']]);
    if (!f || !f[0].trim()) return;
    payload = { action: 'yutori_task_create', title: f[0].trim(), note: f[1].trim() };
  } else if (pick === 2) {
    const f = await promptQuickFields('Daily Reflection', [['One honest line', '']]);
    if (!f || !f[0].trim()) return;
    payload = { action: 'yutori_reflection_log', note: f[0].trim() };
  } else if (pick === 3) {
    const f = await promptQuickFields('Log Memory / First', [['Title (e.g. First Big Smile)', ''], ['Details (optional)', '']]);
    if (!f || !f[0].trim()) return;
    payload = { action: 'family_memory_add', title: f[0].trim(), note: f[1].trim(), category: 'Milestone' };
  } else if (pick === 4) {
    const f = await promptQuickFields('Care Prep Note', [['Note (e.g. Booked 10:30 AM)', ''], ['Vaccine name (blank = next)', '']]);
    if (!f || !f[0].trim()) return;
    payload = { action: 'family_prep_note', note: f[0].trim(), vaccineName: f[1].trim() };
  } else if (pick === 5) {
    const f = await promptQuickFields('Cash Expense', [['Amount (INR)', ''], ['Merchant / Item', ''], ['Category (e.g. Food)', 'Miscellaneous']]);
    const amt = f ? Number(f[0].replace(/[₹,\s]/g, '')) : 0;
    if (!f || !Number.isFinite(amt) || amt <= 0) return notifySimple('Invalid amount', 'Enter a positive number.');
    payload = { action: 'finora_cash_expense', amount: amt, merchant: f[1].trim() || 'Cash', category: f[2].trim() || 'Miscellaneous' };
  } else if (pick === 6) {
    const f = await promptQuickFields('Tag Pass-Through', [['Transaction ID', ''], ['Note (optional)', '']]);
    if (!f || !f[0].trim()) return;
    payload = { action: 'finora_tag_passthrough', transactionId: f[0].trim(), note: f[1].trim() };
  }
  if (!payload) return;
  const res = await submitCaptureWithOutbox(payload, APP_TIMEOUT_SEC);
  await notifySimple(res.ok ? 'Saved!' : (res.queued ? 'Queued Offline' : 'Failed'), res.ok ? 'Synced to Google Sheets.' : (res.queued ? 'Saved to outbox (' + res.error + '). Will retry on refresh.' : res.error));
}

// AI parses natural text -> mandatory user Confirm -> deterministic write
async function runSmartCaptureFlow() {
  if (!isCaptureConfigured()) {
    return notifySimple('Setup Quick Capture', 'Open Orbit menu → Connect Quick Capture first, or use Quick Log once connected.');
  }
  const f = await promptQuickFields('Smart Capture', [['e.g. "250 auto cash" or "drank 0.5L water"', '']]);
  if (!f || !f[0].trim()) return;
  const parsed = await postCaptureGateway({ action: 'parse_capture', text: f[0].trim() }, APP_TIMEOUT_SEC);
  if (!parsed.ok || !parsed.preview) {
    return notifySimple('Could Not Parse', parsed.error || 'Try Quick Log for direct entry.');
  }
  const p = parsed.preview;
  const confirm = new Alert();
  confirm.title = p.world + ' · ' + p.confidence;
  confirm.message = [
    p.summary,
    p.amount ? ('Amount: ₹' + p.amount) : '',
    p.litres ? ('Water: ' + p.litres + 'L') : '',
    p.merchant ? ('Merchant: ' + p.merchant) : '',
    p.category ? ('Category: ' + p.category) : '',
    '',
    'Nothing is saved until you confirm.'
  ].filter(Boolean).join('\n');
  confirm.addAction('Confirm & Save');
  confirm.addCancelAction('Cancel');
  if ((await confirm.presentAlert()) !== 0) return;

  const writePayload = { action: p.captureAction, localDate: p.localDate || dayStateKey() };
  if (p.amount !== undefined) writePayload.amount = p.amount;
  if (p.litres !== undefined) writePayload.litres = p.litres;
  if (p.merchant) writePayload.merchant = p.merchant;
  if (p.category) writePayload.category = p.category;
  if (p.title) writePayload.title = p.title;
  if (p.note) writePayload.note = p.note;
  const res = await submitCaptureWithOutbox(writePayload, APP_TIMEOUT_SEC);
  await notifySimple(res.ok ? 'Saved!' : (res.queued ? 'Queued Offline' : 'Failed'), res.ok ? ('Logged to ' + p.world + '.') : (res.queued ? 'Queued in Outbox.' : res.error));
}

async function promptQuickFields(title, fields) {
  const a = new Alert();
  a.title = title;
  fields.forEach(function (fld) { a.addTextField(fld[0], String(fld[1] || '')); });
  a.addAction('Continue'); a.addCancelAction('Cancel');
  if ((await a.presentAlert()) !== 0) return null;
  return fields.map(function (_, i) { return a.textFieldValue(i); });
}

// Public landing pages from docs/WORLDS.md. Only a deliberate tap opens a site.
// A custom link stays in Keychain and never receives a token or snapshot.
const WEBSITES = {
  yutori: {name:'YUTORI', key:KEYS.yutoriUrl, url:ORBIT_SITES.yutori},
  finora: {name:'FINORA', key:KEYS.finoraUrl, url:ORBIT_SITES.finora},
  family: {name:'Growing Together', key:KEYS.familyUrl, url:ORBIT_SITES.family},
};

function website(world) {
  const site = WEBSITES[world];
  if (!site) return '';
  const saved = getKey(site.key);
  if (!saved) return site.url;
  return validWebsite(saved) ? saved : '';
}

function validWebsite(url) {
  return validAppUrl(url) && url !== getKey(KEYS.url) && url !== getKey(KEYS.captureUrl) &&
    !/[?&#](?:token|access_token|orbit_token|orbit_write_token)=/i.test(url);
}

async function manageWebsites() {
  const worlds = Object.keys(WEBSITES);
  while (true) {
    const menu = new Alert();
    menu.title = 'Website links';
    menu.message = 'Choose where ↗ and Lock Screen reminders open. Your bridge and Quick Capture stay connected.';
    worlds.forEach(world => {
      const site = WEBSITES[world], url = website(world);
      menu.addAction(site.name + ' · ' + (!url ? 'Off' : url === site.url ? 'Default' : 'Custom'));
    });
    menu.addCancelAction('Done');
    const world = worlds[await menu.presentSheet()];
    if (!world) return;
    const site = WEBSITES[world], current = website(world);
    const sheet = new Alert();
    sheet.title = site.name + ' website';
    sheet.message = current || 'Website link is off';
    sheet.addAction('Edit website');
    sheet.addAction('Use default');
    sheet.addAction('Turn off link');
    if (current) sheet.addAction('Open website ↗');
    sheet.addCancelAction('Back');
    const index = await sheet.presentSheet();
    if (index === 3 && current) return Safari.open(current);
    if (index === 2) Keychain.set(site.key,'off');
    if (index === 1) Keychain.set(site.key,site.url);
    if (index !== 0) continue;
    const edit = new Alert();
    edit.title = site.name + ' website';
    edit.message = 'Paste the HTTPS page you normally visit. Keep tokens and bridge endpoints out of this link.';
    edit.addTextField('https://',current || site.url);
    edit.addAction('Save link');
    edit.addCancelAction('Cancel');
    if (await edit.presentAlert() !== 0) continue;
    const url = edit.textFieldValue(0).trim();
    if (!validWebsite(url)) {
      await notifySimple('Link unchanged','Use an HTTPS website without credentials or Orbit endpoints.');
      continue;
    }
    Keychain.set(site.key,url);
  }
}

async function promptCredentials() {
  const a = new Alert();
  a.title = 'Connect Orbit Bridge';
  a.message = '1. Read bridge /exec URL\n2. Secret read token\n\nFor the three apps, use Website links in the Orbit menu.';
  a.addTextField('Read bridge URL', getKey(KEYS.url));
  a.addSecureTextField('Read token', getKey(KEYS.token));
  a.addAction('Save & Test'); a.addCancelAction('Cancel');
  if ((await a.presentAlert()) !== 0) return;
  const url = a.textFieldValue(0).trim();
  const token = a.textFieldValue(1).trim();
  if (!validBridge(url, token)) {
    return notifySimple('Check credentials', 'Use the Google Apps Script /exec URL and read token.');
  }
  // One authenticated read verifies both the credentials and response shape.
  // Keep the working connection intact if a replacement cannot be verified.
  const test = await fetchSnapshot(false, { credentials: {url, token}, timeoutSec: APP_TIMEOUT_SEC });
  if (!test.ok) return notifySimple('Connection unchanged', test.error);
  discardCache();
  Keychain.set(KEYS.url, url);
  Keychain.set(KEYS.token, token);
  writeCache(test.snapshot);
  await notifySimple('Connected', 'Snapshot received in ' + test.ms + 'ms.');
}

async function notifySimple(title, msg) { const a = new Alert(); a.title = title; a.message = msg; a.addAction('OK'); await a.presentAlert(); }

// ============================================================================
// Rich Atmospheric Drawing & Formatting Helpers
// ============================================================================

function hex(code, alpha) { return new Color(code, alpha === undefined ? 1 : alpha); }
function makeCanvas(w, h) { const dc = new DrawContext(); dc.size = new Size(w, h); dc.opaque = false; dc.respectScreenScale = true; return dc; }

// Single-pass direct gradient fill (no duplicate full-size DrawContext — cuts WidgetKit peak RAM ~75%!).
function fillRichGradient(dc, w, h, hexStops) {
  const c0 = hex(hexStops[0], 1);
  const c1 = hex(hexStops[1] || hexStops[0], 1);
  const c2 = hex(hexStops[2] || hexStops[1] || hexStops[0], 1);
  const steps = 48;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const col = t < 0.5 ? lerpColor(c0, c1, t * 2) : lerpColor(c1, c2, (t - 0.5) * 2);
    dc.setFillColor(col);
    dc.fillRect(new Rect(0, (h * i) / steps, w, h / steps + 1));
  }
}

function lerpColor(c1, c2, t) {
  const ch = function (v) { return ('0' + Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16)).slice(-2); };
  return new Color('#' + ch(c1.red + (c2.red - c1.red) * t) + ch(c1.green + (c2.green - c1.green) * t) + ch(c1.blue + (c2.blue - c1.blue) * t), 1);
}

function drawGlow(dc, cx, cy, radius, hexCol, maxAlpha) {
  const steps = 20;
  for (let i = steps; i >= 1; i--) {
    const t = i / steps;
    const falloff = (1 - t) * (1 - t);
    const a = maxAlpha * falloff * 0.28;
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

// Word-safe truncation for compact Deck titles.
function truncateDeckText(text, maxLen) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen - 1);
  const space = cut.lastIndexOf(' ');
  return (space >= Math.floor(maxLen * 0.5) ? cut.slice(0, space) : cut).trim() + '…';
}

// Built-in iOS Palatino serif for human stories, separating math from meaning.
function serifFont(size, italic) {
  try {
    return new Font(italic ? 'Palatino-Italic' : 'Palatino-Roman', size);
  } catch (_) {
    return Font.regularSystemFont ? Font.regularSystemFont(size) : Font.systemFont(size);
  }
}

// Dinner-Deck style native iOS 17+ interactive stack button (feature-detected).
function addActionButton(parent, title, id, options) {
  const opts = options || {};
  const box = parent.addStack();
  box.centerAlignContent();
  box.spacing = 4;
  const iconOnly = Boolean(opts.symbol && !title);
  const symbolSize = opts.size || 12;
  const pad = opts.padding === undefined ? 5 : opts.padding;
  const diameter = symbolSize + pad * 2;
  box.setPadding(pad, iconOnly ? pad : pad + 4, pad, iconOnly ? pad : pad + 4);
  box.backgroundColor = hex(opts.background || '#FFFFFF', opts.opacity === undefined ? 0.15 : opts.opacity);
  if (iconOnly) box.size = new Size(diameter, diameter);
  box.cornerRadius = opts.radius === undefined ? (iconOnly ? diameter / 2 : 12) : opts.radius;

  const drawSym = function () {
    if (typeof SFSymbol === 'undefined' || !SFSymbol.named) return;
    const sym = SFSymbol.named(opts.symbol) || SFSymbol.named('circle');
    if (!sym) return;
    if (typeof sym.applyFont === 'function') sym.applyFont(Font.systemFont(symbolSize));
    const img = box.addImage(sym.image);
    img.imageSize = new Size(symbolSize, symbolSize);
    img.tintColor = hex(opts.color || '#FFFFFF', 1);
  };

  if (opts.symbol && opts.symbolPosition !== 'trailing') drawSym();
  if (title) {
    const txt = box.addText(String(title));
    txt.font = Font.semiboldSystemFont(opts.fontSize || 10.5);
    txt.textColor = hex(opts.color || '#FFFFFF', 1);
    txt.lineLimit = 1;
    txt.minimumScaleFactor = 0.8;
  }
  if (opts.symbol && opts.symbolPosition === 'trailing') drawSym();
  if (typeof box.setAction === 'function') {
    box.setAction(opts.label || title || id, { id: id });
  } else if (/^(cinema|detail)_/.test(id)) {
    const param = parseParam(args.widgetParameter);
    box.url = orbitNavigationUrl(id, param.forcePrivate, param.style && param.style.privacy === 'discreet');
  }
  else if (id === 'water_plus') box.url = orbitQuickActionUrl('water');
  return box;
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
    const mfb = mindfulFinance(f);
    const fBit = (!isPrivate && !f.hidden && f.dailyAllowance !== null) ? (mfb.overCap ? 'FINORA Pause optional' : (formatInr(mfb.targetDaily) + '/d mindful')) : ('FINORA ' + (f.moodLabel || 'On pace'));
    return 'All clear — ' + [fBit, (y.completedToday || 0) + '/' + Math.max(1, y.dailyGoal || 5) + ' habits', typeof g.daysUntil === 'number' ? ('Visit in ' + g.daysUntil + 'd') : ''].filter(Boolean).join(' · ');
  }
  const lines = ['Next up (' + acts.length + ' action' + (acts.length === 1 ? '' : 's') + '):'];
  if (y.completedToday < y.dailyGoal || y.dueTodayTasks > 0) {
    const rem = !isPrivate && Array.isArray(y.remainingActivities) && y.remainingActivities.length ? (' (' + y.remainingActivities.slice(0, 2).join(', ') + ')') : '';
    lines.push('• YUTORI: ' + Math.max(0, y.dailyGoal - y.completedToday) + ' left' + rem + (y.dueTodayTasks ? (' · ' + y.dueTodayTasks + ' task due') : '') + ' · ' + y.completedToday + '/' + y.dailyGoal);
  }
  if (isPrivate || f.hidden || f.safeToSpend === null) lines.push('• FINORA: ' + (f.moodLabel || 'On pace') + (f.pendingReviewCount ? (' · Review ' + f.pendingReviewCount + ' txns') : ''));
  else {
    const mfb = mindfulFinance(f);
    const overStr = (typeof f.projectedDelta === 'number' && f.projectedDelta < 0) ? (' · ' + formatInr(Math.abs(f.projectedDelta)) + ' proj. over') : '';
    const paceLabel = mfb.overCap ? 'Pause optional spend' : (formatInr(mfb.targetDaily) + '/d mindful · keeps ' + formatInrCompact(mfb.bufferReserve));
    lines.push('• FINORA: ' + (f.pendingReviewCount ? ('Review ' + f.pendingReviewCount + ' txns · ') : '') + (f.moodLabel || 'Tight') + ' (' + paceLabel + overStr + ')');
  }
  if (g.overdueCount > 0 || (typeof g.daysUntil === 'number' && g.daysUntil <= 7)) {
    const due = g.overdueCount > 0 ? 'overdue' : ('in ' + g.daysUntil + 'd');
    lines.push('• GROWING: ' + (isPrivate || g.hidden ? ('Care visit ' + due) : (g.nextTitle + ' (' + (g.nextDayShort || g.nextDateShort) + ', ' + due + ') — ' + (g.prepAction || 'confirm prep'))));
  }
  return lines.join('\n');
}

function greetingForHour(hr) { return hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'; }
function pseudoRand(seed) { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); }

// Scriptable supports top-level await. Finish only after the widget or Shortcut is ready.
try {
  await main();
} catch (_) {
  if (config.runsInWidget) {
    const unavailable = new ListWidget();
    unavailable.addText('Unlock to refresh Orbit');
    Script.setWidget(unavailable);
  } else if (config.runsInApp) {
    await notifySimple('Orbit unavailable', 'Check Keychain access and the bridge settings.');
  } else {
    Script.setShortcutOutput('Orbit unavailable');
  }
  Script.complete();
}
