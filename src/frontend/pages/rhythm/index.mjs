import { historicalJourney } from '../../widgets/evidence-journey/index.mjs';
import { pulseWarp } from '../../widgets/living-continuum/index.mjs';
import { el, button } from '../../shared/ui/index.mjs';
/** @typedef {import('../../../contracts/api.mjs').Output<'observatory.get'>} Series */
/** Descriptive comparison only. Keep each cutoff on the paired sample.
 * @param {{date:string,value:number|null}[]} first @param {{date:string,value:number|null}[]} second */
export function pairedDays(first, second) {
  const other = new Map(second.map((p) => [p.date, p.value]));
  const pairs = new Map();
  for (const p of first) {
    const y = other.get(p.date);
    if (typeof y === 'number' && Number.isFinite(y) && p.value !== null && Number.isFinite(p.value))
      pairs.set(p.date, [p.value, y]);
  }
  const days = [...pairs.values()],
    n = days.length;
  if (n < 21) return { n, status: 'short' };
  /** @param {number} i */
  function median(i) {
    const a = days.map((p) => p[i]).sort((a, b) => a - b);
    return (a[Math.floor(n / 2)] + a[Math.floor((n - 1) / 2)]) / 2;
  }
  const x = median(0),
    y = median(1);
  const high = days.filter((p) => p[0] > x),
    low = days.filter((p) => p[0] <= x);
  const a = high.filter((p) => p[1] > y).length,
    b = low.filter((p) => p[1] > y).length;
  if (Math.min(high.length, low.length, a + b, n - a - b) < 5) return { n, status: 'sparse' };
  if (Math.abs(a / high.length - b / low.length) < 0.2) return { n, status: 'weak' };
  return { n, status: 'counts', x, y, a, b, high: high.length, low: low.length };
}

/** @param {Series} data @param {(day:string)=>void} openDay @param {()=>void} plan @param {boolean} canPlan */
function chart(data, openDay, plan, canPlan) {
  const wrap = el('div', '', 'chart'),
    values = data.points.flatMap((p) => (p.value === null ? [] : [p.value]));
  const low = values.length ? Math.min(...values) : 0,
    high = values.length ? Math.max(...values) : 1,
    span = high - low || 1;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 600 200');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Observed values by date; gaps are missing observations.');
  /** @type {string[]} */ let path = [];
  /** @type {string[][]} */ const segments = [];
  data.points.forEach((point, i) => {
    if (point.value === null) {
      if (path.length) segments.push(path);
      path = [];
      return;
    }
    const x = 66 + (i * 518) / Math.max(1, data.points.length - 1),
      y = high === low ? 100 : 178 - ((point.value - low) / span) * 150;
    path.push((path.length ? 'L' : 'M') + x + ' ' + y);
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', String(x));
    dot.setAttribute('cy', String(y));
    dot.setAttribute('r', '3.5');
    dot.setAttribute('fill', 'currentColor');
    const title = document.createElementNS(ns, 'title');
    title.textContent = point.date + ': ' + point.value + ' ' + data.unit;
    dot.append(title);
    svg.append(dot);
  });
  if (path.length) segments.push(path);
  for (const segment of segments) {
    const line = document.createElementNS(ns, 'path');
    line.setAttribute('d', segment.join(' '));
    line.setAttribute('stroke', 'currentColor');
    line.setAttribute('stroke-width', '2');
    line.setAttribute('fill', 'none');
    svg.prepend(line);
  }
  if (values.length) {
    const ticks = high === low ? [low] : [low, low + span / 2, high];
    for (const tick of ticks) {
      const y = high === low ? 100 : 178 - ((tick - low) / span) * 150;
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', '66');
      line.setAttribute('x2', '584');
      line.setAttribute('y1', String(y));
      line.setAttribute('y2', String(y));
      line.setAttribute('stroke', 'currentColor');
      line.setAttribute('opacity', '.18');
      svg.prepend(line);
      const label = document.createElementNS(ns, 'text');
      label.setAttribute('x', '56');
      label.setAttribute('y', String(y + 4));
      label.setAttribute('text-anchor', 'end');
      label.setAttribute('fill', 'currentColor');
      label.setAttribute('font-size', '11');
      label.textContent = tick.toLocaleString(undefined, { maximumFractionDigits: 1 });
      svg.append(label);
    }
    wrap.append(
      svg,
      el(
        'p',
        data.points[0].date +
          ' — ' +
          data.points.at(-1)?.date +
          ' · ' +
          data.unit +
          ' · observed range',
        'sub'
      )
    );
  } else wrap.append(el('p', 'No recorded values in this range.', 'notice'));
  const stats = el('div', '', 'signal-strip');
  for (const [label, value] of [
    ['Coverage', data.observedDays + ' / ' + data.points.length],
    [
      'Observed mean',
      data.mean === null
        ? '—'
        : data.mean.toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' ' + data.unit
    ],
    ['Range', data.minimum === null ? '—' : data.minimum + ' – ' + data.maximum]
  ]) {
    const item = el('div');
    item.append(el('strong', value), el('small', label));
    stats.append(item);
  }
  wrap.append(stats);
  const map = el('div', '', 'evidence-map');
  map.setAttribute('aria-label', 'Recorded date coverage');
  for (const label of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
    map.append(el('span', label, 'calendar-label'));
  const offset = (new Date(data.points[0].date + 'T12:00:00Z').getUTCDay() + 6) % 7;
  for (let i = 0; i < offset; i++) map.append(el('span'));
  for (const point of data.points) {
    const day = button(point.date.slice(-2), () => openDay(point.date), 'evidence-day');
    day.dataset.observed = String(point.value !== null);
    day.title =
      point.date +
      ' · ' +
      (point.value === null ? 'Not recorded' : String(point.value) + ' ' + data.unit);
    day.setAttribute('aria-label', day.title);
    map.append(day);
  }
  wrap.append(
    el('h2', 'Evidence calendar'),
    el('p', 'Filled dates contain recorded values. Select a date to inspect its records.', 'sub'),
    map
  );
  const week = data.points.slice(-7),
    previous = data.points.slice(-14, -7);
  const recorded = week.flatMap((p) => (p.value === null ? [] : [p.value])),
    prior = previous.flatMap((p) => (p.value === null ? [] : [p.value]));
  const review = el('section', '', 'panel');
  review.append(
    el('span', 'WEEKLY REVIEW · SELECTED ACTIVITY', 'eyebrow'),
    el('h2', 'Evidence from your last seven days'),
    el(
      'p',
      recorded.length +
        ' of ' +
        week.length +
        ' days recorded. Missing dates are not treated as zero.',
      'sub'
    )
  );
  if (recorded.length >= 4 && previous.length === 7 && prior.length >= 4) {
    const currentMean = recorded.reduce((a, b) => a + b, 0) / recorded.length,
      priorMean = prior.reduce((a, b) => a + b, 0) / prior.length,
      delta = currentMean - priorMean;
    review.append(
      el(
        'p',
        'Observed daily mean: ' +
          currentMean.toLocaleString(undefined, { maximumFractionDigits: 2 }) +
          ' ' +
          data.unit +
          ' vs ' +
          priorMean.toLocaleString(undefined, { maximumFractionDigits: 2 }) +
          ' ' +
          data.unit +
          ' in the preceding week (' +
          prior.length +
          '/7 days).'
      )
    );
    review.append(
      el(
        'p',
        'Difference: ' +
          (delta > 0 ? '+' : '') +
          delta.toLocaleString(undefined, { maximumFractionDigits: 2 }) +
          ' ' +
          data.unit +
          '. This is descriptive evidence, not a judgment or a causal explanation.',
        'sub'
      )
    );
  } else
    review.append(
      el(
        'p',
        previous.length !== 7
          ? 'Select a 30- or 90-day window to compare the previous week.'
          : 'Not enough observed days in both weeks for a useful comparison.',
        'sub'
      )
    );
  review.append(
    el(
      'p',
      'Choose one adjustment only if the evidence is useful. There is no obligation to fill missing days.',
      'sub'
    )
  );
  const planAction = button('Plan one adjustment', plan);
  planAction.disabled = !canPlan;
  review.append(planAction);
  wrap.append(review);
  const detail = el('details'),
    summary = el('summary', 'View daily evidence');
  detail.append(summary);
  for (const point of data.points)
    detail.append(
      el(
        'p',
        point.date +
          ' · ' +
          (point.value === null ? 'Not recorded' : point.value + ' ' + data.unit) +
          ' · ' +
          point.count +
          ' records',
        'record'
      )
    );
  wrap.append(detail);
  return wrap;
}
/** @param {import('../../../contracts/api.mjs').Snapshot} snapshot @param {import('../../shared/api/index.mjs').Client} client @param {boolean} enabled @param {(day:string)=>void} openDay @param {(initial:string)=>void} plan @param {string} selected @param {(id:string)=>void} remember */
export function rhythmPage(snapshot, client, enabled, openDay, plan, selected, remember) {
  const page = el('section', '', 'page observatory');
  page.append(
    el('span', 'LIFE PATTERNS', 'eyebrow'),
    el('h1', 'Your days in motion.'),
    el('p', 'Follow one activity across time. Hollow lights mark days without a record.', 'sub')
  );
  const activities = snapshot.activities.filter((a) => a.type === 'NUMBER'),
    result = el('div');
  if (!activities.length) {
    page.append(el('p', 'Enable a numeric activity to explore its history.'));
    return page;
  }
  let currentMetric = activities.some((a) => a.id === selected) ? selected : activities[0].id;
  let currentRange = 30;
  /** @param {string} id */
  const nameOf = (id) => activities.find((a) => a.id === id)?.name || id;

  // Modern 1-tap frosted-glass Activity pills (zero legacy OS dropdown box).
  const metricBar = el('div', '', 'rhythm-pills');
  metricBar.setAttribute('role', 'radiogroup');
  metricBar.setAttribute('aria-label', 'Activity');
  /** @type {HTMLButtonElement[]} */
  const metricBtns = [];
  for (const activity of activities) {
    const b = button(
      activity.name,
      () => {
        if (currentMetric === activity.id) return;
        currentMetric = activity.id;
        syncPills();
        load();
      },
      'rhythm-pill'
    );
    b.dataset.id = activity.id;
    metricBtns.push(b);
    metricBar.append(b);
  }

  // Modern 1-tap segmented Window control (7d · 30d · 90d).
  const rangeBar = el('div', '', 'rhythm-seg');
  rangeBar.setAttribute('role', 'radiogroup');
  rangeBar.setAttribute('aria-label', 'Window');
  /** @type {HTMLButtonElement[]} */
  const rangeBtns = [];
  for (const days of [7, 30, 90]) {
    const b = button(
      days + 'd',
      () => {
        if (currentRange === days) return;
        currentRange = days;
        syncPills();
        load();
      },
      'rhythm-seg-btn'
    );
    b.dataset.window = String(days);
    rangeBtns.push(b);
    rangeBar.append(b);
  }

  function syncPills() {
    for (const b of metricBtns) {
      const on = b.dataset.id === currentMetric;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    }
    for (const b of rangeBtns) {
      const on = Number(b.dataset.window) === currentRange;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    }
  }
  syncPills();

  // Keep controls clean & collapsed if there are many activities (>5).
  const controls = el('div', '', 'rhythm-controls');
  if (activities.length > 5) {
    const fold = el('details', '', 'rhythm-picker');
    fold.append(el('summary', 'Activity · ' + nameOf(currentMetric)), metricBar);
    controls.append(fold, rangeBar);
  } else {
    controls.append(metricBar, rangeBar);
  }
  const guideHint = el(
    'p',
    'Pick one pattern above · Tap any light along the passage to revisit that day.',
    'rhythm-hint'
  );
  // Track cursor / touch position for soft radial glow on glass pills.
  const bindGlow = (/** @type {Event} */ ev) => {
    const e = /** @type {PointerEvent} */ (ev);
    const target =
      e.target instanceof Element ? e.target.closest('.rhythm-pill,.rhythm-seg-btn') : null;
    if (!(target instanceof HTMLElement)) return;
    const r = target.getBoundingClientRect();
    target.style.setProperty('--mx', e.clientX - r.left + 'px');
    target.style.setProperty('--my', e.clientY - r.top + 'px');
  };
  page.addEventListener('pointermove', bindGlow, { passive: true });
  page.addEventListener('pointerdown', bindGlow, { passive: true });

  page.append(controls, guideHint, result);
  // Subtle scroll-velocity spacetime warp tunnel inside Observatory time flight
  let lastScrollY = window.scrollY;
  let lastScrollT = performance.now();
  const onScrollWarp = () => {
    if (!page.isConnected) {
      window.removeEventListener('scroll', onScrollWarp);
      return;
    }
    const now = performance.now();
    const dt = Math.max(16, now - lastScrollT);
    const dy = window.scrollY - lastScrollY;
    lastScrollY = window.scrollY;
    lastScrollT = now;
    const velocity = dy / (dt * 2.2);
    if (Math.abs(velocity) > 0.14) pulseWarp(velocity);
  };
  window.addEventListener('scroll', onScrollWarp, { passive: true });
  let generation = 0;
  async function load() {
    const current = ++generation;
    remember(currentMetric);
    const foldSummary = controls.querySelector('.rhythm-picker summary');
    if (foldSummary) foldSummary.textContent = 'Activity · ' + nameOf(currentMetric);
    result.replaceChildren(el('p', 'Reading evidence…', 'sub'));
    try {
      const data = await client.call('observatory.get', {
        activityId: currentMetric,
        end: snapshot.day > snapshot.today ? snapshot.today : snapshot.day,
        days: currentRange
      });
      if (current === generation && result.isConnected) {
        const domain =
          activities.find((activity) => activity.id === currentMetric)?.dimension || '';
        result.replaceChildren(
          historicalJourney(data, domain, openDay),
          chart(
            data,
            openDay,
            () => plan('Make time for ' + nameOf(currentMetric)),
            snapshot.writesEnabled && snapshot.tasksEnabled
          )
        );
        if (activities.length > 1) {
          const panel = el('section', '', 'panel'),
            compareBar = el('div', '', 'rhythm-pills'),
            answer = el('p', '', 'sub');
          compareBar.setAttribute('role', 'radiogroup');
          compareBar.setAttribute('aria-label', 'Compare with');
          answer.setAttribute('aria-live', 'polite');
          /** @type {HTMLButtonElement[]} */
          const compareBtns = [];
          let compareId = '';
          let attempt = 0;
          async function runCompare(/** @type {string} */ targetId) {
            compareId = compareId === targetId ? '' : targetId;
            for (const b of compareBtns) {
              const on = b.dataset.id === compareId;
              b.classList.toggle('is-active', on);
              b.setAttribute('aria-pressed', String(on));
            }
            const id = ++attempt;
            answer.textContent = '';
            if (!compareId) return;
            answer.textContent = 'Matching days…';
            try {
              const other = await client.call('observatory.get', {
                activityId: compareId,
                end: snapshot.day > snapshot.today ? snapshot.today : snapshot.day,
                days: currentRange
              });
              if (id !== attempt || current !== generation) return;
              const p = pairedDays(data.points, other.points);
              const prefix = p.n + ' days with both values. ';
              const one = nameOf(currentMetric),
                two = nameOf(compareId);
              answer.textContent =
                prefix +
                (p.status === 'short'
                  ? 'A comparison needs 21 shared dates.'
                  : p.status === 'sparse'
                    ? 'Too few values on each side of the medians to compare.'
                    : p.status === 'weak'
                      ? 'The difference is below 20 percentage points.'
                      : two +
                        ' exceeded its median (' +
                        p.y +
                        ' ' +
                        other.unit +
                        ') on ' +
                        p.a +
                        ' of ' +
                        p.high +
                        ' days when ' +
                        one +
                        ' was above its median (' +
                        p.x +
                        ' ' +
                        data.unit +
                        '), and on ' +
                        p.b +
                        ' of ' +
                        p.low +
                        ' days at or below it. This is an association. Chance and missing days can affect it. It cannot establish cause.');
            } catch {
              if (id === attempt && current === generation)
                answer.textContent = 'Could not compare these days. Choose again to retry.';
            }
          }
          for (const a of activities) {
            if (a.id === currentMetric) continue;
            const cb = button(a.name, () => runCompare(a.id), 'rhythm-pill');
            cb.dataset.id = a.id;
            cb.setAttribute('aria-pressed', 'false');
            compareBtns.push(cb);
            compareBar.append(cb);
          }
          panel.append(
            el('h2', 'On the same days'),
            el('p', 'Tap one activity to compare:', 'sub'),
            compareBar,
            answer
          );
          result.insertBefore(panel, result.querySelector('.chart'));
        }
      }
    } catch (_) {
      if (current === generation)
        result.replaceChildren(
          el('p', 'Evidence unavailable. Try again or check the configured activity.', 'sub')
        );
    }
  }
  if (enabled) void load();
  else result.append(el('p', 'Refresh the selected snapshot to explore history.', 'sub'));
  return page;
}
