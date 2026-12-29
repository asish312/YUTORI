function aiEnabled_(c) {
  return (
    yBool_(c.cfg.GEMINI_ENABLED) &&
    yBool_(c.cfg.AI_CAPTURE_ENABLED) &&
    !!owner_().getProperty('GEMINI_API_KEY')
  );
}
/** Optional Gemini. Only owner-approved activities; no personal history in capture requests. */
function proposeCapture(text, day) {
  const c = context_();
  writeEnabled_(c);
  if (!aiEnabled_(c)) throw Error('AI capture is disabled.');
  const props = owner_(),
    key = props.getProperty('GEMINI_API_KEY'),
    model = String(c.cfg.GEMINI_MODEL || '');
  if (!/^[a-zA-Z0-9_.-]+$/.test(model)) throw Error('Configure GEMINI_MODEL.');
  text = yText_(text, 2000);
  day = yDate_(day || c.today);
  const allowed = c.activities
    .filter((a) => a.ai)
    .map(({ id, name, unit, type, options, aliases }) => ({
      id,
      name,
      unit,
      type,
      options,
      aliases
    }));
  const instruction =
    String(c.cfg.AI_CAPTURE_PROMPT || '') +
    '\nInterpret only explicit user requests. Return JSON {"message":"short summary","operations":[{"action":"log","activity":"ID","date":"YYYY-MM-DD","value":number or string,"notes":""} or {"action":"task","title":"text","date":"YYYY-MM-DD or empty"}]}. Max 8. Today ' +
    c.today +
    '. Selected date ' +
    day +
    '. No deletion or arbitrary commands. Allowed activities: ' +
    JSON.stringify(allowed);
  const p = requestGuidanceJson_(c, props, model, key, instruction, text);
  if (!Array.isArray(p.operations) || p.operations.length > 8)
    throw Error('Invalid AI operations.');
  const operations = p.operations.map((op) => {
    let out;
    if (op.action === 'log') {
      if (!allowed.some((a) => a.id === op.activity)) throw Error('Activity not approved for AI.');
      const r = yValidate_(op, c.activities, c.today);
      out = {
        action: 'log',
        activity: r.activity,
        date: r.date,
        value: r.value,
        notes: r.notes,
        id: Utilities.getUuid()
      };
    } else if (op.action === 'task') {
      if (!yBool_(c.cfg.FEATURE_TASKS_FOCUS_ENABLED)) throw Error('Tasks disabled.');
      out = {
        action: 'task',
        title: yText_(op.title, 240),
        date: op.date ? yDate_(op.date) : '',
        id: Utilities.getUuid()
      };
    } else throw Error('Unsupported AI action.');
    CacheService.getUserCache().put('proposal:' + out.id, JSON.stringify(out), 600);
    return out;
  });
  return {
    message: typeof p.message === 'string' ? p.message.slice(0, 500) : 'Review before saving.',
    operations
  };
}
function confirmOperation_(c, id) {
  const encoded = CacheService.getUserCache().get('proposal:' + id);
  if (!encoded) {
    const prior = confirmedActivityReceipt_(c, id) || confirmedCommitmentReceipt_(c, id);
    if (prior) return prior;
    throw Error('Proposal expired. Prepare it again.');
  }
  const saved = JSON.parse(encoded);
  if (saved.action === 'log') {
    if (!c.activities.some((a) => a.id === saved.activity && a.ai))
      throw Error('AI access disabled for this activity.');
    return insertEvent_(c, saved, 'AI_CONFIRMED', id);
  }
  if (saved.action === 'task') return createTask_(c, saved, 'AI_CONFIRMED');
  throw Error('Unsupported operation.');
}
function confirmOperation(op) {
  return mutation_('ai.confirm', (c) => {
    if (!aiEnabled_(c)) throw Error('AI capture disabled.');
    return confirmOperation_(c, yRequestId_(op.id));
  });
}
/** Compact per-item receipts; explicit approval only. Accepted operations are replay-safe. */
function confirmOperations(ids) {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 8)
    throw Error('Select 1–8 proposed updates.');
  ids = ids.map(yRequestId_);
  if (new Set(ids).size !== ids.length) throw Error('Duplicate proposal IDs.');
  return mutation_(
    'ai.confirmBatch',
    (c) => {
      if (!aiEnabled_(c)) throw Error('AI capture disabled.');
      const results = ids.map((id) => {
        try {
          return { id, ok: true, receipt: confirmOperation_(c, id) };
        } catch (e) {
          return { id, ok: false, message: String(e.message || e).slice(0, 220) };
        }
      });
      return { results };
    },
    ids.length
  );
}

function requestGuidanceJson_(c, props, model, key, instruction, text) {
  locked_(() => {
    const prop = 'YUTORI_AI_USAGE',
      raw = props.getProperty(prop);
    let usage = null;
    if (raw) {
      try {
        usage = JSON.parse(raw);
      } catch (_) {
        throw Error('AI quota unavailable.');
      }
      if (
        !usage ||
        typeof usage.day !== 'string' ||
        !Number.isInteger(usage.count) ||
        usage.count < 0
      )
        throw Error('AI quota unavailable.');
    }
    const legacy = Number(props.getProperty('AI_USAGE_' + c.today) || 0),
      count = Math.max(usage && usage.day >= c.today ? usage.count : 0, legacy),
      limit = Number(c.cfg.GEMINI_MAX_DAILY_CALLS);
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      !Number.isInteger(count) ||
      count < 0 ||
      count >= limit
    )
      throw Error('Daily AI limit reached or invalid.');
    props.setProperty(
      prop,
      JSON.stringify({ day: usage && usage.day > c.today ? usage.day : c.today, count: count + 1 })
    );
  });
  const res = UrlFetchApp.fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
    {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({
        systemInstruction: { parts: [{ text: instruction }] },
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 2048 }
      }),
      muteHttpExceptions: true
    }
  );
  if (res.getResponseCode() !== 200)
    throw Error('AI provider returned ' + res.getResponseCode() + '. Manual capture still works.');
  let p;
  try {
    const j = JSON.parse(res.getContentText());
    p = JSON.parse(
      j.candidates[0].content.parts
        .filter((x) => x.text && !x.thought)
        .map((x) => x.text)
        .join('')
    );
  } catch (e) {
    throw Error('AI did not return a valid proposal.');
  }
  return p;
}

// A distinct opt-in from capture. Only categorical signals go to Gemini.
function personalAdvice_(c, signals, rules) {
  try {
    const props = owner_();
    if (!yBool_(c.cfg.GEMINI_ENABLED) || props.getProperty('DAILY_GUIDANCE_CONSENT') !== 'TRUE')
      return '';
    const model = String(c.cfg.GEMINI_MODEL || ''),
      key = props.getProperty('GEMINI_API_KEY');
    if (!key || !/^[a-zA-Z0-9_.-]+$/.test(model)) return '';
    const cache = 'YUTORI_DAILY_PRACTICE',
      text = JSON.stringify(signals);
    const prior = locked_(() => {
      const old = JSON.parse(props.getProperty(cache) || 'null');
      if (old && old.day === c.today) return old;
      props.setProperty(cache, JSON.stringify({ day: c.today }));
      return null;
    });
    if (prior) return prior.context === text ? prior.action : '';
    const instruction =
      String(
        c.cfg.DAILY_GUIDANCE_PROMPT ||
          'Give one practical, optional next step suitable for the time left today.'
      ).slice(0, 650) +
      '\nReturn only JSON {"action":"one sentence, up to 28 words"}. Use only supplied counts. No inference of causes, diagnoses, invented facts or guilt. No medical or financial advice. Principle: ' +
      (rules.find(([code]) => code === signals.principle)?.[1] || '');
    const answer = requestGuidanceJson_(c, props, model, key, instruction, text);
    if (typeof answer.action !== 'string' || !answer.action.trim() || answer.action.length > 420)
      return '';
    props.setProperty(
      cache,
      JSON.stringify({ day: c.today, context: text, action: answer.action })
    );
    return answer.action;
  } catch (_) {
    return '';
  }
}

// On demand only. Derive the summary on the server. The client cannot supply a prompt or records.
function guidePerspective(page) {
  const angles = {
    today: 'What could wait today?',
    life: 'Reduce the scope of one commitment.',
    journey: 'Suggest a small next step between recording and reflection.',
    rhythm: 'What observation would help test a pattern without assuming causation?',
    journal: 'Offer one question that could reveal what made something easier.'
  };
  if (typeof page !== 'string' || !Object.prototype.hasOwnProperty.call(angles, page)) return '';
  const props = owner_();
  if (props.getProperty('DAILY_GUIDANCE_CONSENT') !== 'TRUE') return '';
  const c = context_();
  const key = props.getProperty('GEMINI_API_KEY'),
    model = String(c.cfg.GEMINI_MODEL || '');
  if (
    !key ||
    !yBool_(c.cfg.GEMINI_ENABLED) ||
    !/^[a-zA-Z0-9_.-]+$/.test(model) ||
    !yBool_(c.cfg.SYSTEM_ENABLED) ||
    yBool_(c.cfg.DRY_RUN_MODE) ||
    c.cfg.YUTORI_CONTRACT !== '0.2-staging'
  )
    return '';
  const days = new Set(),
    today = new Set();
  const allowed = new Set(c.activities.filter((a) => a.ai).map((a) => a.id));
  for (const e of acceptedActivityEvents_(c)) {
    const age = (Date.parse(c.today) - Date.parse(e.local_date)) / 86400000;
    if (!allowed.has(e.activity_id) || e.event_type === 'ACTIVITY_MISSED' || age < 0 || age >= 7)
      continue;
    days.add(age);
    if (!age) today.add(e.activity_id);
  }
  const due = yBool_(c.cfg.FEATURE_TASKS_FOCUS_ENABLED)
    ? readCommitments_(c, c.today).filter((t) => t.status === 'OPEN' && t.date && t.date <= c.today)
        .length
    : 0;
  const text = JSON.stringify({
    daysWithEntries: days.size,
    activitiesToday: today.size,
    due,
    period: Number(Utilities.formatDate(new Date(), c.tz, 'H')) < 12 ? 'morning' : 'later'
  });
  const cache = CacheService.getUserCache(),
    slot = 'perspective-' + page + '-' + c.today + '-' + text;
  const prior = cache.get(slot);
  if (prior) return prior;
  try {
    const instruction =
      String(c.cfg.PERSPECTIVE_PROMPT || 'Offer a different, practical perspective.').slice(
        0,
        500
      ) +
      ' ' +
      angles[page] +
      ' Return JSON {"action":"one optional question or suggestion under 30 words"}. Counts cover permitted observations only. No diagnoses, causal claims, invented events, medical or financial advice.';
    const result = requestGuidanceJson_(c, props, model, key, instruction, text);
    if (typeof result?.action !== 'string' || !result.action.trim() || result.action.length > 320)
      return '';
    cache.put(slot, result.action, 3600);
    return result.action;
  } catch (_) {
    return '';
  }
}
