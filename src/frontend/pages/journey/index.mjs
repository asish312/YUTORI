import { el, button } from '../../shared/ui/index.mjs';
import { coverage } from '../../shared/presentation/index.mjs';

/** Dedicated story-driven Journey Roadmap page — shows new & returning users exactly where they
 * are, the deterministic truth behind their progress, and the real impact of each step.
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

  const hero = el('section', '', 'panel page-intro journey-hero');
  hero.append(
    el('span', 'YOUR JOURNEY · ' + doneCount + ' OF 4 CHAPTERS LIT', 'eyebrow'),
    el('h1', 'One quiet loop that compounds.'),
    el(
      'p',
      'YUTORI is built so honest daily evidence drives real self-awareness — never scores, never guilt. Follow the four chapters below at your own pace.',
      'hero-copy'
    )
  );
  page.append(hero);

  const track = el('div', '', 'journey-cards');
  const chapters = [
    {
      num: '01',
      title: 'Capture truth',
      state: progress.observed > 0 ? 'done' : 'now',
      badge: progress.observed > 0 ? 'Lit today' : 'Start here',
      metric: progress.observed + ' / ' + progress.configured + ' recorded today',
      why: 'What gets honestly recorded — even a small 5-minute rep — lights the lotus and gives your future self real evidence instead of guesswork.',
      cta: 'Capture a moment',
      run: () => capture('')
    },
    {
      num: '02',
      title: 'See real patterns',
      state: progress.observed >= 2 ? 'now' : 'next',
      badge: progress.observed >= 2 ? 'Ready to explore' : 'Unlocks with logs',
      metric: '7, 30 & 90-day comparisons',
      why: 'Spot which habits actually lift your energy and focus. No synthetic scores — only your own baselines and honest gaps.',
      cta: 'Open Life Patterns',
      run: () => navigate('rhythm')
    },
    {
      num: '03',
      title: 'Protect what matters',
      state: openTasks.length > 0 ? 'now' : 'done',
      badge: openTasks.length > 0 ? openTasks.length + ' open' : 'All clear',
      metric: openTasks.length + ' open commitment' + (openTasks.length === 1 ? '' : 's'),
      why: 'Turn insight into action without clutter. Life Desk holds only the commitments you actively choose to carry forward.',
      cta: 'Open Life Desk',
      run: () => navigate('life')
    },
    {
      num: '04',
      title: 'Reflect & let AI push you',
      state: reflections.length > 0 ? 'done' : 'next',
      badge: reflections.length > 0 ? 'Active today' : 'Next frontier',
      metric: snapshot.ai ? 'AI Coach active' : 'Deterministic mode',
      why: 'Describe your day naturally in Journal. The living presence listens, drafts records for your approval, spots blind spots, and proposes one stretch challenge.',
      cta: snapshot.ai && snapshot.writesEnabled ? 'Talk to Journal' : 'Open Journal',
      run: () => (snapshot.ai && snapshot.writesEnabled ? ask() : navigate('journal'))
    }
  ];

  for (const ch of chapters) {
    const card = el('article', '', 'panel journey-card is-' + ch.state);
    const head = el('div', '', 'journey-card-head');
    head.append(el('span', ch.num, 'journey-num'), el('span', ch.badge, 'journey-badge'));
    card.append(
      head,
      el('h2', ch.title),
      el('small', ch.metric, 'journey-metric'),
      el('p', ch.why, 'sub'),
      button(ch.cta, ch.run, ch.state === 'now' ? 'primary' : '')
    );
    track.append(card);
  }
  page.append(track);
  return page;
}
