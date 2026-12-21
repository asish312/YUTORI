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

  const html = document.documentElement;
  const stage = el('div', '', 'canopy-art');
  const menu = el('div', '', 'garden-menu');
  const nav = el('div', '', 'garden-nav');
  const dock = el('div', '', 'garden-dock');
  const choices = el('details', '', 'garden-arc');
  const actions = el('details', '', 'garden-tasks');
  const active = snapshot.activities.filter((a) => a.count || applicable(a, snapshot.day));
  const count = active.filter((a) => a.count && a.value !== null).length;
  const writable = snapshot.writesEnabled && snapshot.day <= snapshot.today;
  const canAdd =
    snapshot.writesEnabled &&
    (snapshot.tasksEnabled || (writable && snapshot.activities.length > 0));
  const add = () => document.dispatchEvent(new Event('quickcapture'));
  const goals = () => {
    reveal();
    root.dispatchEvent(new Event('goal-map', { bubbles: true }));
  };
  const today = () => {
    reveal();
    const section = root.closest('.today-grid')?.querySelector('.daily-observations');
    if (section instanceof HTMLDetailsElement) {
      section.open = true;
      section.scrollIntoView({ block: 'start' });
      section.querySelector('summary')?.focus({ preventScroll: true });
    }
  };
  /** @param {string} label @param {string} icon @param {()=>void} act */
  function action(label, icon, act) {
    const b = button(label, act);
    b.prepend(glyph(icon));
    return b;
  }
  const view = livingTree(canvas, stage, count);
  function rest() {
    html.removeAttribute('data-revealed');
    actions.open = choices.open = false;
    view(-1);
  }
  function reveal() {
    html.setAttribute('data-revealed', '');
  }
  root.addEventListener('rest', rest);
  /** @param {number} i */
  function sky(i) {
    html.removeAttribute('data-revealed');
    view(i);
    canvas.focus({ preventScroll: true });
  }
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Open navigation');
  canvas.removeAttribute('aria-hidden');
  canvas.setAttribute('role', 'button');
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      view(-1);
      reveal();
      nav.querySelector('button')?.focus();
    }
  });
  root.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || event.target.closest('.garden-menu')) return;
    if (root.hasAttribute('data-sky-open')) {
      if (event.clientX > innerWidth * 0.5) canvas.dispatchEvent(new Event('vision-next'));
      else rest();
    } else if (html.hasAttribute('data-revealed')) rest();
    else if (!event.target.closest('.place')) reveal();
  });
  nav.append(
    action('Life Desk', 'tasks', desk),
    action('Observatory', 'chart', patterns),
    action('Journal', 'book', journal)
  );
  const plus = action('Capture', 'weave', add);
  plus.disabled = !canAdd;
  dock.append(
    plus,
    action('Today', 'sun', today),
    action('Week', 'calendar', week),
    action('Goals', 'orbit', goals)
  );
  choices.append(el('summary', 'Records · ' + count + ' of ' + active.length));
  for (const g of groups) {
    const row = button(g.label, () =>
      root.dispatchEvent(new CustomEvent('inspect-domain', { bubbles: true, detail: g.label }))
    );
    row.append(el('small', g.detail));
    choices.append(row);
  }
  choices.append(
    button('All records', () =>
      root.dispatchEvent(new CustomEvent('inspect-domain', { bubbles: true, detail: '' }))
    )
  );
  actions.append(el('summary', 'Quick actions'));
  for (const a of active.filter((a) => a.quick)) {
    const row = button(a.name, () => capture(a.id));
    row.disabled = !writable;
    actions.append(row);
  }
  for (const task of snapshot.tasks.filter(
    (t) => snapshot.tasksEnabled && t.status === 'OPEN' && (!t.date || t.date <= snapshot.day)
  )) {
    const row = button('Complete · ' + task.title, () => complete(task.id, task.revision));
    row.disabled = !snapshot.writesEnabled;
    actions.append(row);
  }
  const visions = el('div', '', 'garden-visions');
  for (const [i, name] of ['Blue spiral', 'Solar halo', 'Confluence'].entries())
    visions.append(button(name, () => sky(i)));
  menu.append(nav, dock, visions, choices);
  if (actions.childElementCount > 1) menu.append(actions);
  root.append(stage, canvas, menu);
  /** @param {string} name @param {string} label @param {()=>void} fn */
  function place(name, label, fn) {
    const b = button('', fn, 'place ' + name);
    b.setAttribute('aria-label', label);
    b.addEventListener('click', (e) => e.stopPropagation());
    root.append(b);
    return b;
  }
  place('trunk', 'Open journal', journal);
  place('dawn', 'Today’s activities', today);
  place('water', 'Life patterns', patterns);
  place('stars', 'Life domains', goals);
  place('flower', 'Quick capture', add).disabled = !canAdd;
  place('sky-door', 'Celestial scenes', () => sky(0));
  return root;
}
