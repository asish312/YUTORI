/** Pure domain rules, shared by all capture sources. */
function yBool_(v) {
  return v === true || String(v).toUpperCase() === 'TRUE';
}
function yDate_(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw Error('Use YYYY-MM-DD.');
  const d = new Date(v + 'T00:00:00Z');
  if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== v)
    throw Error('Invalid calendar date.');
  return v;
}
function ySerial_(v) {
  return (+new Date(yDate_(v) + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 86400000;
}
function yText_(v, max) {
  if (typeof v !== 'string' || !v.trim() || v.trim().length > max)
    throw Error('Invalid text (maximum ' + max + ' characters).');
  return v.trim();
}
function ySafeCell_(v) {
  return typeof v === 'string' && /^[\s]*[=+\-@]/.test(v) ? "'" + v : v;
}
function yActivities_(rows, cfg) {
  const seen = new Set();
  return rows
    .filter((r) => r.activity_id)
    .map((r) => {
      const id = String(r.activity_id);
      if (!/^[A-Z][A-Z0-9_]{0,63}$/.test(id) || seen.has(id))
        throw Error('Invalid or duplicate activity ID.');
      seen.add(id);
      const unit = String(r.target_unit || '');
      const type = String(r.input_type || (unit === 'COMPLETION' ? 'CHECK' : 'NUMBER'));
      const aggregation = String(r.aggregation_rule || 'LATEST');
      if (
        !['NUMBER', 'CHECK', 'SELECT', 'TEXT'].includes(type) ||
        !['SUM', 'LATEST', 'COUNT'].includes(aggregation) ||
        (aggregation === 'SUM' && type !== 'NUMBER')
      )
        throw Error('Invalid input/aggregation for ' + id);
      const options = String(r.allowed_values || '')
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);
      if (type === 'SELECT' && !options.length) throw Error('Missing options for ' + id);
      const target =
        r.target_value === '' || r.target_value == null ? null : Number(r.target_value);
      return {
        id,
        name: String(r.activity_name || id),
        domain: String(r.domain || ''),
        dimension: String(r.life_dimension || '').trim() || defaultDimension_(r.domain),
        unit,
        type,
        aggregation,
        options,
        target: Number.isFinite(target) ? target : null,
        enabled: yBool_(r.enabled) && (!r.feature_flag || yBool_(cfg[r.feature_flag])),
        startMinute: r.schedule_start_minute,
        endMinute: r.schedule_end_minute,
        grace: r.grace_period_minutes,
        quick: r.quick_capture === '' || r.quick_capture == null ? true : yBool_(r.quick_capture),
        icon: String(r.display_icon || ''),
        aliases: String(r.aliases || ''),
        days: String(r.applicable_days || ''),
        ai: yBool_(r.ai_access),
        minimum: r.min_value === '' || r.min_value == null ? 0 : Number(r.min_value),
        maximum: r.max_value === '' || r.max_value == null ? 1e9 : Number(r.max_value)
      };
    })
    .filter((r) => r.enabled);
}
function yValidate_(input, activities, today) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Invalid request.');
  const date = yDate_(input.date || today);
  if (date > today) throw Error('Activity date cannot be in the future.');
  const a = activities.find((a) => a.id === input.activity);
  if (!a) throw Error('Unknown or disabled activity.');
  let value = input.value;
  if (a.type === 'NUMBER') {
    if (
      value === '' ||
      value === null ||
      (typeof value === 'string' && !value.trim()) ||
      typeof value === 'boolean' ||
      !['string', 'number'].includes(typeof value)
    )
      throw Error('Enter a number.');
    value = Number(value);
    if (
      !Number.isFinite(value) ||
      !Number.isFinite(a.minimum) ||
      !Number.isFinite(a.maximum) ||
      value < a.minimum ||
      value > a.maximum
    )
      throw Error('Value outside configured range.');
  } else if (a.type === 'CHECK') {
    if (!['COMPLETED', 'MISSED_CONFIRMED'].includes(value))
      throw Error('Choose completed or confirmed missed.');
  } else if (a.type === 'SELECT') {
    if (!a.options.includes(value)) throw Error('Choose a configured option.');
  } else value = yText_(value, 2000);
  return {
    activity: a.id,
    date,
    value,
    notes: input.notes ? yText_(input.notes, 1000) : '',
    unit: a.unit,
    domain: a.domain,
    type: a.type
  };
}
function yAggregate_(activity, rows) {
  const records = rows.filter(
    (r) =>
      r.activity_id === activity.id &&
      r.quality_status === 'VALID' &&
      !String(r.source || '').startsWith('TEST')
  );
  if (!records.length) return { value: null, count: 0 };
  if (activity.aggregation === 'COUNT') return { value: records.length, count: records.length };
  if (activity.aggregation === 'SUM') {
    const numbers = records.filter(
      (r) =>
        r.value_number !== '' && r.value_number != null && Number.isFinite(Number(r.value_number))
    );
    return {
      value: numbers.length ? numbers.reduce((s, r) => s + Number(r.value_number), 0) : null,
      count: records.length
    };
  }
  const last = records[records.length - 1];
  if (activity.type === 'CHECK')
    return {
      value:
        last.event_type === 'ACTIVITY_MISSED'
          ? 'MISSED_CONFIRMED'
          : last.event_type === 'ACTIVITY_COMPLETION'
            ? 'COMPLETED'
            : null,
      count: records.length
    };
  return {
    value:
      activity.type === 'NUMBER'
        ? last.value_number === '' || last.value_number == null
          ? null
          : Number(last.value_number)
        : String(last.value_text || ''),
    count: records.length
  };
}
function yRequestId_(v) {
  if (typeof v !== 'string' || !/^[A-Za-z0-9_.:-]{8,150}$/.test(v))
    throw Error('Invalid request ID.');
  return v;
}

function defaultDimension_(domain) {
  const key = String(domain || '')
    .trim()
    .toUpperCase();
  return (
    new Map([
      ['HEALTH', 'Health'],
      ['HABITS', 'Habits'],
      ['HABIT', 'Habits'],
      ['FOCUS', 'Focus'],
      ['HOUSEHOLD', 'Household']
    ]).get(key) || ''
  );
}
