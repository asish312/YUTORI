/**
 * Pure, deterministic data-to-world signal mapper for YUTORI's Living Continuum.
 * Converts accepted Activity_Config observations into calm environmental modulations.
 *
 * Non-negotiable invariants:
 * - Missing observations (`null` / `count === 0`) are UNKNOWN, never failures or decay.
 * - Observed zero (`value === 0`, `count >= 1`) is valid evidence, distinct from missing.
 * - Confirmed miss (`value === 'MISSED_CONFIRMED'`) is distinct from missing.
 * - Ambient nature vitality (`natureBaseline`) is always 1.0 regardless of records.
 * - Adding a new activity in Activity_Config automatically maps to a deterministic domain.
 */

/** @typedef {import('../../../contracts/api.mjs').Snapshot} Snapshot */
/** @typedef {import('../../../contracts/api.mjs').ActivitySummary} ActivitySummary */

/** @typedef {{observed:boolean,zero:boolean,missed:boolean,intensity:number,count:number}} EnvironmentalChannel */
/** @typedef {{id:string,label:string,hue:number,observed:number,total:number,zeroCount:number,missedCount:number}} DomainSignal */
/** @typedef {{natureBaseline:1,sleep:EnvironmentalChannel,movement:EnvironmentalChannel,hydration:EnvironmentalChannel,nourishment:EnvironmentalChannel,coverage:{observed:number,total:number,ratio:number},domains:DomainSignal[]}} LivingSignals */

const SIGNAL_PATTERNS = {
  sleep: /\b(sleep|rest|nap|bedtime)\b/i,
  movement: /\b(walk|walking|step|steps|run|running|exercise|workout|gym|yoga|cycle|fitness)\b/i,
  hydration: /\b(water|hydrate|hydration|drink|fluids?)\b/i,
  nourishment: /\b(meal|breakfast|lunch|dinner|fruit|fruits|food|nutrition|salad|eat)\b/i
};

/** @param {string} name */
export function stableDomainHue(name) {
  let hash = 0;
  for (const ch of name.trim().toLowerCase()) {
    hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) | 0;
  }
  // Keep hues inside restrained cinematic bands (teal/blue/violet/gold/sage).
  const palette = [164, 198, 224, 266, 38, 142, 318];
  return palette[(hash >>> 0) % palette.length];
}

/** @returns {EnvironmentalChannel} */
function emptyChannel() {
  return { observed: false, zero: false, missed: false, intensity: 0, count: 0 };
}

/** @param {ActivitySummary} activity */
function isObservedValue(activity) {
  return activity.count > 0 && activity.value !== null && activity.value !== '';
}

/** @param {ActivitySummary} activity */
function activityRatio(activity) {
  const { value, target } = activity;
  if (!isObservedValue(activity) || value === 'MISSED_CONFIRMED') return 0;
  if (typeof value === 'number') {
    if (value === 0) return 0;
    if (typeof target === 'number' && target > 0) return Math.max(0, Math.min(1, value / target));
    return 0.72;
  }
  return 0.8;
}

/** @param {ActivitySummary} activity */
function classifyActivity(activity) {
  const haystack = [activity.id, activity.name, activity.aliases || '', activity.dimension]
    .join(' ')
    .trim();
  if (SIGNAL_PATTERNS.sleep.test(haystack)) return 'sleep';
  if (SIGNAL_PATTERNS.movement.test(haystack)) return 'movement';
  if (SIGNAL_PATTERNS.hydration.test(haystack)) return 'hydration';
  if (SIGNAL_PATTERNS.nourishment.test(haystack)) return 'nourishment';
  return null;
}

/** @param {Snapshot|null} snapshot @returns {LivingSignals} */
export function computeLivingSignals(snapshot) {
  const channels = {
    sleep: emptyChannel(),
    movement: emptyChannel(),
    hydration: emptyChannel(),
    nourishment: emptyChannel()
  };
  /** @type {Record<'sleep'|'movement'|'hydration'|'nourishment', number[]>} */
  const samples = { sleep: [], movement: [], hydration: [], nourishment: [] };
  /** @type {Map<string, DomainSignal>} */
  const domains = new Map();

  let total = 0;
  let observed = 0;

  for (const activity of snapshot?.activities || []) {
    total++;
    const hasRecord = isObservedValue(activity);
    const isZero = hasRecord && activity.value === 0;
    const isMissed = hasRecord && activity.value === 'MISSED_CONFIRMED';
    if (hasRecord) observed++;

    const label = activity.dimension.trim() || 'Observations';
    const key = label.toLowerCase();
    const dom = domains.get(key) || {
      id: key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'observations',
      label,
      hue: stableDomainHue(label),
      observed: 0,
      total: 0,
      zeroCount: 0,
      missedCount: 0
    };
    dom.total++;
    if (hasRecord) dom.observed++;
    if (isZero) dom.zeroCount++;
    if (isMissed) dom.missedCount++;
    domains.set(key, dom);

    const channelName = classifyActivity(activity);
    if (!channelName) continue;
    const ch = channels[channelName];
    if (hasRecord) {
      ch.observed = true;
      ch.count += activity.count;
      if (isZero) ch.zero = true;
      if (isMissed) ch.missed = true;
      if (!isMissed) samples[channelName].push(activityRatio(activity));
    }
  }

  for (const name of /** @type {const} */ (['sleep', 'movement', 'hydration', 'nourishment'])) {
    const list = samples[name];
    channels[name].intensity = list.length
      ? list.reduce((sum, v) => sum + v, 0) / list.length
      : 0;
  }

  return {
    natureBaseline: 1,
    sleep: channels.sleep,
    movement: channels.movement,
    hydration: channels.hydration,
    nourishment: channels.nourishment,
    coverage: {
      observed,
      total,
      ratio: total > 0 ? observed / total : 0
    },
    domains: Array.from(domains.values()).sort((a, b) => a.label.localeCompare(b.label))
  };
}
