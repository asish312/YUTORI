/** @typedef {{opening:'full'|'classic'|'quick'|'short'|'skip',mandala:boolean,wings:string[],sky:'natural'|'cinematic', water:boolean,organic:boolean,particles:'off'|'soft'|'full',quality:'auto'|'economy'|'high',location:{latitude:number,longitude:number}|null,theme:'auto'|'obsidian'|'moonstone',warp:boolean,motion:boolean,companion:boolean,compactNav:boolean,priority:'balanced'|'commitments'|'rhythm'|'off'}} Preferences */
/** @param {unknown} raw @returns {Preferences} */
export function normalizePreferences(raw) {
  const p = raw && typeof raw === 'object' ? /** @type {Record<string,unknown>} */ (raw) : {};
  const location = /** @type {Record<string,unknown>|undefined} */ (p.location);
  const { latitude, longitude } = location || {};
  return {
    opening:
      p.opening === 'short' ||
      p.opening === 'skip' ||
      p.opening === 'classic' ||
      p.opening === 'quick'
        ? p.opening
        : 'full',
    mandala: p.mandala !== false,
    wings: ['#64dfff', '#ed93ff', '#ffb14c'].map((base, i) => {
      const color = Array.isArray(p.wings) ? p.wings[i] : null;
      return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : base;
    }),
    sky: p.sky === 'cinematic' ? 'cinematic' : 'natural',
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
