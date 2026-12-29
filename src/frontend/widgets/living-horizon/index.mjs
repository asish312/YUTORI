import { mapLivingSignals, pickDomainHue } from './signals.mjs';

/** @param {import('../../../contracts/api.mjs').Snapshot|null} snapshot */
export function computeLivingSignals(snapshot) {
  return mapLivingSignals(snapshot);
}
/** @param {string} name */
export function stableDomainHue(name) {
  return pickDomainHue(name);
}

const rad = Math.PI / 180;
/** Low precision solar and lunar elements around J2000. Local civil time is
 * only used for the display and the fallback meridian. Never pass a record date.
 * @param {Date} now @param {{latitude:number,longitude:number} | null} [location] */
export function horizonClock(now, location = null) {
  const days = now.getTime() / 86400000 - 10957.5;
  const lat = (location?.latitude ?? 0) * rad;
  const lon = location?.longitude ?? -now.getTimezoneOffset() / 4;
  const sidereal = (280.46061837 + 360.98564736629 * days + lon) * rad;
  const tilt = (23.4393 - 0.000000356 * days) * rad;
  /** @param {number} lambda @param {number} beta */
  function position(lambda, beta) {
    const x = Math.cos(beta) * Math.cos(lambda);
    const y = Math.cos(beta) * Math.sin(lambda) * Math.cos(tilt) - Math.sin(beta) * Math.sin(tilt);
    const z = Math.cos(beta) * Math.sin(lambda) * Math.sin(tilt) + Math.sin(beta) * Math.cos(tilt);
    const angle = sidereal - Math.atan2(y, x);
    const elevation =
      Math.asin(Math.sin(lat) * z + Math.cos(lat) * Math.hypot(x, y) * Math.cos(angle)) / rad;
    return { elevation, west: Math.sin(angle), ...local(Math.atan2(y, x), Math.asin(z)) };
  }
  // Observer tangent frame, looking toward the equator. RA and declination in radians.
  /** @param {number} ra @param {number} dec */
  function local(ra, dec) {
    const angle = sidereal - ra,
      along = Math.cos(dec) * Math.cos(angle),
      pole = Math.sin(dec);
    const up = Math.sin(lat) * pole + Math.cos(lat) * along;
    const west = Math.cos(dec) * Math.sin(angle);
    const south = Math.sin(lat) * along - Math.cos(lat) * pole;
    const sign = lat < 0 ? -1 : 1;
    // An inclined, wide-angle projection keeps the horizon level.
    const scale = 1 / Math.max(0.25, 1 + 0.7 * up + 0.64 * south * sign);
    return { x: 0.5 + sign * 0.45 * west * scale, y: 0.75 - 1.09 * up * scale, up };
  }
  const anomaly = (357.529 + 0.98560028 * days) * rad;
  const sunLon =
    (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * rad;
  const sun = position(sunLon, 0);
  const moonLon =
    (218.316 + 13.176396 * days + 6.289 * Math.sin((134.963 + 13.064993 * days) * rad)) * rad;
  const moonLat = 5.128 * rad * Math.sin((93.272 + 13.22935 * days) * rad);
  const moon = position(moonLon, moonLat);
  const elongation = moonLon - sunLon;
  const daylight = Math.min(1, Math.max(0, (sun.elevation + 10) / 32));
  return {
    phase:
      sun.elevation < -9 ? 'night' : sun.elevation > 7 ? 'day' : sun.west > 0 ? 'dusk' : 'dawn',
    daylight: daylight * daylight * (3 - 2 * daylight),
    local,
    position,
    days,
    sunLon,
    sun,
    moon,
    elongation,
    illumination: (1 - Math.cos(elongation) * Math.cos(moonLat)) / 2,
    illustrative: !location,
    label: new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).format(now)
  };
}

/** @typedef {import('../../../contracts/api.mjs').Snapshot} Snapshot */
const colors = ['#a4e6d4', '#e9cb93', '#c4b0f4', '#87c6ed', '#eab0d2', '#a6d79d'];

/** @param {Snapshot|null} snapshot */
export function worldEvidence(snapshot) {
  /** @type {Map<string,{name:string,observed:number,total:number,color:string}>} */
  const groups = new Map();
  for (const activity of snapshot?.activities || []) {
    const name = activity.dimension.trim() || 'Observations';
    const group = groups.get(name) || {
      name,
      observed: 0,
      total: 0,
      color: colors[groups.size % colors.length]
    };
    group.total++;
    if (activity.count > 0 && activity.value !== null) group.observed++;
    groups.set(name, group);
  }
  return Array.from(groups.values());
}
