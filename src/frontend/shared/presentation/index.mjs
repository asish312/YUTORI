/** Calendar arithmetic uses the selected ISO date, not device clock offsets. */
/** @param {string} day @param {number} offset */
export function shiftDay(day, offset) {
  return new Date(Date.parse(day + 'T00:00:00Z') + offset * 86400000).toISOString().slice(0, 10);
}
/** @param {string} day @param {Intl.DateTimeFormatOptions} options */
export function formatDay(day, options) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(
    new Date(day + 'T12:00:00Z')
  );
}
/** @param {string} unit */
export function unitLabel(unit) {
  return (
    {
      MINUTES: 'min',
      HOURS: 'hr',
      LITRES: 'L',
      STEPS: 'steps',
      KG: 'kg',
      COMPLETION: '',
      TEXT: '',
      STATUS: ''
    }[/** @type {'MINUTES'|'HOURS'|'LITRES'|'STEPS'|'KG'|'COMPLETION'|'TEXT'|'STATUS'} */ (unit)] ??
    unit
  );
}
/** @param {string|number|null} value @param {string} unit */
export function formatValue(value, unit) {
  if (value === null || value === '') return 'Not recorded';
  if (value === 'COMPLETED') return 'Completed';
  if (value === 'MISSED_CONFIRMED') return 'Confirmed missed';
  if (typeof value !== 'number') return value;
  return (
    value.toLocaleString(undefined, { maximumFractionDigits: 2 }) +
    (unitLabel(unit) ? ' ' + unitLabel(unit) : '')
  );
}
/** @param {import('../../../contracts/api.mjs').Snapshot['activities'][number]} activity @param {string} day */
export function applicable(activity, day) {
  return (
    !activity.days ||
    activity.days
      .split(',')
      .map((x) => x.trim())
      .includes(String(new Date(day + 'T12:00:00Z').getUTCDay() || 7))
  );
}
/** @param {import('../../../contracts/api.mjs').Snapshot} snapshot */
export function coverage(snapshot) {
  const configured = snapshot.activities.filter((a) => applicable(a, snapshot.day));
  const observed = configured.filter((a) => a.value !== null && a.value !== '');
  return {
    configured: configured.length,
    observed: observed.length,
    ratio: configured.length ? observed.length / configured.length : 0
  };
}
/** @param {string} term @param {string} label @param {string} [aliases] */
export function searchRank(term, label, aliases = '') {
  const query = term.trim().toLowerCase(),
    name = label.toLowerCase(),
    extra = aliases.toLowerCase();
  if (!query) return 1;
  if (name === query) return 5;
  if (name.startsWith(query)) return 4;
  if (name.includes(query)) return 3;
  if (extra.includes(query)) return 2;
  return 0;
}

/** @param {import('../../../contracts/api.mjs').Snapshot['tasks'][number]} task @param {string} today */
export function taskContext(task, today) {
  const parts = [];
  const age = (Date.parse(today) - Date.parse(task.createdDay)) / 86400000;
  if (task.status === 'OPEN' && age >= 1)
    parts.push('Open ' + age + (age === 1 ? ' day' : ' days'));
  if (task.carriedFrom) parts.push('Carried from ' + task.carriedFrom);
  if (task.estimatedMinutes !== null) parts.push(task.estimatedMinutes + ' min planned');
  if (task.actualMinutes !== null) parts.push(task.actualMinutes + ' min spent');
  const left = (task.estimatedMinutes ?? 0) - (task.actualMinutes ?? 0);
  if (task.status === 'OPEN' && left > 0)
    parts.push('Try ' + Math.min(10, Math.ceil(left)) + ' min');
  return parts.join(' · ');
}
