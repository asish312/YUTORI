import { formatDay, formatValue, unitLabel } from '../../shared/presentation/index.mjs';
import { button, el, field, submitButton } from '../../shared/ui/index.mjs';
/** @typedef {import('../../../contracts/api.mjs').Snapshot['activities'][number]} Activity */
/** @typedef {import('../../../contracts/api.mjs').Input<'capture.log'>} CaptureDraft */
/** @param {import('../../shared/api/index.mjs').Client} client @param {CaptureDraft} draft */
export function logActivity(client, draft) {
  return client.call('capture.log', draft);
}
/** @param {Activity} a */
export function presets(a) {
  const values =
    a.unit === 'MINUTES'
      ? [5, 10, 15, 30, 60]
      : a.unit === 'HOURS'
        ? [0.5, 1, 2, 4, 8]
        : a.unit === 'LITRES'
          ? [0.2, 0.25, 0.5, 0.75, 1]
          : a.unit === 'STEPS'
            ? [1000, 2500, 5000, 7500, 10000]
            : [];
  return values.filter((n) => n >= a.minimum && n <= a.maximum);
}
// Wall-clock duration only. Nothing besides the reviewed duration is sent.
/** @param {string} start @param {string} end */
export function sleepMinutes(start, end) {
  const minute = /** @param {string} s */ (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  return (minute(end) - minute(start) + 1440) % 1440;
}
/** @param {Activity} activity @param {string} date @param {string} today @param {(draft:CaptureDraft)=>Promise<'saved'|'edit'|'retry'>} onSave @param {number} [initial] */
export function captureForm(activity, date, today, onSave, initial) {
  const form = el('form', '', 'entry-form'),
    day = el('input'),
    notes = el('textarea');
  day.type = 'date';
  day.required = true;
  day.value = date;
  day.max = today;
  notes.maxLength = 1000;
  notes.rows = 2;
  const options = el('details', '', 'entry-options'),
    summary = el('summary');
  function caption() {
    summary.textContent =
      (day.value === today
        ? 'Today'
        : day.value
          ? formatDay(day.value, { dateStyle: 'medium' })
          : 'Choose date') + (notes.value.trim() ? ' · Note added' : ' · Add note');
  }
  caption();
  day.oninput = notes.oninput = caption;
  day.addEventListener('invalid', () => {
    options.open = true;
  });
  options.append(summary, field('Date', day), field('Optional note', notes));
  const save = submitButton('Save');
  save.setAttribute('aria-label', 'Save observation');
  const controls = el('fieldset', '', 'entry-controls');
  controls.setAttribute('aria-label', activity.name);
  const numeric = activity.type === 'NUMBER';
  let choice = '';
  const number = el('input'),
    text = el('textarea');
  if (numeric) {
    number.type = 'number';
    number.step = 'any';
    number.inputMode = activity.minimum < 0 ? 'text' : 'decimal';
    number.required = true;
    number.min = String(activity.minimum);
    number.max = String(activity.maximum);
    number.placeholder = '—';
    if (initial !== undefined) number.value = String(initial);
    const unit = unitLabel(activity.unit);
    number.setAttribute('aria-label', activity.name + ' ' + unit);
    const dial = el('div', '', 'amount-dial'),
      center = el('label');
    center.append(number, el('span', unit));
    const step =
      activity.unit === 'LITRES'
        ? 0.05
        : activity.unit === 'HOURS'
          ? 0.25
          : activity.unit === 'STEPS'
            ? 100
            : 1;
    const picks = el('div', '', 'amount-picks');
    const choices = presets(activity);
    const bedtime = el('input'),
      wake = el('input');
    function sync(fromClock = false) {
      if (!fromClock) bedtime.value = wake.value = '';
      Array.from(picks.children).forEach((b, i) =>
        b.setAttribute('aria-pressed', String(choices[i] === number.valueAsNumber))
      );
    }
    number.oninput = () => sync();
    for (const n of choices)
      picks.append(
        button(n.toLocaleString(), () => {
          number.value = String(n);
          sync();
        })
      );
    /** @param {number} sign */
    function nudge(sign) {
      const b = button(sign === 1 ? '+' : '−', () => {
        const prior = Number.isFinite(number.valueAsNumber) ? number.valueAsNumber : 0;
        number.value = String(
          Math.max(
            activity.minimum,
            Math.min(activity.maximum, Number((prior + sign * step).toFixed(6)))
          )
        );
        sync();
      });
      b.setAttribute(
        'aria-label',
        (sign === 1 ? 'Increase' : 'Decrease') + ' by ' + step + ' ' + unit
      );
      return b;
    }
    dial.append(nudge(-1), center, nudge(1));
    controls.append(dial);
    sync();
    if (choices.length) controls.append(picks);
    const current = el('small', '', 'amount-context');
    function describe() {
      const actual =
        day.value === date && typeof activity.value === 'number'
          ? formatValue(activity.value, activity.unit)
          : '';
      current.textContent =
        activity.aggregation === 'SUM'
          ? actual
            ? 'Add to ' + actual
            : 'Add a session'
          : actual
            ? 'Update from ' + actual
            : 'Record latest value';
    }
    day.addEventListener('input', describe);
    describe();
    controls.append(current);
    if (
      ['HOURS', 'MINUTES'].includes(activity.unit) &&
      /\bsleep\b/i.test(activity.name + ' ' + activity.aliases)
    ) {
      const clock = el('details', '', 'sleep-time');
      bedtime.type = wake.type = 'time';
      const pair = el('div');
      pair.append(field('Fell asleep', bedtime), field('Woke up', wake));
      clock.append(
        el('summary', 'Use bedtime and wake time'),
        pair,
        el('small', 'Check the duration above. Adjust for breaks or clock changes.')
      );
      controls.append(clock);
      bedtime.oninput = wake.oninput = () => {
        const minutes = sleepMinutes(bedtime.value, wake.value);
        number.value =
          bedtime.value && wake.value && minutes
            ? String(activity.unit === 'MINUTES' ? minutes : Number((minutes / 60).toFixed(4)))
            : '';
        sync(true);
      };
    }
  } else if (activity.type === 'TEXT') {
    text.rows = 3;
    text.required = true;
    text.maxLength = 2000;
    text.placeholder = 'Write a few words…';
    text.setAttribute('aria-label', activity.name);
    controls.append(text);
  } else {
    const values = activity.type === 'CHECK' ? ['COMPLETED', 'MISSED_CONFIRMED'] : activity.options;
    const rows = el('div', '', 'entry-choices');
    for (const item of values) {
      const label =
        item === 'COMPLETED' ? 'Completed' : item === 'MISSED_CONFIRMED' ? 'Missed' : item;
      const b = button(label, () => {
        choice = item;
        for (const option of Array.from(rows.children))
          option.setAttribute('aria-pressed', String(option === b));
        save.disabled = false;
        if (activity.type === 'CHECK') form.requestSubmit(save);
      });
      b.setAttribute('aria-pressed', 'false');
      rows.append(b);
    }
    controls.append(rows);
    if (activity.type === 'CHECK') {
      save.hidden = true;
      controls.append(el('small', 'Tap a choice to save. You can undo it.'));
    }
    save.disabled = true;
  }
  const header = el('div', '', 'entry-top-date');
  header.append(options);
  const footer = el('div', '', 'entry-footer');
  footer.append(save);
  form.append(header, controls, footer);
  const requestId =
    crypto.randomUUID?.() || 'web-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  /** @type {CaptureDraft|null} */ let submitted = null;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (save.disabled) return;
    if (!submitted && activity.type === 'TEXT' && !text.value.trim()) {
      text.focus();
      return;
    }
    const draft = submitted ?? {
      requestId,
      activityId: activity.id,
      date: day.value,
      value: numeric ? number.valueAsNumber : activity.type === 'TEXT' ? text.value : choice,
      notes: notes.value
    };
    submitted = draft;
    controls.disabled = day.disabled = notes.disabled = save.disabled = true;
    save.hidden = false;
    save.textContent = 'Saving…';
    const outcome = await onSave(draft);
    if (outcome === 'saved') return;
    if (outcome === 'edit') {
      submitted = null;
      controls.disabled = day.disabled = notes.disabled = false;
    }
    save.disabled = false;
    save.textContent = outcome === 'edit' ? 'Save' : 'Retry';
    save.setAttribute(
      'aria-label',
      outcome === 'edit' ? 'Save observation' : 'Retry same observation'
    );
  });
  return form;
}

/** @param {import('../../../contracts/api.mjs').Snapshot['events'][number]} event @param {string} name @param {(reason:string)=>Promise<void>} save */
export function correctionForm(event, name, save) {
  const form = el('form'),
    reason = el('textarea'),
    submit = submitButton('Exclude this observation');
  reason.required = true;
  reason.maxLength = 240;
  reason.rows = 3;
  form.append(
    el('p', name + ' · ' + String(event.value) + ' ' + event.unit, 'correction-value'),
    el(
      'p',
      'The original record and reason remain in the ledger. This observation will no longer contribute to totals or trends. To correct a value, exclude it and log the correct one.',
      'sub'
    ),
    field('Why exclude this record?', reason),
    submit
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submit.disabled || !reason.value.trim()) return;
    submit.disabled = true;
    reason.disabled = true;
    try {
      await save(reason.value);
    } finally {
      submit.disabled = false;
    }
  });
  return form;
}
