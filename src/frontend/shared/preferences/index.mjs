/** @typedef {{sky:'natural'|'cinematic', water:boolean,organic:boolean,particles:'off'|'soft'|'full',quality:'auto'|'economy'|'high',location:{latitude:number,longitude:number}|null,theme:'auto'|'obsidian'|'moonstone',warp:boolean,motion:boolean,companion:boolean,compactNav:boolean,priority:'balanced'|'commitments'|'rhythm'|'off'}} Preferences */
/** @param {unknown} raw @returns {Preferences} */
export function normalizePreferences(raw) {
  const p = raw && typeof raw === 'object' ? /** @type {Record<string,unknown>} */ (raw) : {};
  const location = /** @type {Record<string,unknown>|undefined} */ (p.location);
  const { latitude, longitude } = location || {};
  return {
    sky: p.sky === 'natural' ? 'natural' : 'cinematic',
    water: p.water !== false,
    organic: p.organic !== false,
    particles: p.particles === 'off' || p.particles === 'soft' ? p.particles : 'full',
    quality: p.quality === 'economy' || p.quality === 'high' ? p.quality : 'auto',
    location:
      typeof latitude === 'number' &&
      Math.abs(latitude) <= 90 &&
      typeof longitude === 'number' &&
      Math.abs(longitude) <= 180
        ? { latitude: Math.round(latitude), longitude: Math.round(longitude) }
        : null,
    theme: p.theme === 'moonstone' || p.theme === 'obsidian' ? p.theme : 'auto',
    warp: p.warp === true,
    motion: p.motion !== false,
    companion: p.companion === true,
    compactNav: p.compactNav !== false,
    priority:
      p.priority === 'commitments' || p.priority === 'rhythm' || p.priority === 'off'
        ? p.priority
        : 'balanced'
  };
}
