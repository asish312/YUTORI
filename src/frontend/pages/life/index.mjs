import { paginate, el, button } from '../../shared/ui/index.mjs';
import { taskContext, formatDay } from '../../shared/presentation/index.mjs';
/** @param {import('../../../contracts/api.mjs').Snapshot} snapshot @param {()=>void} add @param {(id:string,status:'OPEN'|'COMPLETED',revision:string)=>void} toggle */
export function lifePage(snapshot, add, toggle) {
  const page = el('div', '', 'page'),
    header = el('section', '', 'panel page-intro');
  header.append(el('span', 'LIFE DESK', 'eyebrow'), el('h1', 'Your commitments'));
  const create = button('New commitment', add, 'primary');
  create.disabled = !snapshot.writesEnabled || !snapshot.tasksEnabled;
  header.append(create);
  page.append(header);
  const due = snapshot.tasks.filter((t) => t.status === 'OPEN' && t.date && t.date <= snapshot.day),
    later = snapshot.tasks.filter((t) => t.status === 'OPEN' && (!t.date || t.date > snapshot.day)),
    completed = snapshot.tasks.filter((t) => t.status === 'COMPLETED'),
    other = snapshot.tasks.filter((t) => !['OPEN', 'COMPLETED'].includes(t.status));
  const overdue = due.filter((t) => t.date < snapshot.day);
  const current = due.filter((t) => t.date === snapshot.day);
  for (const rows of [overdue, current, later])
    rows.sort(
      (a, b) =>
        (a.priority || 'P9').localeCompare(b.priority || 'P9', undefined, { numeric: true }) ||
        (a.date || '9999').localeCompare(b.date || '9999')
    );
  const first = overdue.shift() || current.shift();
  if (first) {
    const focus = el('div', '', 'desk-focus');
    focus.append(
      el(
        'small',
        (first.date < snapshot.day ? 'Earlier' : 'Next up') +
          ' · ' +
          formatDay(first.date, { month: 'short', day: 'numeric' }) +
          (first.priority ? ' · ' + first.priority : ''),
        'eyebrow'
      ),
      el('h2', first.title)
    );
    if (first.notes) focus.append(el('p', first.notes, 'sub'));
    const context = taskContext(first, snapshot.today);
    if (context) focus.append(el('p', context, 'task-size'));
    const done = button('Complete', () => toggle(first.id, 'COMPLETED', first.revision));
    done.disabled = !snapshot.writesEnabled || !snapshot.tasksEnabled;
    focus.append(done);
    header.append(focus);
  } else if (!snapshot.tasks.length)
    header.append(el('p', 'Nothing planned yet. Add a commitment when you’re ready.', 'sub'));
  const groups = [
    { title: 'Earlier', rows: overdue },
    {
      title: 'Due on ' + formatDay(snapshot.day, { month: 'short', day: 'numeric' }),
      rows: current
    },
    { title: 'Upcoming & backlog', rows: later },
    { title: 'Completed in scope', rows: completed },
    { title: 'Other statuses', rows: other }
  ];
  const totalOpen = overdue.length + current.length + later.length + (first ? 1 : 0);
  const doneRatio = Math.round(
    (completed.length / Math.max(1, completed.length + totalOpen)) * 100
  );
  const bar = el('div', '', 'desk-progress');
  const fill = el('i');
  fill.style.width = doneRatio + '%';
  bar.append(fill);
  header.append(bar);
  const grid = el('div', '', 'desk-grid');
  for (const group of groups) {
    if (!group.rows.length) continue;
    const panel = el('details', '', 'panel daily-detail');
    panel.append(el('summary', group.title + ' · ' + group.rows.length));
    for (const t of group.rows) {
      const row = el('div', '', 'record task'),
        info = el('div', '', 'task-info');
      info.append(
        el('strong', t.title),
        el(
          'small',
          (t.date
            ? formatDay(t.date, { month: 'short', day: 'numeric', year: 'numeric' })
            : 'Backlog') + (t.priority ? ' · ' + t.priority : '')
        )
      );
      const context = taskContext(t, snapshot.today);
      if (context) info.append(el('small', context));
      if (t.notes) {
        const note = el('details');
        note.append(el('summary', 'Notes'), el('p', t.notes));
        info.append(note);
      }
      row.append(info);
      if (t.status === 'OPEN' || t.status === 'COMPLETED') {
        const next = t.status === 'OPEN' ? 'COMPLETED' : 'OPEN';
        const action = button(next === 'OPEN' ? 'Reopen' : 'Complete', () =>
          toggle(t.id, next, t.revision)
        );
        action.disabled = !snapshot.writesEnabled || !snapshot.tasksEnabled;
        row.append(action);
      } else row.append(el('small', t.status));
      panel.append(row);
    }

    paginate(panel, ':scope > .task', 4, 'Commitments');
    grid.append(panel);
  }
  page.append(grid);
  return page;
}
