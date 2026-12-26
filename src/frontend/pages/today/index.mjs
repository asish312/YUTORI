import { livingContinuum } from '../../widgets/living-continuum/index.mjs';
import { computeLivingSignals, horizonClock } from '../../widgets/living-horizon/index.mjs';
import { dayBrief } from '../../widgets/day-brief/index.mjs';

import { el, button } from '../../shared/ui/index.mjs';
import { formatValue, applicable, formatDay } from '../../shared/presentation/index.mjs';
/** @param {import('../../../contracts/api.mjs').Snapshot} snapshot @param {(id:string)=>void} capture @param {()=>void} desk @param {import('../../shared/preferences/index.mjs').Preferences['priority']} priority @param {(id:string)=>void} correct @param {()=>void} explore @param {(id:string,revision:string)=>void} complete @param {()=>void} journal @param {{latitude:number,longitude:number}|null} [location] @param {'off'|'soft'|'full'} [particles] @param {(initial?:string)=>void} [ask] */
export function todayPage(
  snapshot,
  capture,
  desk,
  priority,
  correct,
  explore,
  complete,
  journal,
  location = null,
  particles = 'full',
  ask = () => {}
) {
  const page = el('div', '', 'page today-grid');
  page.addEventListener('open-desk', desk);
  const intro = el('header', '', 'day-heading');
  intro.append(
    el(
      'span',
      formatDay(snapshot.day, { weekday: 'long', month: 'long', day: 'numeric' }),
      'eyebrow'
    ),
    el('h1', snapshot.intention || 'Make room for life.')
  );
  const title = intro.querySelector('h1');
  if (title) title.tabIndex = -1;
  const readOnly = !snapshot.writesEnabled || snapshot.day > snapshot.today;
  const brief = dayBrief(snapshot, desk, capture, priority, explore, complete);
  const domains = el('details', '', 'realm-map panel');
  domains.append(el('summary', 'Life domains'));
  for (const activity of snapshot.activities.filter((a) => applicable(a, snapshot.day))) {
    const item = button(
      activity.name +
        ' · ' +
        (activity.value === null ? 'Log' : formatValue(activity.value, activity.unit)),
      () => capture(activity.id)
    );
    item.disabled = readOnly;
    domains.append(item);
  }
  const tray = el('div', '', 'review-tray');
  tray.setAttribute('role', 'tablist');
  tray.setAttribute('aria-label', 'Explore sections');
  const stageHost = el('div', '', 'review-stage');

  /** @type {Array<{id:string,label:string,accent?:boolean,panel:HTMLElement,onOpen?:()=>void}>} */
  const sections = [];
  let activeId = '';

  /** @param {string} id */
  function selectSection(id) {
    activeId = activeId === id ? '' : id;
    for (const s of sections) {
      const show = s.id === activeId;
      s.panel.hidden = !show;
      if (s.panel instanceof HTMLDetailsElement) s.panel.open = show;
      const pill = tray.querySelector('[data-sec="' + s.id + '"]');
      if (pill) {
        pill.classList.toggle('is-active', show);
        pill.setAttribute('aria-selected', String(show));
      }
      if (show) s.onOpen?.();
    }
  }

  page.addEventListener('restore-review', (event) => {
    if (event instanceof CustomEvent && sections.some((s) => s.id === event.detail))
      selectSection(event.detail);
  });
  page.addEventListener('goal-map', () => {
    selectSection('domains');
    domains.scrollIntoView({ block: 'start' });
    domains.querySelector('button')?.focus({ preventScroll: true });
  });
  domains.append(button('Open Life Patterns', explore));
  const opening = el('div', '', 'opening');

  opening.append(
    livingContinuum(
      snapshot,
      computeLivingSignals(snapshot),
      horizonClock(new Date(), location),
      capture,
      desk,
      explore,
      particles
    )
  );
  const summary = brief.querySelector('.brief-evidence');
  const review = el('div', '', 'review');
  review.tabIndex = -1;
  const stage = opening.querySelector('.lotus-actions');
  if (stage) {
    if (title) title.textContent = 'Daily review';
    review.setAttribute('role', 'region');
    review.setAttribute('aria-label', 'Daily review');
    stage.append(
      button(
        'Review day ↓',
        () => {
          review.focus({ preventScroll: true });
          const quiet =
            document.documentElement.dataset.motion === 'false' ||
            matchMedia('(prefers-reduced-motion:reduce)').matches;
          review.scrollIntoView({ block: 'start', behavior: quiet ? 'instant' : 'smooth' });
        },
        'continuum-review'
      )
    );
  }
  const guide = snapshot.guide;
  page.addEventListener('open-insight', () => {
    const id = guide ? 'brief' : 'observations';
    if (activeId !== id) selectSection(id);
    review.focus({ preventScroll: true });
    review.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  const openDue = snapshot.tasks.filter((t) => t.status === 'OPEN').length;
  const overview = el('details', '', 'daily-detail panel overview');
  overview.append(el('summary', 'Your focus · ' + openDue + ' open'), brief);
  if (summary) overview.append(summary);

  const memories = el('details', '', 'panel daily-detail canopy-path');
  const textEvents = snapshot.events.filter(
    (event) => snapshot.activities.find((a) => a.id === event.activity)?.type === 'TEXT'
  );
  memories.append(
    el(
      'summary',
      formatDay(snapshot.day, { month: 'short', day: 'numeric' }) +
        ' · Reflections · ' +
        textEvents.length
    )
  );
  for (const event of textEvents) memories.append(el('p', String(event.value)));
  memories.append(button('Open Journal', journal));

  review.append(intro, tray, stageHost);

  const card = el('details', '', 'panel daily-detail practice');
  if (guide) {
    card.append(el('summary', (guide.ai ? '✦' : 'Daily read') + ' · ' + guide.why));
    if (guide.goal) card.append(el('h2', guide.goal));
    card.append(el('p', guide.action));
    // Live signals strip grounded directly in Health_Daily_Metrics & Digital_Discipline
    const signalsStrip = el('div', '', 'ai-signals');
    if (snapshot.digitalSummary) {
      signalsStrip.append(
        el(
          'span',
          Math.round(snapshot.digitalSummary.minutes) +
            'm screen · ' +
            snapshot.digitalSummary.worthNoCount +
            ' low-worth (' +
            (snapshot.digitalSummary.topApp || 'Apps') +
            ')',
          'ai-sig-chip'
        )
      );
    }
    if (snapshot.healthArc?.sleepStart && snapshot.healthArc?.sleepEnd) {
      signalsStrip.append(
        el(
          'span',
          'Sleep ' +
            snapshot.healthArc.sleepStart.slice(11, 16) +
            '–' +
            snapshot.healthArc.sleepEnd.slice(11, 16),
          'ai-sig-chip'
        )
      );
    }
    if (snapshot.healthArc?.hourlySteps?.length) {
      const stepsSum = snapshot.healthArc.hourlySteps.reduce((a, b) => a + b.steps, 0);
      signalsStrip.append(el('span', stepsSum.toLocaleString() + ' steps today', 'ai-sig-chip'));
    }
    if (signalsStrip.childElementCount) card.append(signalsStrip);
    const aiActions = el('div', '', 'ai-brief-actions');
    if (snapshot.ai && !readOnly) {
      const askBtn = button('Ask AI', () => ask(''), 'ai-ask-btn');
      askBtn.setAttribute('aria-label', 'Ask AI');
      askBtn.title = 'Ask';
      aiActions.append(askBtn);
    }
    aiActions.append(button('Compare days', explore, 'ai-ask-btn'));
    card.append(aiActions);
    stageHost.append(card);
    sections.push({ id: 'brief', label: 'Insight', accent: true, panel: card });
  }
  // Collapsible Life Pulse panel surfacing sheet metrics that used to be hidden (Health + Digital Discipline)
  if (snapshot.healthArc || snapshot.digitalSummary) {
    const pulsePanel = el('details', '', 'panel daily-detail life-pulse-panel');
    pulsePanel.append(el('summary', 'Health & Digital signals'));
    const gridStats = el('div', '', 'status-pills');
    if (snapshot.healthArc?.sleepStart && snapshot.healthArc?.sleepEnd) {
      const c = el('div', '', 'status-chip is-ok');
      c.append(
        el('small', 'Sleep window'),
        el(
          'strong',
          snapshot.healthArc.sleepStart.slice(11, 16) +
            ' → ' +
            snapshot.healthArc.sleepEnd.slice(11, 16)
        )
      );
      gridStats.append(c);
    }
    if (snapshot.healthArc?.hourlySteps?.length) {
      const stepsSum = snapshot.healthArc.hourlySteps.reduce((a, b) => a + b.steps, 0);
      const c = el('div', '', 'status-chip is-ok');
      c.append(el('small', 'Steps logged'), el('strong', stepsSum.toLocaleString()));
      gridStats.append(c);
    }
    if (snapshot.healthArc) {
      const walks = [
        snapshot.healthArc.morningWalk === 'YES' ? 'Morning' : '',
        snapshot.healthArc.postLunchWalk === 'YES' ? 'Midday' : '',
        snapshot.healthArc.eveningWalk === 'YES' ? 'Evening' : ''
      ].filter(Boolean);
      const c = el('div', '', 'status-chip' + (walks.length ? ' is-ok' : ''));
      c.append(
        el('small', 'Walks'),
        el('strong', walks.length ? walks.join(' · ') : 'None logged')
      );
      gridStats.append(c);
    }
    if (snapshot.digitalSummary) {
      const c = el('div', '', 'status-chip');
      c.append(
        el('small', 'Digital discipline'),
        el(
          'strong',
          Math.round(snapshot.digitalSummary.minutes) +
            'm · ' +
            snapshot.digitalSummary.worthNoCount +
            ' Worth: No'
        )
      );
      gridStats.append(c);
    }
    pulsePanel.append(gridStats);
    stageHost.append(pulsePanel);
    sections.push({ id: 'pulse', label: 'Vitals & Screen', panel: pulsePanel });
  }
  stageHost.append(overview);
  page.append(opening, review);

  const recordedCount = snapshot.activities.filter(
    (a) => a.quick && (applicable(a, snapshot.day) || a.count > 0) && a.count > 0
  ).length;
  const quickTotal = snapshot.activities.filter(
    (a) => a.quick && (applicable(a, snapshot.day) || a.count > 0)
  ).length;
  const section = el('details', '', 'panel daily-detail daily-observations');

  section.append(
    el('summary', 'Daily observations · ' + recordedCount + '/' + quickTotal),
    el('p', 'Capture what actually happened.', 'sub')
  );
  const grid = el('div', '', 'metrics');
  for (const a of snapshot.activities.filter(
    (a) => a.quick && (applicable(a, snapshot.day) || a.count > 0)
  )) {
    const item = button('', () => capture(a.id), 'metric');
    item.append(
      el('span', a.name, 'metric-label'),
      el('strong', formatValue(a.value, a.unit)),
      el(
        'small',
        a.count
          ? a.count + ' accepted observation' + (a.count === 1 ? '' : 's')
          : 'No observation yet'
      )
    );
    item.dataset.recorded = String(a.count > 0);
    item.disabled = !snapshot.writesEnabled || snapshot.day > snapshot.today;
    grid.append(item);
  }
  if (!grid.childElementCount) grid.append(el('p', 'No configured quick activities.'));
  section.append(grid);
  stageHost.append(section);
  sections.push({
    id: 'observations',
    label: 'Observations · ' + recordedCount + '/' + quickTotal,
    panel: section
  });
  sections.push({ id: 'focus', label: 'Focus · ' + openDue, panel: overview });
  stageHost.append(memories);
  sections.push({
    id: 'reflections',
    label: 'Reflections · ' + textEvents.length,
    panel: memories
  });
  const history = el('details', '', 'panel history-panel daily-detail');
  history.append(
    el('summary', 'Recent records · ' + snapshot.events.length, 'detail-title'),
    el('p', 'Recorded values only. Daily totals are not a time-of-day timeline.', 'sub')
  );
  const filter = el('select'),
    list = el('div');
  filter.setAttribute('aria-label', 'Filter observations');
  const allEvents = el('option', 'All activities');
  allEvents.value = '';
  filter.append(allEvents);
  for (const id of new Set(snapshot.events.map((e) => e.activity))) {
    const option = el('option', snapshot.activities.find((a) => a.id === id)?.name || id);
    option.value = id;
    filter.append(option);
  }
  const domainOption = el('option', '');
  domainOption.value = '';
  const matching = new Set();
  /** @type {null | (()=>void)} */
  let returnToSource = null;
  const back = button(
    'Back to scene',
    () => {
      if (returnToSource) return returnToSource();
      history.open = false;
      opening.scrollIntoView({ block: 'start' });
      const target = page.querySelector(
        '.light-lens:not([hidden]) .inspect-sources,.branch-tip[data-slot="2"]:not([hidden])'
      );
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    },
    'return-scene'
  );
  back.hidden = true;
  page.addEventListener('inspect-domain', (event) => {
    if (!(event instanceof CustomEvent)) return;
    if (document.documentElement.dataset.world === 'Garden')
      document.documentElement.setAttribute('data-revealed', '');
    back.hidden = false;
    matching.clear();
    const trace = typeof event.detail === 'object' ? event.detail : null;
    returnToSource = trace?.back || null;
    back.textContent = trace?.label || 'Back to scene';
    domainOption.remove();
    filter.selectedIndex = 0;
    if (trace || event.detail) {
      for (const a of snapshot.activities) {
        if (trace ? a.id === trace.metric : (a.dimension.trim() || 'Observations') === event.detail)
          matching.add(a.id);
      }
      domainOption.textContent = trace
        ? (snapshot.activities.find((a) => a.id === trace.metric)?.name || trace.metric) +
          ' · ' +
          snapshot.day
        : event.detail + ' · All activities';
      filter.append(domainOption);
      domainOption.selected = true;
    }
    renderEvents();
    selectSection('records');
    history.scrollIntoView({ block: 'start' });
    // Bring the closed summary into view before revealing its contents on touch.
    requestAnimationFrame(() => {
      if (!history.isConnected) return;
      history.open = true;
      requestAnimationFrame(() => filter.focus({ preventScroll: true }));
    });
  });
  function renderEvents() {
    list.replaceChildren();
    const events = snapshot.events.filter((e) =>
      domainOption.selected && domainOption.isConnected
        ? matching.has(e.activity)
        : !filter.value || e.activity === filter.value
    );
    for (const event of events) {
      const name = snapshot.activities.find((a) => a.id === event.activity)?.name || event.activity,
        row = el('div', '', 'record task'),
        details = el('div');
      details.append(
        el('strong', name),
        el('p', formatValue(event.value, event.unit), 'record-value'),
        el('small', snapshot.day + ' · ' + event.source)
      );
      const action = button('Correct', () => correct(event.id));
      action.disabled = !snapshot.writesEnabled;
      row.append(details, action);
      list.append(row);
    }
    if (!events.length)
      list.append(el('p', 'No matches in the available records for this date.', 'sub'));
  }
  filter.addEventListener('change', renderEvents);
  history.append(back, filter, list);
  renderEvents();
  if (snapshot.events.length === 80)
    history.append(el('p', 'Showing the latest 80 accepted observations for this date.', 'sub'));
  stageHost.append(domains, history);
  sections.push({ id: 'domains', label: 'Domains', panel: domains });
  sections.push({
    id: 'records',
    label: 'Records · ' + snapshot.events.length,
    panel: history
  });
  // Register optional Week drawer slot so index.mjs can attach lazy week() without cluttering Today
  const weekSlot = el('details', '', 'panel daily-detail week-slot');
  weekSlot.append(el('summary', 'Past 7 days'));
  weekSlot.hidden = true;
  stageHost.append(weekSlot);
  sections.push({ id: 'week', label: 'Week · 7d', panel: weekSlot });

  for (const s of sections) {
    s.panel.hidden = true;
    const pill = button(
      s.label,
      () => selectSection(s.id),
      'tray-pill' + (s.accent ? ' is-ai' : '')
    );
    pill.dataset.sec = s.id;
    pill.setAttribute('role', 'tab');
    pill.setAttribute('aria-selected', 'false');
    tray.append(pill);
  }
  return page;
}

/** @param {import('../../../contracts/api.mjs').Snapshot} snapshot
 * @param {import('../../shared/api/index.mjs').Client} client
 * @param {(day:string,id:string)=>void} open @param {(initial:string)=>void} plan @param {(id:string)=>void} explore */
export function week(snapshot, client, open, plan, explore) {
  const activities = snapshot.activities.filter((a) => a.type === 'NUMBER');
  const track = el('section', '', 'passage');
  if (!activities.length || snapshot.day > snapshot.today) return track;
  const stage = el('div', '', 'passage-stage'),
    picker = el('select'),
    date = el('h2'),
    value = el('strong'),
    description = el('p', '', 'sub');
  picker.setAttribute('aria-label', 'Activity through time');
  for (const activity of activities) {
    const option = el('option', activity.name);
    option.value = activity.id;
    picker.append(option);
  }
  const timeline = el('div', '', 'week-line');
  stage.append(
    el('span', 'Scroll through the past week', 'eyebrow'),
    picker,
    date,
    value,
    timeline,
    description
  );
  const action = button(
    'Plan a next step',
    () => {
      const activity = activities.find((a) => a.id === picker.value);
      if (activity) plan('Make time for ' + activity.name);
    },
    'primary'
  );
  action.hidden = !snapshot.tasksEnabled || !snapshot.writesEnabled;
  const back = button(
    '↑ Back to the day',
    () => {
      window.scrollTo(0, 0);
      const target = document.querySelector('.explore');
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    },
    'return-day'
  );
  const actions = el('div', '', 'week-actions');
  actions.append(
    action,
    button('Open Life Patterns', () => explore(picker.value)),
    back
  );
  stage.append(actions);
  track.append(stage);
  const scene = el('div', '', 'week-sky');
  stage.prepend(scene);
  let revision = 0;
  let sync = () => {};
  async function load() {
    const id = ++revision;
    sync = () => {};
    timeline.replaceChildren();
    date.textContent = 'Reading history…';
    value.textContent = '';
    description.textContent = '';
    try {
      const data = await client.call('observatory.get', {
        activityId: picker.value,
        end: snapshot.day,
        days: 30
      });
      if (id !== revision || !track.isConnected) return;
      const ordered = data.points.slice().sort((a, b) => b.date.localeCompare(a.date));
      const points = ordered.slice(0, 7);
      const previous = ordered.slice(7, 14).flatMap((p) => (p.value === null ? [] : [p.value]));
      const recorded = points.flatMap((p) => (p.value === null ? [] : [p.value]));
      const range = Math.max(1, ...recorded.map(Math.abs));
      const bars = points.map((p) => {
        const bar = button(formatDay(p.date, { weekday: 'short' }), () =>
          open(p.date, picker.value)
        );
        bar.setAttribute(
          'aria-label',
          'Open ' +
            p.date +
            ' · ' +
            (p.value === null ? 'Not recorded' : formatValue(p.value, data.unit))
        );
        bar.style.setProperty(
          '--height',
          p.value === null ? '0px' : 5 + (55 * Math.abs(p.value)) / range + 'px'
        );
        bar.dataset.known = String(p.value !== null);
        timeline.append(bar);
        return bar;
      });
      description.textContent = recorded.length + ' of 7 days recorded. ';
      if (recorded.length >= 4 && previous.length >= 4) {
        const recent = recorded.reduce((a, b) => a + b, 0) / recorded.length;
        const baseline = previous.reduce((a, b) => a + b, 0) / previous.length;
        description.textContent +=
          'Daily average on recorded days was ' +
          formatValue(Number(recent.toFixed(2)), data.unit) +
          ' this week and ' +
          formatValue(Number(baseline.toFixed(2)), data.unit) +
          ' across ' +
          previous.length +
          ' recorded days the week before. ';
        if (recent !== baseline) description.textContent += 'Revisit a day to see what changed.';
      } else
        description.textContent +=
          'Select a day to revisit it. Week comparisons need four recorded days in each week.';
      let last = -1;
      sync = () => {
        const fraction = Math.min(
          1,
          Math.max(
            0,
            -track.getBoundingClientRect().top / Math.max(1, track.offsetHeight - innerHeight)
          )
        );
        stage.style.setProperty('--flight', String(fraction));
        const index = Math.round(fraction * (points.length - 1));
        if (last === index) return;
        last = index;
        const p = points[index];
        stage.style.setProperty('--depth', String(index));
        stage.style.setProperty(
          '--intensity',
          String(p?.value == null ? 0.04 : 0.12 + (0.22 * Math.abs(p.value)) / range)
        );
        date.textContent = p
          ? formatDay(p.date, { weekday: 'long', month: 'long', day: 'numeric' })
          : 'No dates available';
        value.textContent =
          !p || p.value === null ? 'Not recorded' : formatValue(p.value, data.unit);
        bars.forEach((bar, i) => bar.setAttribute('aria-current', String(i === index)));
      };
      sync();
    } catch {
      if (id === revision) date.textContent = 'History unavailable. Try another activity.';
    }
  }
  picker.addEventListener('change', load);
  let frame = 0;
  const scroll = () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        sync();
      });
  };
  window.addEventListener('resize', scroll);
  const watch = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      if (!revision) void load();
      window.addEventListener('scroll', scroll, { passive: true });
      sync();
    } else window.removeEventListener('scroll', scroll);
  });
  watch.observe(track);
  const cleanup = new MutationObserver(() => {
    if (track.isConnected) return;
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', scroll);
    watch.disconnect();
    cleanup.disconnect();
    window.removeEventListener('scroll', scroll);
  });
  cleanup.observe(document.body, { childList: true, subtree: true });
  return track;
}
