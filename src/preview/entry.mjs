import { createApplication } from '../backend/composition/index.mjs';
import { Fault } from '../backend/platform/fault.mjs';
import { mount } from '../frontend/app/index.mjs';
/** @typedef {import('../contracts/api.mjs').Snapshot} Snapshot */
/** @typedef {import('../contracts/api.mjs').Input<'capture.log'>} Capture */
/** @typedef {import('../contracts/api.mjs').Input<'commitment.create'>} Task */
/** @typedef {import('../contracts/api.mjs').Proposal['operations'][number]} Operation */
function localDay() {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}
/** @param {string} day @param {number} offset */
function shift(day, offset) {
  return new Date(Date.parse(day + 'T00:00:00Z') + offset * 86400000).toISOString().slice(0, 10);
}
/** @param {string} [today] @returns {import('../frontend/shared/api/index.mjs').Transport} */
export function previewTransport(today = localDay()) {
  const demoId = () =>
    crypto.randomUUID?.() || 'demo-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  /** @type {Snapshot['activities']} */ const definitions = [
    {
      id: 'READING',
      name: 'Reading',
      type: 'NUMBER',
      unit: 'MINUTES',
      aggregation: 'SUM',
      target: 20,
      minimum: 0,
      maximum: 1440
    },
    {
      id: 'FOCUS',
      name: 'Focused work',
      type: 'NUMBER',
      unit: 'MINUTES',
      aggregation: 'SUM',
      target: 60,
      minimum: 0,
      maximum: 1440
    },
    {
      id: 'STEPS',
      name: 'Movement',
      type: 'NUMBER',
      unit: 'STEPS',
      aggregation: 'LATEST',
      target: 8000,
      minimum: 0,
      maximum: 200000
    },
    {
      id: 'WALK',
      name: 'Evening walk',
      type: 'CHECK',
      unit: 'COMPLETION',
      aggregation: 'LATEST',
      target: null,
      minimum: 0,
      maximum: 1
    },
    {
      id: 'REFLECTION',
      name: 'Reflection',
      type: 'TEXT',
      unit: 'TEXT',
      aggregation: 'LATEST',
      target: null,
      minimum: 0,
      maximum: 2000
    }
  ].map((a) => ({
    ...a,
    type: a.type === 'TEXT' ? 'TEXT' : a.type === 'CHECK' ? 'CHECK' : 'NUMBER',
    aggregation: a.aggregation === 'SUM' ? 'SUM' : 'LATEST',
    value: null,
    count: 0,
    quick: a.type !== 'TEXT',
    ai: true,
    options: [],
    days: '1,2,3,4,5,6,7',
    aliases: '',
    dimension:
      a.id === 'STEPS' || a.id === 'WALK' ? 'Outdoors' : a.id === 'REFLECTION' ? 'Writing' : 'Study'
  }));
  /** @type {Array<Snapshot['events'][number]&{date:string}>} */ const events = [];
  /** @type {Map<string,string>} */ const voided = new Map();
  for (let i = 0; i < 90; i++) {
    if (i % 6 === 3) continue;
    for (const [activity, value] of [
      ['READING', 10 + ((i * 7) % 40)],
      ['FOCUS', 20 + ((i * 11) % 70)],
      ['STEPS', 3000 + ((i * 743) % 7000)]
    ]) {
      if (typeof activity !== 'string' || typeof value !== 'number') continue;
      const d = definitions.find((a) => a.id === activity);
      if (d)
        events.push({
          id: demoId(),
          activity,
          date: shift(today, -i),
          value,
          unit: d.unit,
          source: 'FICTIONAL'
        });
    }
  }
  /** @type {Snapshot['tasks']} */ const tasks = [
    {
      id: 'demo-task-001',
      estimatedMinutes: 25,
      actualMinutes: 10,
      createdDay: shift(today, -3),
      carriedFrom: shift(today, -1),
      notes: 'Start with one page of the next chapter.',
      title: 'Make progress on one learning goal',
      date: today,
      status: 'OPEN',
      priority: 'P1',
      revision: '1'
    },
    {
      id: 'demo-task-002',
      estimatedMinutes: 10,
      actualMinutes: null,
      createdDay: today,
      carriedFrom: '',
      notes: '',
      title: 'Plan a quiet family evening',
      date: today,
      status: 'OPEN',
      priority: 'P2',
      revision: '1'
    }
  ];
  /** @type {Map<string,{signature:string,id:string}>} */ const keys = new Map();
  /** @type {Map<string,Operation>} */ const proposals = new Map();
  let revision = 1;
  const demoDraft = {
    id: 'demo-gemini-001',
    activity: 'READING',
    date: today,
    value: 15,
    notes: 'Fictional entry',
    evidence: 'Example explicit owner report: read for 15 minutes.',
    revision: 'demo-draft-revision-1'
  };
  let draftAccepted = false;
  /** @param {Snapshot['activities'][number]} a @param {string} day */
  function aggregate(a, day) {
    const rows = events.filter((e) => e.activity === a.id && e.date === day && !voided.has(e.id));
    const numbers = rows.flatMap((r) => (typeof r.value === 'number' ? [r.value] : []));
    return {
      count: rows.length,
      value:
        rows.length === 0
          ? null
          : a.aggregation === 'SUM'
            ? numbers.reduce((x, y) => x + y, 0)
            : (rows.at(-1)?.value ?? null)
    };
  }
  /** @param {Capture} input */
  function append(input) {
    const a = definitions.find((x) => x.id === input.activityId);
    if (!a || input.date > today) throw new Fault('INVALID');
    if (
      (a.type === 'NUMBER' &&
        (typeof input.value !== 'number' || input.value < a.minimum || input.value > a.maximum)) ||
      (a.type === 'CHECK' && !['COMPLETED', 'MISSED_CONFIRMED'].includes(String(input.value))) ||
      (a.type === 'TEXT' && (typeof input.value !== 'string' || !input.value.trim()))
    )
      throw new Fault('INVALID');
    const signature = JSON.stringify(input),
      key = 'capture:' + input.requestId,
      prior = keys.get(key);
    if (prior) {
      if (prior.signature !== signature) throw new Fault('CONFLICT');
      return { id: prior.id, duplicate: true };
    }
    const id = demoId();
    events.push({
      id,
      activity: a.id,
      date: input.date,
      value: input.value,
      unit: a.unit,
      source: 'DEMO_SESSION'
    });
    keys.set(key, { signature, id });
    return { id, duplicate: false };
  }
  /** @param {Task} input */
  function create(input) {
    if (!input.title.trim()) throw new Fault('INVALID');
    const signature = JSON.stringify(input),
      key = 'task:' + input.requestId,
      prior = keys.get(key);
    if (prior) {
      if (prior.signature !== signature) throw new Fault('CONFLICT');
      return { id: prior.id, duplicate: true };
    }
    const id = demoId();
    tasks.push({
      id,
      title: input.title,
      date: input.date,
      status: 'OPEN',
      priority: 'P2',
      estimatedMinutes: null,
      actualMinutes: null,
      createdDay: today,
      carriedFrom: '',
      notes: '',
      revision: String(++revision)
    });
    keys.set(key, { id, signature });
    return { id, duplicate: false };
  }
  /** Live deterministic + simulated AI Coach pulse computed directly from recorded demo events.
   * @param {string} selected @returns {Snapshot['guide']} */
  function buildDemoGuide(selected) {
    if (selected !== today) return null;
    const weekDays = Array.from({ length: 7 }, (_, i) => shift(today, -i));
    const prevWeekDays = Array.from({ length: 7 }, (_, i) => shift(today, -7 - i));
    const stats = definitions
      .filter((a) => a.type === 'NUMBER')
      .map((a) => {
        const cur = weekDays.map((d) => aggregate(a, d).value).filter((v) => typeof v === 'number');
        const prev = prevWeekDays
          .map((d) => aggregate(a, d).value)
          .filter((v) => typeof v === 'number');
        const avg = cur.length ? cur.reduce((x, y) => x + y, 0) / cur.length : 0;
        const pAvg = prev.length ? prev.reduce((x, y) => x + y, 0) / prev.length : 0;
        const todayVal = aggregate(a, today).value;
        return {
          def: a,
          days7: cur.length,
          avg: Math.round(avg),
          pAvg: Math.round(pAvg),
          deltaPct: pAvg > 0 ? Math.round(((avg - pAvg) / pAvg) * 100) : 0,
          todayVal: typeof todayVal === 'number' ? todayVal : null
        };
      });
    const best = stats.slice().sort((x, y) => y.deltaPct - x.deltaPct)[0];
    const missingToday = stats.find((s) => s.todayVal === null);
    const focus = missingToday || best || stats[0];
    const openCount = tasks.filter((t) => t.status === 'OPEN').length;
    const loggedToday = definitions.filter((a) => aggregate(a, today).count > 0).length;
    const focusAvg =
      focus.def.id === 'STEPS' ? focus.avg.toLocaleString() + ' avg steps' : focus.avg + ' min avg';
    const nextTarget =
      focus.def.id === 'STEPS'
        ? Math.min(20000, Math.max(6000, focus.avg + 1000)).toLocaleString() + ' steps'
        : focus.avg + 10 + ' min';
    const momentum =
      best && best.deltaPct > 0
        ? best.def.name + ' is up ' + best.deltaPct + '% vs last week.'
        : 'Steady week across ' + loggedToday + ' logged today.';
    const insight = missingToday
      ? 'Hidden potential: pairing your strongest rhythm with ' +
        focus.def.name.toLowerCase() +
        ' closes today’s gap. '
      : 'You’ve logged every core rhythm today — protect this edge. ';
    return {
      goal: missingToday ? focus.def.name + ' · open' : focus.def.name + ' · ' + nextTarget,
      activity: focus.def.id,
      why:
        loggedToday +
        '/' +
        definitions.length +
        ' lit · ' +
        focus.def.name +
        ' ' +
        focus.days7 +
        '/7d (' +
        focusAvg +
        ')',
      action:
        momentum +
        ' ' +
        insight +
        'Stretch: ' +
        nextTarget +
        ' in ' +
        focus.def.name.toLowerCase() +
        '.',
      ai: true,
      principles: [
        'Deterministic records stay exact; AI surfaces hidden patterns and stretch challenges.',
        'One sharp step today beats ten vague intentions.',
        'Review weekly trends against your own baseline — never guilt.'
      ]
    };
  }
  const app = createApplication({
    guard: { authorize() {}, consume() {}, id: demoId, now: () => Date.now(), log() {} },
    today: {
      readDay(day) {
        const selected = day || today;
        return {
          mode: 'demo',
          guide: buildDemoGuide(selected),
          healthArc:
            selected === today
              ? {
                  sleepStart: today + 'T00:15:00+05:30',
                  sleepEnd: today + 'T07:30:00+05:30',
                  napHours: null,
                  morningWalk: 'YES',
                  postLunchWalk: '',
                  eveningWalk: '',
                  hourlySteps: [
                    { hour: 7, steps: 640 },
                    { hour: 8, steps: 1420 },
                    { hour: 12, steps: 510 },
                    { hour: 14, steps: 980 },
                    { hour: 18, steps: 2150 }
                  ]
                }
              : null,
          digitalSummary:
            selected === today
              ? {
                  minutes: 94,
                  worthNoCount: 2,
                  topApp: 'Social'
                }
              : null,
          day: selected,
          today,
          intention: 'Make room for what matters.',
          writesEnabled: true,
          tasksEnabled: true,
          ai: true,
          activities: definitions.map((a) => ({ ...a, ...aggregate(a, selected) })),
          tasks: tasks.filter((t) => t.status === 'OPEN' || t.date === selected),
          events: events
            .filter((e) => e.date === selected && !voided.has(e.id))
            .slice(-80)
            .reverse()
            .map(({ date, ...e }) => e)
        };
      }
    },
    capture: {
      append,
      voidObservation(input) {
        if (!input.reason.trim() || !events.some((e) => e.id === input.id))
          throw new Fault('INVALID');
        const prior = voided.get(input.id);
        if (prior && prior !== input.reason) throw new Fault('CONFLICT');
        voided.set(input.id, input.reason);
        return { id: input.id, duplicate: !!prior };
      }
    },
    commitments: {
      create,
      setStatus(input) {
        const t = tasks.find((x) => x.id === input.id);
        if (!t) throw new Fault('INVALID');
        if (t.status === input.status) return { duplicate: true };
        if (t.revision !== input.expectedRevision) throw new Fault('CONFLICT');
        t.status = input.status;
        t.revision = String(++revision);
        return { duplicate: false };
      }
    },
    observatory: {
      read(input) {
        const a = definitions.find((x) => x.id === input.activityId && x.type === 'NUMBER');
        if (!a || input.end > today) throw new Fault('INVALID');
        return {
          activityId: a.id,
          unit: a.unit,
          aggregation: a.aggregation,
          reflections: [
            '2 sessions marked “Worth: No” in 7 days. What could you shorten next time?',
            'Newspaper · 1 missed delivery credited.'
          ],
          points: Array.from({ length: input.days }, (_, i) => {
            const date = shift(input.end, i - input.days + 1),
              v = aggregate(a, date);
            return { date, value: typeof v.value === 'number' ? v.value : null, count: v.count };
          })
        };
      }
    },
    intelligence: {
      propose(input) {
        /** @type {Operation[]} */
        const operations = [];
        const reading = input.text.trim().match(/^read\s+(\d+(?:\.\d+)?)\s+minutes?$/i),
          task = input.text.trim().match(/^task:\s*(.{1,240})$/i);
        if (reading && Number(reading[1]) <= 1440 && input.day <= today)
          operations.push({
            action: 'log',
            id: demoId(),
            activity: 'READING',
            value: Number(reading[1]),
            date: input.day,
            notes: ''
          });
        else if (task)
          operations.push({ action: 'task', id: demoId(), title: task[1], date: input.day });
        for (const op of operations) proposals.set(op.id, op);
        return {
          message: operations.length
            ? 'Fictional local rule. Review before saving.'
            : 'Try “read 20 minutes” or “task: water the plants”.',
          operations
        };
      },
      confirm(ids) {
        return {
          results: ids.map((id) => {
            const op = proposals.get(id);
            if (!op) return { id, ok: false, receipt: null, code: 'EXPIRED' };
            try {
              const receipt =
                op.action === 'log'
                  ? append({
                      requestId: id,
                      activityId: op.activity,
                      date: op.date,
                      value: op.value,
                      notes: op.notes
                    })
                  : create({ requestId: id, title: op.title, date: op.date });
              return { id, ok: true, receipt, code: null };
            } catch (_) {
              return { id, ok: false, receipt: null, code: 'REJECTED' };
            }
          })
        };
      }
    },
    inbox: {
      reconcile() {
        throw new Fault('FORBIDDEN');
      },
      listGemini() {
        return {
          enabled: true,
          drafts: draftAccepted ? [] : [demoDraft],
          invalid: 0,
          accepted: draftAccepted ? 1 : 0
        };
      },
      approveGemini(input) {
        if (input.id !== demoDraft.id || input.revision !== demoDraft.revision)
          throw new Fault('CONFLICT');
        const receipt = append({
          requestId: 'GEMINI:' + demoDraft.id,
          activityId: demoDraft.activity,
          date: demoDraft.date,
          value: demoDraft.value,
          notes: demoDraft.notes
        });
        draftAccepted = true;
        return receipt;
      }
    }
  });
  return async (raw) => app(raw);
}
export function startPreview() {
  mount(previewTransport());
}
