/** Today read model. Composes feature-owned evidence, never queries another feature's table. */
function getState(day) {
  const c = context_();
  day = yDate_(day || c.today);
  const accepted = acceptedActivityEvents_(c);
  const events = accepted.filter((row) => row.local_date === day);
  const writable =
    c.cfg.YUTORI_CONTRACT === '0.2-staging' &&
    yBool_(c.cfg.SYSTEM_ENABLED) &&
    !yBool_(c.cfg.DRY_RUN_MODE);
  const tasks = readCommitments_(c, day);
  if (writable) {
    worldSync_('habit', () =>
      accepted
        .filter((row) => row.event_type === 'ACTIVITY_COMPLETION' && row.local_date <= c.today)
        .map((row) => row.local_date)
    );
    if (typeof worldPulse_ === 'function')
      worldPulse_('yutori', () => ({
        openCount: tasks.filter((t) => t.status === 'OPEN').length,
        habitObservedToday: accepted.some(
          (row) => row.event_type === 'ACTIVITY_COMPLETION' && row.local_date === c.today
        )
      }));
  }
  return {
    mode: 'live',
    day,
    today: c.today,
    profile: String(c.cfg.DISPLAY_NAME || ''),
    intention: String(c.cfg.DAILY_INTENTION || 'Make room for what matters.'),
    ai: aiEnabled_(c),
    writesEnabled: writable,
    guide: day === c.today ? personalGuide_(c, accepted, writable, tasks) : null,
    healthArc: readHealthArc_(c, day),
    digitalSummary: readDigitalSummary_(c, day),
    tasksEnabled: yBool_(c.cfg.FEATURE_TASKS_FOCUS_ENABLED),
    activities: c.activities.map((activity) => ({ ...activity, ...yAggregate_(activity, events) })),
    tasks,
    events: events
      .map((row) => ({
        id: row.event_id,
        activity: row.activity_id,
        value:
          row.unit === 'COMPLETION' && row.event_type === 'ACTIVITY_COMPLETION'
            ? 'COMPLETED'
            : row.unit === 'COMPLETION' && row.event_type === 'ACTIVITY_MISSED'
              ? 'MISSED_CONFIRMED'
              : row.value_number === ''
                ? String(row.value_text || '')
                : row.value_number,
        unit: row.unit,
        source: row.source
      }))
      .reverse()
      .slice(0, 80)
  };
}

// The workbook clock, schedule and actual history decide eligibility locally.
// A missing entry is unknown, never a failure. A confirmed miss stays closed.
function localNext_(c, accepted, tasks, minute) {
  const day = Date.parse(c.today),
    weekday = String(new Date(day).getUTCDay() || 7);
  const observed = new Set(),
    history = new Map();
  for (const row of accepted) {
    const age = (day - Date.parse(row.local_date)) / 86400000;
    if (age === 0) observed.add(row.activity_id);
    if (age > 0 && age <= 7 && row.event_type !== 'ACTIVITY_MISSED') {
      if (!history.has(row.activity_id)) history.set(row.activity_id, new Set());
      history.get(row.activity_id).add(age);
    }
  }
  const due = yBool_(c.cfg.FEATURE_TASKS_FOCUS_ENABLED)
    ? tasks.filter((t) => t.status === 'OPEN' && t.date && t.date <= c.today)
    : [];
  const urgent = due.some((t) => t.date < c.today || t.priority === 'P1');
  let best = null;
  for (const a of c.activities) {
    if (
      !a.quick ||
      observed.has(a.id) ||
      (a.days &&
        !a.days
          .split(',')
          .map((x) => x.trim())
          .includes(weekday))
    )
      continue;
    const start = Number(a.startMinute) || 0,
      end = Number(a.endMinute) || 1440;
    if (start < 0 || start >= 1440 || end < 0 || end > 1440) continue;
    const overnight = end < start;
    if (overnight ? minute > end && minute < start : minute < start) continue;
    const left = end - minute + (overnight && minute >= start ? 1440 : 0);
    const past = left < 0;
    const recent = history.get(a.id)?.size || 0;
    const grace = Math.min(180, Math.max(0, Number(a.grace) || 0));
    if (left < -grace || (start === 0 && end === 1440 && recent < 2)) continue;
    const soon = left <= 60;
    if (urgent && !soon) continue;
    const score = (soon ? 50 : 0) + (start > 0 ? 10 : 0) + recent * 2 - Math.abs(left) / 1440;
    if (!best || score > best.score)
      best = {
        score,
        activity: a.id,
        why:
          (past
            ? 'Within the grace period'
            : soon
              ? 'Window closes soon'
              : 'In your current window') +
          ' · recorded on ' +
          recent +
          ' of the previous 7 days',
        action: past
          ? 'Did ' + a.name + ' happen? Log it only if it did.'
          : 'Is this a good time for ' + a.name + '?'
      };
  }
  if (best && (best.score > 40 || !due.length))
    return { urgent: best.score > 40, activity: best.activity, action: best.action, why: best.why };
  if (due.length)
    return {
      urgent,
      activity: '',
      action:
        due.length === 1
          ? 'One commitment is due. What is the smallest step you can finish now?'
          : due.length + ' commitments are due. Choose one for the next 15 minutes.',
      why: urgent ? 'Overdue or high priority' : 'Due today'
    };
  return null;
}

// One private plan per owner. Only the first enabled goal drives today's suggestion.
function personalPrinciples_() {
  return [
    [
      'focus',
      'Choose one or two priorities. Protect a short uninterrupted block during your best hours.'
    ],
    ['practice', 'Apply one thing you learned to a real task. Keep a tiny example of what worked.'],
    [
      'finish',
      'Define a small finish line. Complete one useful piece this week before adding more.'
    ],
    [
      'clarity',
      'Take a quiet minute to breathe. Write down the one decision that needs attention.'
    ],
    [
      'connect',
      'Ask someone you care about for a little uninterrupted time. Listen and respect their boundaries.'
    ],
    ['simplify', 'Notice a repeated decision. Write one reusable step or ask for help with it.'],
    [
      'review',
      'Compare with your own starting point. Review weekly, check goals monthly and reset each quarter.'
    ],
    [
      'rest',
      'When energy is low, reduce the next step or rest. A missed day needs no catch-up debt.'
    ]
  ];
}

function setupPersonalGuide_() {
  return locked_(() => {
    const db = db_();
    if (db.getSheetByName('Personal_Guide')) {
      table_(db, 'Personal_Guide', personalHeaders_());
      return;
    }
    const sheet = db.insertSheet('Personal_Guide');
    const rows = [
      personalHeaders_(),
      ...personalPrinciples_().map(([key, practice]) => [false, '', '', '', key, practice])
    ];
    sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    sheet.setFrozenRows(1);
    SpreadsheetApp.flush();
  });
}
function personalHeaders_() {
  return ['active', 'goal', 'next_step', 'activity_id', 'principle', 'practice'];
}

function personalGuide_(c, accepted, writable, tasks) {
  const open = yBool_(c.cfg.FEATURE_TASKS_FOCUS_ENABLED)
    ? tasks.filter((task) => task.status === 'OPEN' && (!task.date || task.date <= c.today)).length
    : 0;
  const logged = accepted.filter(
    (event) => event.local_date === c.today && event.event_type !== 'ACTIVITY_MISSED'
  ).length;
  const intention = String(c.cfg.DAILY_INTENTION || '')
    .trim()
    .slice(0, 240);
  const rules = personalPrinciples_();
  const fallback = {
    goal: '',
    activity: '',
    why: logged + (logged === 1 ? ' entry' : ' entries') + ' today · ' + open + ' open commitments',
    action:
      open > 1
        ? 'You have ' + open + ' open commitments. Which one gets the next 15 minutes?'
        : open
          ? 'One commitment is open. What could you finish in 15 minutes?'
          : intention ||
            (logged
              ? 'What helped you make time today?'
              : 'What would you like to remember about today?'),
    ai: false,
    principles: rules.map(([, text]) => text)
  };
  const clock = Utilities.formatDate(new Date(), c.tz, 'HH:mm').split(':').map(Number);
  const minute = clock.length === 2 ? clock[0] * 60 + clock[1] : new Date().getHours() * 60;
  const next = localNext_(c, accepted, tasks, minute);
  if (next)
    Object.assign(fallback, {
      activity: next.activity,
      action: next.action,
      why: next.why + ' · ' + fallback.why
    });
  try {
    if (!c.db.getSheetByName('Personal_Guide')) return fallback;
    const plan = table_(c.db, 'Personal_Guide', personalHeaders_()).rows.find(
      (row) => yBool_(row.active) && String(row.goal).trim()
    );
    if (!plan) return fallback;
    const [key, practice] = rules.find(([code]) => code === plan.principle) || rules[0];
    const goal = String(plan.goal).trim().slice(0, 240);
    const step = String(plan.next_step || '')
      .trim()
      .slice(0, 240);
    const activity = c.activities.find((a) => a.id === plan.activity_id);
    if (plan.activity_id && !activity) return fallback;
    if (activity) {
      const weekday = String(new Date(c.today).getUTCDay() || 7);
      const start = Number(activity.startMinute) || 0,
        end = Number(activity.endMinute) || 1440;
      const outside = start > end ? minute > end && minute < start : minute < start || minute > end;
      const closed = accepted.some(
        (row) =>
          row.local_date === c.today &&
          row.activity_id === activity.id &&
          row.event_type === 'ACTIVITY_MISSED'
      );
      if (
        closed ||
        (activity.days &&
          !activity.days
            .split(',')
            .map((s) => s.trim())
            .includes(weekday)) ||
        (outside &&
          !accepted.some((row) => row.local_date === c.today && row.activity_id === activity.id))
      )
        return fallback;
    }
    const todayMs = Date.parse(c.today);
    const days = new Set(
      activity
        ? accepted
            .filter(
              (row) =>
                row.activity_id === activity.id &&
                row.event_type !== 'ACTIVITY_MISSED' &&
                row.local_date <= c.today &&
                todayMs - Date.parse(row.local_date) < 7 * 86400000
            )
            .map((row) => row.local_date)
        : []
    );
    const prevDays = new Set(
      activity
        ? accepted
            .filter((row) => {
              const age = todayMs - Date.parse(row.local_date);
              return (
                row.activity_id === activity.id &&
                row.event_type !== 'ACTIVITY_MISSED' &&
                age >= 7 * 86400000 &&
                age < 14 * 86400000
              );
            })
            .map((row) => row.local_date)
        : []
    );
    const dueCommitments = tasks.filter(
      (t) => t.status === 'OPEN' && (!t.date || t.date <= c.today)
    ).length;
    const observed = days.has(c.today);
    if (next?.urgent && next.activity !== activity?.id) return fallback;
    const delta = activity ? days.size - prevDays.size : null;
    const deltaNote =
      delta === null
        ? ''
        : delta > 0
          ? ' · up +' + delta + ' vs prior week'
          : delta < 0
            ? ' · ' + delta + ' vs prior week'
            : ' · steady vs prior week';
    const why = activity
      ? activity.name + ' · logged on ' + days.size + ' of the last 7 days' + deltaNote
      : 'Current priority · ' + logged + ' logged today · ' + dueCommitments + ' due';
    const family = worldSync_().memory;
    const shared = Array.isArray(family) && family.includes(c.today);
    const reflection = c.activities.find((a) => a.type === 'TEXT');
    const action = observed
      ? 'You recorded ' + activity.name + ' today. What made it possible?'
      : step ||
        String(plan.practice || '')
          .trim()
          .slice(0, 240) ||
        practice;
    const result = {
      ...fallback,
      goal,
      activity: observed ? reflection?.id || '' : activity?.id || '',
      why,
      action: (action + (shared ? ' Leave time to revisit today’s shared memory.' : '')).slice(
        0,
        600
      )
    };
    if (writable && !(step && !observed)) {
      const hr = Math.floor(minute / 60);
      const dayWindow = hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : hr < 21 ? 'evening' : 'night';
      const digital =
        typeof readDigitalSummary_ === 'function' ? readDigitalSummary_(c, c.today) : null;
      const advice = personalAdvice_(
        c,
        {
          principle: key,
          dayWindow,
          daysLogged: activity ? days.size : null,
          previousWeekDays: activity ? prevDays.size : null,
          momentumDelta: delta,
          loggedToday: observed,
          todayCount: logged,
          dueCommitments,
          digitalWorthNo: digital ? digital.worthNoCount : 0,
          familyMemoryToday: shared
        },
        rules
      );
      if (advice) {
        result.action = advice;
        result.ai = true;
      }
    }
    return result;
  } catch (_) {
    return { ...fallback, why: 'Check Personal_Guide setup' };
  }
}
