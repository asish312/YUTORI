/** Historical evidence read model: bounded scope, no invented values or unit conversion. */
function rhythmEvidence_(activityId, end, days) {
  const c = context_();
  end = yDate_(end);
  if (end > c.today || ![7, 30, 90].includes(days)) throw Error('Invalid history range.');
  const activity = c.activities.find((a) => a.id === activityId && a.type === 'NUMBER');
  if (!activity) throw Error('Unknown numeric activity.');
  const last = Date.parse(end + 'T00:00:00Z'),
    first = last - (days - 1) * 86400000;
  const keys = Array.from({ length: days }, (_, i) =>
    new Date(first + i * 86400000).toISOString().slice(0, 10)
  );
  const grouped = new Map(keys.map((key) => [key, []]));
  for (const row of acceptedActivityEvents_(c)) {
    if (row.activity_id !== activityId || !grouped.has(row.local_date)) continue;
    if (
      row.unit !== activity.unit ||
      typeof row.value_number === 'boolean' ||
      row.value_number === null ||
      String(row.value_number).trim() === '' ||
      !Number.isFinite(Number(row.value_number))
    ) {
      throw Error('Incompatible history. Review units and numeric evidence before comparison.');
    }
    grouped.get(row.local_date).push(row);
  }
  return {
    reflections: weeklySignals_(c, keys.slice(-7)),
    activityId,
    unit: activity.unit,
    aggregation: activity.aggregation,
    points: keys.map((date) => {
      const value = yAggregate_(activity, grouped.get(date));
      return {
        date,
        value: typeof value.value === 'number' && Number.isFinite(value.value) ? value.value : null,
        count: value.count
      };
    })
  };
}

/** Optional sources stay independent of the activity series. */
function weeklySignals_(c, days) {
  const lines = [];
  const valid = (r) =>
    !yBool_(r.is_test) &&
    !String(r.source || '').startsWith('TEST') &&
    (!r.quality_status || String(r.quality_status).toUpperCase() === 'VALID');
  try {
    if (c.db.getSheetByName('Digital_Discipline')) {
      const rows = table_(c.db, 'Digital_Discipline', ['local_date']).rows;
      const sessions = rows.filter(
        (r) =>
          valid(r) &&
          days.includes(date_(r.local_date, c.tz)) &&
          String(r.Worth || r.worth || '')
            .trim()
            .toLowerCase() === 'no'
      );
      if (sessions.length)
        lines.push(
          sessions.length +
            (sessions.length === 1 ? ' session' : ' sessions') +
            ' marked “Worth: No”. What could you shorten next time?'
        );
    }
  } catch (_) {}
  try {
    if (c.db.getSheetByName('Newspaper_Subscriptions')) {
      const subs = table_(c.db, 'Newspaper_Subscriptions', ['subscription_id', 'end_date']).rows;
      const end = days[days.length - 1];
      const active = subs
        .filter(
          (r) =>
            valid(r) &&
            r.subscription_id &&
            (!r.start_date || date_(r.start_date, c.tz) <= end) &&
            date_(r.end_date, c.tz) >= end
        )
        .sort((a, b) => date_(a.end_date, c.tz).localeCompare(date_(b.end_date, c.tz)))[0];
      if (active) {
        const expiry = yDate_(date_(active.end_date, c.tz));
        const extended =
          active.extension_days ??
          active.missed_day_extension_count ??
          active.missed_days_extension;
        const count = String(extended ?? '').trim();
        let line = 'Newspaper · ' + String(active.subscription_id).slice(0, 60) + ' ends ' + expiry;
        if (/^\d{1,5}$/.test(count))
          line += ' · ' + count + ' extension ' + (Number(count) === 1 ? 'day' : 'days');
        if (c.db.getSheetByName('Newspaper_Delivery_Log')) {
          const missed = new Set();
          for (const r of table_(c.db, 'Newspaper_Delivery_Log', [
            'subscription_id',
            'local_date',
            'delivery_status'
          ]).rows) {
            if (
              valid(r) &&
              r.subscription_id === active.subscription_id &&
              days.includes(date_(r.local_date, c.tz)) &&
              String(r.delivery_status).trim().toUpperCase() === 'NO'
            )
              missed.add(date_(r.local_date, c.tz));
          }
          if (missed.size) line += ' · ' + missed.size + ' missed this week';
        }
        lines.push(line);
      }
    }
  } catch (_) {}
  return lines;
}
