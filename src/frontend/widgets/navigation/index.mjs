import { el, button, glyph } from '../../shared/ui/index.mjs';
import { shiftDay, formatDay } from '../../shared/presentation/index.mjs';
export const destinations = [
  { id: 'today', label: 'Today', icon: 'sun', hint: 'Your living sanctuary' },
  { id: 'journey', label: 'Journey', icon: 'compass', hint: 'Roadmap & impact' },
  { id: 'life', label: 'Life Desk', icon: 'tasks', hint: 'Commitments' },
  { id: 'rhythm', label: 'Patterns', icon: 'chart', hint: 'Trends & evidence' },
  { id: 'journal', label: 'Journal', icon: 'book', hint: 'Listening presence' },
  { id: 'settings', label: 'Settings', icon: 'settings', hint: 'Your preferences' }
];
/** @param {HTMLElement} nav @param {string} active @param {boolean} busy @param {(id:string)=>void} navigate */
export function renderNav(nav, active, busy, navigate) {
  const dockItems = destinations.filter((item) => item.id !== 'settings');
  nav.replaceChildren(
    ...dockItems.map((item) => {
      const b = button('', () => navigate(item.id), 'nav-link');
      b.append(glyph(item.icon), el('span', item.label));
      b.disabled = busy;
      b.setAttribute('aria-current', item.id === active ? 'page' : 'false');
      b.title = item.hint;
      b.setAttribute('aria-label', item.label);
      return b;
    })
  );
}
/** @param {string} selected @param {string} today @param {boolean} ready @param {(date:string)=>void} select */
export function dateRibbon(selected, today, ready, select) {
  const root = el('div', '', 'date-ribbon');
  root.setAttribute('aria-label', 'Browse dates');
  for (let i = -3; i <= 3; i++) {
    const day = shiftDay(selected, i),
      b = button('', () => select(day), 'date-pill');
    b.append(el('small', formatDay(day, { weekday: 'short' })), el('strong', day.slice(-2)));
    b.setAttribute('aria-label', formatDay(day, { dateStyle: 'full' }));
    b.setAttribute('aria-pressed', String(i === 0));
    b.disabled = !ready;
    if (day === today) b.dataset.today = 'true';
    root.append(b);
  }
  return root;
}
