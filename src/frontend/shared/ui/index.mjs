/** @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag @param {string} [text] @param {string} [className] @returns {HTMLElementTagNameMap[K]} */
export function el(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
/** @param {string} label @param {()=>void} action @param {string} [className] */
export function button(label, action, className = '') {
  const node = el('button', label, className);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}
/** @param {string} title @param {HTMLElement} input */
export function field(title, input) {
  const label = el('label', title, 'field');
  label.append(input);
  return label;
}
/** @param {string} label */
export function submitButton(label) {
  const node = el('button', label, 'primary');
  node.type = 'submit';
  return node;
}
/** @param {unknown} error */
export function friendlyError(error) {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  return (
    {
      INVALID: 'Check the values and try again.',
      UNAUTHORIZED: 'Open the private deployment with the owner account.',
      FORBIDDEN: 'This action is disabled in server settings.',
      CONFLICT: 'The record changed. Refresh before trying again.',
      RATE_LIMITED: 'Rate limit reached. Try again later.',
      UNAVAILABLE: 'Connection unavailable. Retry the same request.',
      INTERNAL: 'The server could not confirm this action. Retry the same request.'
    }[
      /** @type {'INVALID'|'UNAUTHORIZED'|'FORBIDDEN'|'CONFLICT'|'RATE_LIMITED'|'UNAVAILABLE'|'INTERNAL'} */ (
        code
      )
    ] || 'Unable to confirm. Check the connection and try again.'
  );
}
/** @param {string} name */
export function glyph(name) {
  const ns = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '22');
  svg.setAttribute('height', '22');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.65');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const paths = {
    newspaper: 'M5 19V4h16v14q0 3-3 3H5q-3 0-3-3V8h3M9 8h8M9 12h3v4H9zM15 12h3m-3 4h3',
    water: 'M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13ZM8 15q0 3 3 3',
    moon: 'M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12Z',
    steps: 'M13 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0ZM5 12l3-4 5-1 3 5h4M13 7l-3 8 5 2 1 5M10 15l-3 5H3',
    meal: 'M3 12h18a9 9 0 0 1-18 0ZM8 8Q5 6 8 3m4 5q-3-2 0-5m4 5q-3-2 0-5',
    horizon:
      'M2 15H22M5 18H19M9 21H15M6 15a6 6 0 0 1 12 0M12 2V5M3 6l2 2M21 6l-2 2M1 11l2 .5M23 11l-2 .5',
    canopy:
      'M12 22V8m-3 14h6m-3-8L7 10m5 6 6-6M9 17C2 18 0 12 4 9 2 6 6 3 9 4c1-3 6-3 7 0 4-1 6 2 4 5 5 4 1 10-5 8',
    orbit: 'M12 9a3 3 0 1 0 .01 0M21 10a9 9 0 1 1-7-7M20 4a2 2 0 1 0 .01 0',
    weave:
      'M12 1Q13 11 22 12Q13 13 12 23Q11 13 2 12Q11 11 12 1ZM4 2V7M1.5 4.5H6.5M20 17v5m-2.5-2.5h5',
    search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM16 16l6 6',
    calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10H21M8 3v4M16 3v4',
    refresh: 'M20 11a8.5 8.5 0 1 0-1.4 6M20 5v6h-6',
    plus: 'M12 4v16M4 12h16',
    arrow: 'M3 12H21m-7-7 7 7-7 7',
    down: 'M12 3V21m-7-7 7 7 7-7',
    clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
    chevron: 'M5 9l7 7 7-7',
    lotus: 'M12 20Q2 20 2 10Q10 10 12 20ZM12 20Q22 20 22 10Q14 10 12 20ZM7 11Q7 7 12 3Q17 7 17 11',
    compass: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z',
    pulse: 'M2 12H7L10 4L14 20L17 12H22',

    sun: 'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10',
    tasks: 'M9 6h11M9 12h11M9 18h11M3 6l1.5 1.5L7 4M3 12l1.5 1.5L7 10M3 18l1.5 1.5L7 16',
    chart: 'M3 3v18h18M5 16l5-6 4 3 6-7',
    book: 'M3 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H3zM21 4h-6a3 3 0 0 0-3 3m0 14a4 4 0 0 1 4-3h5V4',
    settings:
      'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12m0 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6'
  };
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[/** @type {keyof typeof paths} */ (name)] || paths.sun);
  svg.append(path);
  return svg;
}

/** Page a list without losing item state or re-querying the workbook.
 * @param {HTMLElement} host @param {string} selector @param {number} size @param {string} name */
export function paginate(host, selector, size, name) {
  const rows = Array.from(host.querySelectorAll(selector)).filter(
    (row) => row instanceof HTMLElement
  );
  if (rows.length <= size) return;
  let start = 0;
  const controls = el('div', '', 'pager');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', name);
  const count = el('small');
  count.setAttribute('aria-live', 'polite');
  const prev = button('Previous', () => show(start - size));
  const next = button('Next', () => show(start + size));
  function show(/** @type {number} */ offset) {
    start = offset;
    rows.forEach((row, i) => {
      row.hidden = i < start || i >= start + size;
    });
    prev.disabled = start === 0;
    next.disabled = start + size >= rows.length;
    count.textContent =
      start + 1 + '–' + Math.min(start + size, rows.length) + ' of ' + rows.length;
  }
  controls.append(prev, count, next);
  host.append(controls);
  show(0);
}

/** @param {string} name @param {string} type */
export function activityGlyph(name, type) {
  const id = /newspaper|paper delivery/i.test(name)
    ? 'newspaper'
    : /sleep|night/i.test(name)
      ? 'moon'
      : /water|hydrat/i.test(name)
        ? 'water'
        : /walk|step|workout|exercise|movement/i.test(name)
          ? 'steps'
          : /meal|fruit|lunch|food|dinner/i.test(name)
            ? 'meal'
            : /meditat|breath/i.test(name)
              ? 'lotus'
              : /plant/i.test(name)
                ? 'canopy'
                : type === 'TEXT' || /read/i.test(name)
                  ? 'book'
                  : /morning/i.test(name)
                    ? 'sun'
                    : 'pulse';
  return id;
}
