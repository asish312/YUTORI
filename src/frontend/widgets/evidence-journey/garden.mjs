import { el, button, glyph } from '../../shared/ui/index.mjs';
import { livingTree } from './willow.mjs';
import { applicable } from '../../shared/presentation/index.mjs';

/** @param {import('../../../contracts/api.mjs').Snapshot} snapshot
 * @param {{label:string,hue:number,detail:string,weight:number}[]} groups
 * @param {()=>void} desk @param {()=>void} patterns @param {()=>void} journal
 * @param {(id:string)=>void} capture @param {(id:string,revision:string)=>void} complete @param {()=>void} week */
export function gardenHome(snapshot, groups, desk, patterns, journal, capture, complete, week) {
  const root = el('section', '', 'garden');
  const canvas = el('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  root.append(el('div', '', 'horizon-art'), el('div', '', 'portrait-art'), canvas);
  const nav = el('div', '', 'garden-nav');
  /** @param {string} label @param {string} icon @param {()=>void} act */
  function action(label, icon, act) {
    const b = button(label, act);
    b.prepend(glyph(icon));
    b.setAttribute('aria-label', label);
    b.title = label;
    return b;
  }
  const goals = () => root.dispatchEvent(new Event('goal-map', { bubbles: true }));
  nav.append(
    action('Life Desk', 'tasks', desk),
    action('Observatory', 'chart', patterns),
    action('Journal', 'book', journal)
  );
  const tree = action('Open journal', 'canopy', journal);
  tree.className = 'tree-door';
  const arc = el('div', '', 'garden-arc');
  const ns = 'http://www.w3.org/2000/svg';
  const threads = document.createElementNS(ns, 'svg');
  threads.setAttribute('aria-hidden', 'true');
  threads.setAttribute('viewBox', '0 0 100 100');
  threads.setAttribute('preserveAspectRatio', 'none');
  arc.append(threads);
  let start = 0;
  function renderDomains() {
    arc.querySelectorAll('.pearl:not(.core)').forEach((node) => node.remove());
    threads.replaceChildren();
    const visible = groups.slice(start, start + 7);
    visible.forEach((g, i) => {
      const a =
        (i - (visible.length - 1) / 2) * Math.min(0.65, 3.65 / Math.max(1, visible.length - 1));
      const b = button(
        '',
        () =>
          root.dispatchEvent(new CustomEvent('inspect-domain', { bubbles: true, detail: g.label })),
        'pearl'
      );
      const x = 50 + 42 * Math.sin(a),
        y = 77 - 61 * Math.cos(a);
      b.style.left = x + '%';
      b.style.top = y + '%';
      // Each recorded group sends a pulse along its own stem.
      const stem = document.createElementNS(ns, 'path');
      stem.setAttribute(
        'd',
        'M' +
          x +
          ' ' +
          y +
          ' C' +
          (x + 12 * Math.cos(a)) +
          ' ' +
          (y + 30) +
          ' ' +
          (48 - 16 * Math.sin(a)) +
          ' 53 50 83'
      );
      stem.setAttribute('stroke', 'hsl(' + g.hue + ' 96% 76%)');
      stem.setAttribute('pathLength', '100');
      threads.append(stem);
      if (g.weight > 0) {
        const signal = stem.cloneNode();
        if (signal instanceof SVGElement) {
          signal.style.animationDuration = 8 - 4 * g.weight + 's';
          signal.classList.add('signal');
          threads.append(signal);
        }
      }
      b.style.setProperty('--tone', String(g.hue));
      b.title = g.label + ' · ' + g.detail;
      b.setAttribute('aria-label', b.title);
      b.append(
        glyph(['lotus', 'sun', 'book', 'weave', 'canopy', 'orbit', 'pulse'][i]),
        el('span', g.label)
      );
      arc.append(b);
    });
  }
  renderDomains();
  if (groups.length > 7)
    arc.append(
      button(
        'More domains',
        () => {
          start = start + 7 >= groups.length ? 0 : start + 7;
          renderDomains();
          const first = arc.querySelector('.pearl:not(.core)');
          if (first instanceof HTMLElement) first.focus();
        },
        'next-domains'
      )
    );
  const core = action('Life domains', 'lotus', goals);
  core.className = 'pearl core';
  arc.append(core);
  const side = el('aside', '', 'garden-side');
  const flow = el('div', '', 'garden-flow');
  flow.append(
    action(snapshot.today === snapshot.day ? 'Today’s flow' : snapshot.day, 'tasks', desk)
  );
  const tasks = snapshot.tasksEnabled
    ? snapshot.tasks.filter((t) => t.status === 'OPEN' && (!t.date || t.date <= snapshot.day))
    : [];
  for (const task of tasks.slice(0, 3)) {
    const row = button('◯  ' + task.title, () => complete(task.id, task.revision));
    row.disabled = !snapshot.writesEnabled;
    row.title = 'Complete ' + task.title;
    row.setAttribute('aria-label', row.title);
    flow.append(row);
  }
  const active = snapshot.activities.filter((a) => a.count || applicable(a, snapshot.day));
  const count = active.filter((a) => a.count && a.value !== null).length;
  const writable = snapshot.writesEnabled && snapshot.day <= snapshot.today;
  if (!tasks.length) {
    for (const a of active.filter((a) => !a.count).slice(0, 3)) {
      const row = button('＋  ' + a.name, () => capture(a.id));
      row.disabled = !writable;
      flow.append(row);
    }
    if (flow.childElementCount === 1) flow.append(button('Open Life Desk', desk));
  }
  const pulse = action('Activity recorded', 'pulse', patterns);
  const ring = el('strong', count + ' / ' + active.length);
  ring.style.setProperty('--fill', (360 * count) / Math.max(1, active.length) + 'deg');
  pulse.append(ring);
  side.append(flow, pulse);
  const dock = el('div', '', 'garden-dock');
  const add = action('Capture', 'weave', () => document.dispatchEvent(new Event('quickcapture')));
  add.disabled =
    !snapshot.writesEnabled ||
    (!snapshot.tasksEnabled && (!writable || !snapshot.activities.length));
  dock.append(add);
  for (const a of active.filter((a) => a.quick).slice(0, 4)) {
    const b = button(a.name, () => capture(a.id));
    b.disabled = !writable;
    dock.append(b);
  }
  dock.append(action('Week', 'calendar', week), action('Goals', 'orbit', goals));
  root.append(nav, tree, arc, side, dock);
  livingTree(canvas, count);
  return root;
}
