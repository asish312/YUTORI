import { el, field, submitButton } from '../../shared/ui/index.mjs';
/** @typedef {import('../../../contracts/api.mjs').Input<'commitment.create'>} TaskDraft */
/** @param {import('../../shared/api/index.mjs').Client} client @param {TaskDraft} draft */
export function createCommitment(client, draft) {
  return client.call('commitment.create', draft);
}
/** @param {import('../../shared/api/index.mjs').Client} client @param {import('../../../contracts/api.mjs').Input<'commitment.status'>} draft */
export function changeCommitment(client, draft) {
  return client.call('commitment.status', draft);
}
/** @param {string} date @param {(draft:TaskDraft,submit:HTMLButtonElement)=>Promise<void>} onSave @param {string} [initial] */
export function commitmentForm(date, onSave, initial = '') {
  const form = el('form'),
    title = el('textarea'),
    day = el('input'),
    save = submitButton('Save commitment');
  title.required = true;
  title.value = initial.slice(0, 240);
  title.maxLength = 240;
  title.rows = 3;
  day.type = 'date';
  day.value = date;
  const requestId =
    crypto.randomUUID?.() || 'web-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  /** @type {TaskDraft|null} */ let submitted = null;
  form.append(
    field('What matters?', title),
    field('Date (optional)', day),
    save,
    el('p', 'A failed connection is not proof a write failed. Retry this same draft.', 'sub')
  );
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (save.disabled) return;
    submitted ??= { requestId, title: title.value, date: day.value };
    title.disabled = true;
    day.disabled = true;
    save.disabled = true;
    try {
      await onSave(submitted, save);
    } finally {
      save.disabled = false;
    }
  });
  return form;
}
