import { groveState } from '../../entities/day/index.mjs';
import { paginate, el, button } from '../../shared/ui/index.mjs';
import { formatDay, shiftDay, formatValue } from '../../shared/presentation/index.mjs';
/** @param {import('../../../contracts/api.mjs').Snapshot} snapshot @param {(id:string)=>void} capture @param {import("../../shared/api/index.mjs").Client} client @param {()=>void} ask */
export function journalPage(snapshot, capture, client, ask) {
  const page = el('div', '', 'page journal-min');
  const grove = groveState(snapshot);
  const listener = el('section', '', 'living-listener is-visual');
  const halo = el('div', '', 'listener-halo');
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 120 120');
  svg.setAttribute('class', 'listener-svg');
  svg.setAttribute('aria-hidden', 'true');
  const circleD = 'M60,12 A48,48 0 1,1 59.99,12 Z';
  const track = document.createElementNS(ns, 'path');
  track.setAttribute('d', circleD);
  track.setAttribute('class', 'breath-track');
  const beamA = document.createElementNS(ns, 'path');
  beamA.setAttribute('d', circleD);
  beamA.setAttribute('pathLength', '1');
  beamA.setAttribute('class', 'breath-beam is-cyan');
  beamA.style.strokeDasharray = '0.28 0.72';
  const beamB = document.createElementNS(ns, 'path');
  beamB.setAttribute('d', circleD);
  beamB.setAttribute('pathLength', '1');
  beamB.setAttribute('class', 'breath-beam is-gold');
  beamB.style.strokeDasharray = '0.20 0.80';
  svg.append(track, beamA, beamB);
  halo.append(svg, el('span', '✦'));
  listener.append(
    halo,
    el('h1', 'Reflect'),
    el('span', formatDay(snapshot.day, { month: 'short', day: 'numeric' }), 'eyebrow')
  );
  const activities = snapshot.activities.filter((a) => a.type === 'TEXT');
  const actions = el('div', '', 'journal-actions');
  if (snapshot.ai && snapshot.writesEnabled && snapshot.day <= snapshot.today) {
    actions.append(button('Reflect with AI', ask));
  }
  const guide = el('div', '', 'tree-guide');
  guide.append(el('p', grove.prompt));
  if (activities.length) guide.append(el('small', grove.message, 'sub'));
  if (grove.missed) guide.append(el('small', grove.missed + ' was marked missed.', 'sub'));
  listener.append(guide, actions);
  page.append(listener);
  for (const a of activities) {
    const panel = el('section', '', 'panel');
    panel.append(
      el('h2', a.name),
      el(
        'p',
        a.value === null || a.value === '' ? 'Nothing recorded yet.' : String(a.value),
        'reflection'
      )
    );
    const action = button(
      a.count ? 'Add another reflection' : 'Write reflection',
      () => capture(a.id),
      'primary'
    );
    action.disabled = !snapshot.writesEnabled || snapshot.day > snapshot.today;
    if (activities.length === 1) {
      actions.prepend(action);
      if (!a.count) continue;
    } else panel.append(action);
    const entries = snapshot.events.filter((e) => e.activity === a.id);
    if (entries.length > 1) {
      const memories = el('details', '', 'memories');
      memories.append(el('summary', 'Revisit ' + entries.length + ' entries from this day'));
      for (const entry of entries)
        memories.append(el('blockquote', String(entry.value), 'reflection'));
      paginate(memories, 'blockquote', 3, 'Reflections');
      panel.append(memories);
    }
    page.append(panel);
  }
  if (activities.length && snapshot.day <= snapshot.today) {
    const memory = el('section', '', 'panel memory');
    const dates = el('div', '', 'memory-path');
    const excerpt = el('div');
    excerpt.setAttribute('aria-live', 'polite');
    let revision = 0;
    memory.append(el('h2', 'Look back'), el('p', 'What has changed since then?', 'sub'), dates);
    const when = el('input');
    when.type = 'date';
    when.max = shiftDay(snapshot.day, -1);
    when.setAttribute('aria-label', 'Earlier memory date');
    /** @param {string} day @param {HTMLButtonElement} [read] */
    async function recall(day, read) {
      dates
        .querySelectorAll('button')
        .forEach((b) => b.setAttribute('aria-pressed', String(read === b)));
      when.value = day;
      const id = ++revision;
      excerpt.replaceChildren(el('p', 'Opening memory…'));
      try {
        const past = await client.call('today.get', { day });
        if (!memory.isConnected || revision !== id) return;
        if (past.day !== day) throw Error('Date mismatch');
        excerpt.replaceChildren(el('p', formatDay(day, { dateStyle: 'long' }), 'eyebrow'));
        const text = past.activities.filter(
          (a) => a.type === 'TEXT' && a.value !== null && a.value !== ''
        );
        for (const a of text) {
          excerpt.append(el('h3', a.name));
          const entries = past.events.filter((e) => e.activity === a.id).map((e) => e.value);
          for (const value of entries.length ? entries : [a.value])
            excerpt.append(el('blockquote', String(value), 'reflection'));
        }
        if (!text.length) excerpt.append(el('p', 'No reflection recorded for this date.', 'sub'));
        // Use the two dated snapshots directly. No imputation or extra requests.
        const pairs = el('dl', '', 'memory-pairs');
        for (const then of past.activities) {
          if (then.type !== 'NUMBER' || then.value === null) continue;
          const now = snapshot.activities.find(
            (a) => a.id === then.id && a.type === 'NUMBER' && a.unit === then.unit
          );
          if (!now || now.value === null) continue;
          const pair = el('div');
          pair.append(
            el('dt', now.name),
            el('dd', formatValue(then.value, then.unit) + ' → ' + formatValue(now.value, now.unit))
          );
          pairs.append(pair);
        }
        if (pairs.childElementCount)
          excerpt.append(
            el(
              'small',
              'Recorded on ' +
                formatDay(day, { dateStyle: 'medium' }) +
                ' → ' +
                formatDay(snapshot.day, { dateStyle: 'medium' })
            ),
            pairs
          );
      } catch {
        if (revision === id)
          excerpt.replaceChildren(el('p', 'Could not open this memory. Try again.'));
      }
    }
    when.onchange = () => {
      if (when.value && when.validity.valid) void recall(when.value);
      else {
        revision++;
        excerpt.replaceChildren();
      }
    };
    for (const [label, offset] of /** @type {const} */ ([
      ['One day earlier', -1],
      ['One week earlier', -7],
      ['365 days earlier', -365]
    ])) {
      const read = button(label, () => recall(shiftDay(snapshot.day, offset), read));
      read.setAttribute('aria-pressed', 'false');
      dates.append(read);
    }
    dates.append(when);
    memory.append(excerpt);
    page.append(memory);
  }
  if (!activities.length)
    page.append(
      el(
        'section',
        'No text activity enabled. Configure one in Activity_Config when needed.',
        'panel'
      )
    );
  return page;
}
