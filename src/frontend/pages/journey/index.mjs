import { el, button } from '../../shared/ui/index.mjs';
import { coverage } from '../../shared/presentation/index.mjs';

/** Visual-first Journey constellation — 4 glowing nodes, zero walls of text.
 * @param {import('../../../contracts/api.mjs').Snapshot} snapshot
 * @param {(id:string)=>void} navigate
 * @param {(id:string)=>void} capture
 * @param {()=>void} ask */
export function journeyPage(snapshot, navigate, capture, ask) {
  const page = el('div', '', 'page journey-page');
  const progress = coverage(snapshot);
  const openTasks = snapshot.tasks.filter((t) => t.status === 'OPEN');
  const reflections = snapshot.activities.filter((a) => a.type === 'TEXT' && a.count > 0);
  const doneCount =
    (progress.observed > 0 ? 1 : 0) +
    (progress.observed >= 2 ? 1 : 0) +
    (openTasks.length === 0 ? 1 : 0) +
    (reflections.length > 0 ? 1 : 0);

  const hero = el('section', '', 'journey-hero-min');
  const meter = el('div', '', 'journey-meter');
  for (let i = 0; i < 4; i++) meter.append(el('i', '', i < doneCount ? 'is-lit' : ''));
  hero.append(el('h1', 'Journey'), meter);
  page.append(hero);

  const track = el('div', '', 'journey-cards is-visual');
  const chapters = [
    {
      num: '01',
      title: 'Capture',
      state: progress.observed > 0 ? 'done' : 'now',
      metric: progress.observed + ' / ' + progress.configured,
      run: () => capture('')
    },
    {
      num: '02',
      title: 'Patterns',
      state: progress.observed >= 2 ? 'now' : 'next',
      metric: '7 · 30 · 90d',
      run: () => navigate('rhythm')
    },
    {
      num: '03',
      title: 'Life Desk',
      state: openTasks.length > 0 ? 'now' : 'done',
      metric: openTasks.length ? openTasks.length + ' open' : 'Clear',
      run: () => navigate('life')
    },
    {
      num: '04',
      title: 'Reflect',
      state: reflections.length > 0 ? 'done' : 'next',
      metric: snapshot.ai ? '✦ AI' : 'Journal',
      run: () => (snapshot.ai && snapshot.writesEnabled ? ask() : navigate('journal'))
    }
  ];

  for (const ch of chapters) {
    const card = button('', ch.run, 'journey-node is-' + ch.state);
    card.append(
      el('span', ch.num, 'journey-node-orb'),
      el('strong', ch.title, 'journey-node-title'),
      el('small', ch.metric, 'journey-node-metric')
    );
    track.append(card);
  }
  page.append(track);
  return page;
}
