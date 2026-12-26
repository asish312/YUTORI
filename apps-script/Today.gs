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
    guide: day === c.today ? personalGuide_(c, accepted, writable) : null,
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

function personalGuide_(c, accepted, writable) {
  const rules = personalPrinciples_();
  const fallback = {
    goal: '',
    activity: '',
    why: 'One small step',
    action: rules[0][1],
    ai: false,
    principles: rules.map(([, text]) => text)
  };
  try {
    if (!c.db.getSheetByName('Personal_Guide')) return fallback;
    const plan = table_(c.db, 'Personal_Guide', personalHeaders_()).rows.find(
      (row) => yBool_(row.active) && String(row.goal).trim()
    );
    if (!plan) return fallback;
    const [key, practice] = rules.find(([code]) => code === plan.principle) || rules[0];
    const goal = String(plan.goal).trim().slice(0, 240);
    const step = String(plan.next_step).trim().slice(0, 240);
    const activity = c.activities.find((a) => a.id === plan.activity_id);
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
    const todayLogs = accepted.filter(
      (row) => row.local_date === c.today && row.event_type !== 'ACTIVITY_MISSED'
    ).length;
    const dueCommitments = readCommitments_(c, c.today).filter(
      (t) => t.status === 'OPEN' && (!t.date || t.date <= c.today)
    ).length;
    const observed = days.has(c.today);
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
      : 'Current priority · ' + todayLogs + ' logged today · ' + dueCommitments + ' due';
    const family = worldSync_().memory;
    const shared = Array.isArray(family) && family.includes(c.today);
    const action = observed
      ? 'Strong rhythm today (' +
        todayLogs +
        ' logged). Stretch: capture one lesson that worked and protect one notch higher tomorrow.'
      : (step ? step + ' · ' : '') +
        (delta !== null && delta < 0
          ? 'Momentum dipped this week — reclaim one crisp 10-minute rep today. '
          : '') +
        practice;
    const result = {
      ...fallback,
      goal,
      activity: activity ? activity.id : '',
      why,
      action: action + (shared ? ' Leave time to revisit today’s shared memory.' : '')
    };
    if (writable) {
      const hr = new Date().getHours();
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
          todayCount: todayLogs,
          dueCommitments,
          digitalWorthNo: digital ? digital.worthNoCount : 0,
          familyMemoryToday: shared
        },
        rules
      );
      if (advice) {
        result.action = (step && !observed ? step + ' · ' : '') + advice;
        result.ai = true;
      }
    }
    return result;
  } catch (_) {
    return { ...fallback, why: 'Check Personal_Guide setup' };
  }
}
