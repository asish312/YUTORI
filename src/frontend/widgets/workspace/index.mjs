import { activityGlyph, paginate, el, button, field, glyph } from '../../shared/ui/index.mjs';
import { searchRank, formatValue, unitLabel, formatDay } from '../../shared/presentation/index.mjs';
/** @typedef {import('../../../contracts/api.mjs').Snapshot} Snapshot */

/** A deliberately narrow grammar. Only prefill when an explicit label and unit agree.
 * @param {string} query @param {Snapshot['activities']} activities */
export function localDraft(query, activities) {
  const match = /^(.+?)\s+([+-]?\d+(?:\.\d+)?)(?:\s*([^\d]+))?$/u.exec(query.trim().toLowerCase());
  if (!match) return null;
  const [, name, raw, unit = ''] = match;
  const value = Number(raw);
  const candidates = activities.filter((a) => {
    if (a.type !== 'NUMBER' || value < a.minimum || value > a.maximum || !Number.isFinite(value))
      return false;
    const labels = [a.name, ...a.aliases.split(/[,;|\n]/)].map((s) => s.trim().toLowerCase());
    const units = [a.unit, unitLabel(a.unit)].map((s) => s.toLowerCase());
    return labels.includes(name.trim()) && (!unit || units.includes(unit.trim()));
  });
  return candidates.length === 1 ? { activity: candidates[0], value } : null;
}

/** @param {Snapshot} snapshot @param {Array<{id:string,label:string}>} routes @param {(id:string,activity?:string)=>void} navigate @param {(id:string,initial?:number)=>void} capture @param {(initial?:string)=>void} ask @param {()=>void} task @param {boolean} [adding] */
export function workspace(snapshot, routes, navigate, capture, ask, task, adding = false) {
  const root = el('div', '', 'workspace'),
    search = el('input'),
    results = el('div', '', 'results'),
    draft = button('', () => ask(search.value.trim()), 'draft-link');
  root.classList.toggle('quick-list', adding);
  const eligible = snapshot.writesEnabled && snapshot.day <= snapshot.today;
  draft.hidden = !snapshot.ai || !eligible;
  search.type = 'search';
  search.maxLength = 1000;
  search.autocomplete = 'off';
  const activities = eligible
    ? snapshot.activities.slice().sort((a, b) => Number(b.quick) - Number(a.quick))
    : [];
  const example = activities.find((a) => a.type === 'NUMBER' && a.minimum <= 20 && a.maximum >= 20);
  search.placeholder = adding
    ? 'Find an activity'
    : example
      ? 'Try “' + example.name + ' ' + formatValue(20, example.unit) + '”'
      : 'Search by name…';
  if (adding) search.setAttribute('aria-label', 'Find an activity');
  const entries = [
    ...activities.map((a) => ({
      label: a.name,
      kind: a.type === 'TEXT' ? 'Write entry' : 'Log · ' + formatValue(a.value, a.unit),
      aliases: a.aliases + ' ' + a.dimension,
      action: () => capture(a.id),
      icon: activityGlyph(a.name, a.type)
    })),
    ...(adding
      ? []
      : snapshot.events.map((e) => {
          const def = snapshot.activities.find((a) => a.id === e.activity);
          const name = def?.name || e.activity;
          const summary =
            def?.type === 'TEXT'
              ? String(e.value).slice(0, 72)
              : name + ' · ' + formatValue(e.value, e.unit);
          return {
            label: summary,
            kind: 'Recorded · ' + formatDay(snapshot.day, { month: 'short', day: 'numeric' }),
            aliases: name + ' ' + String(e.value) + ' ' + e.source + ' log record',
            icon: def?.type === 'TEXT' ? 'book' : 'pulse',
            action: () =>
              def?.type === 'TEXT' ? navigate('journal') : navigate('rhythm', e.activity)
          };
        })),
    ...(adding
      ? []
      : snapshot.activities
          .filter((a) => a.type === 'NUMBER')
          .map((a) => ({
            label: a.name,
            kind: 'View history',
            aliases: a.aliases + ' ' + a.dimension + ' history',
            icon: 'chart',
            action: () => navigate('rhythm', a.id)
          }))),
    ...(adding
      ? []
      : routes.map((r) => ({
          label: r.label,
          kind: 'Open page',
          aliases: '',
          action: () => navigate(r.id),
          icon: 'arrow'
        }))),
    ...(adding
      ? []
      : snapshot.tasks
          .filter((t) => t.status === 'OPEN')
          .map((t) => ({
            label: t.title,
            kind:
              'Life Desk' +
              (t.date ? ' · ' + formatDay(t.date, { month: 'short', day: 'numeric' }) : ''),
            aliases: '',
            icon: 'tasks',
            action: () => navigate('life')
          })))
  ];
  /** @param {string} label @param {string} detail @param {string} icon @param {()=>void} action */
  function add(label, detail, icon, action) {
    const row = button('', action, 'result');
    row.dataset.glyph = icon;
    row.append(glyph(icon), el('span', label), el('small', detail));
    results.append(row);
  }
  const update = () => {
    const term = search.value.trim();
    results.scrollTop = 0;
    results.replaceChildren();
    const proposal = localDraft(term, activities);
    if (proposal) {
      const { activity, value } = proposal;
      add(activity.name + ' · ' + formatValue(value, activity.unit), 'Review & save', 'pulse', () =>
        capture(activity.id, value)
      );
    }
    if (
      snapshot.tasksEnabled &&
      snapshot.writesEnabled &&
      (!adding || term) &&
      (!term || 'new commitment'.includes(term.toLowerCase()))
    )
      add('New commitment', 'Choose a date', 'tasks', task);
    const items = entries
      .map((item) => ({ ...item, rank: searchRank(term, item.label, item.aliases) }))
      .filter((item) => item.rank)
      .sort((a, b) => b.rank - a.rank);
    for (const item of items) add(item.label, item.kind, item.icon, item.action);
    if (adding && !term && snapshot.tasksEnabled && snapshot.writesEnabled)
      add('New commitment', '', 'tasks', task);
    paginate(results, '.result', innerHeight < 730 ? 4 : 6, 'Search results');
    if (!results.childElementCount)
      results.append(
        el(
          'p',
          eligible
            ? 'Try an activity name or an entry like the example above.'
            : 'Try the name of a page or a tracked activity.',
          'sub'
        )
      );
    if (adding) draft.hidden = !snapshot.ai || !eligible || !term;
    draft.replaceChildren(
      el(
        'strong',
        term ? '✦ Ask AI about “' + term.slice(0, 48) + '”' : '✦ Ask AI or describe your day'
      ),
      el(
        'small',
        term
          ? 'Prepare a draft from your words. Review it before saving.'
          : 'Describe a record or commitment. Nothing is saved without your approval.'
      )
    );
  };
  search.addEventListener('input', update);
  search.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      const first = results.querySelector('button');
      if (e.key === 'ArrowDown') first?.focus();
      else first?.click();
    }
  });
  results.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const buttons = Array.from(results.querySelectorAll('.result:not([hidden])')).filter(
        (b) => b instanceof HTMLButtonElement
      ),
      index = buttons.findIndex((b) => b === document.activeElement);
    if (index < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && index === 0) search.focus();
    else
      buttons[
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? buttons.length - 1
            : Math.max(0, Math.min(buttons.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1)))
      ]?.focus();
  });
  if (adding) root.append(search);
  else
    root.append(
      field('Deterministic search (records, habits, commitments, pages)', search),
      el(
        'small',
        formatDay(snapshot.day, { dateStyle: 'medium' }) +
          ' · Exact matches above · ✦ Ask AI below for deeper questions.'
      )
    );
  root.append(results, draft);
  update();
  return root;
}
