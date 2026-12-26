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
  const ns = 'http://www.w3.org/2000/svg';
  const flow = document.createElementNS(ns, 'svg');
  flow.setAttribute('viewBox', '0 0 240 28');
  flow.setAttribute('class', 'journey-flow-svg');
  flow.setAttribute('aria-hidden', 'true');
  const waveD = 'M8,14 Q64,2 120,14 T232,14';
  const wTrack = document.createElementNS(ns, 'path');
  wTrack.setAttribute('d', waveD);
  wTrack.setAttribute('class', 'breath-track');
  const wBeam = document.createElementNS(ns, 'path');
  wBeam.setAttribute('d', waveD);
  wBeam.setAttribute('pathLength', '1');
  wBeam.setAttribute('class', 'breath-beam is-gold');
  const litShare = Math.max(0.14, doneCount / 4);
  wBeam.style.strokeDasharray = litShare.toFixed(2) + ' ' + (1 - litShare).toFixed(2);
  flow.append(wTrack, wBeam);
  const meter = el('div', '', 'journey-meter');
  for (let i = 0; i < 4; i++) meter.append(el('i', '', i < doneCount ? 'is-lit' : ''));
  hero.append(el('h1', 'Journey'), flow, meter);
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
      metric: snapshot.ai ? '✦ YUTORI AI' : 'Journal',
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

  // Collapsible deterministic Workbook Status drawer (lets owner see live Sheet state cleanly)
  const statusFold = el('details', '', 'panel daily-detail sheet-status');
  statusFold.append(
    el(
      'summary',
      'Workbook · ' +
        (snapshot.mode === 'live' ? 'Live Sheet' : 'Demo') +
        ' · ' +
        (snapshot.writesEnabled ? 'Writes ON' : 'Read-only')
    )
  );
  const pills = el('div', '', 'status-pills');
  const checks = [
    [
      'Source',
      snapshot.mode === 'live' ? 'Google Sheet' : 'Demo session',
      snapshot.mode === 'live'
    ],
    ['Writes', snapshot.writesEnabled ? 'Active' : 'Locked', snapshot.writesEnabled],
    ['YUTORI AI', snapshot.ai ? 'Enabled' : 'Off in Control_Center', snapshot.ai],
    ['Activities', snapshot.activities.length + ' configured', snapshot.activities.length > 0],
    [
      'Health Bridge',
      snapshot.healthArc ? 'Synced' : 'No entry today',
      Boolean(snapshot.healthArc)
    ],
    [
      'Digital Discipline',
      snapshot.digitalSummary ? 'Synced' : 'Idle',
      Boolean(snapshot.digitalSummary)
    ],
    ['Personal Guide', snapshot.guide?.goal ? 'Active' : 'Not set', Boolean(snapshot.guide?.goal)]
  ];
  for (const [k, v, ok] of checks) {
    const chip = el('div', '', 'status-chip' + (ok ? ' is-ok' : ''));
    chip.append(el('small', String(k)), el('strong', String(v)));
    pills.append(chip);
  }
  statusFold.append(pills);
  page.append(statusFold);
  return page;
}
