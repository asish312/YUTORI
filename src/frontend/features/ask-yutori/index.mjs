import { el, field, submitButton, button } from '../../shared/ui/index.mjs';
/** @typedef {import('../../../contracts/api.mjs').Proposal} Proposal */
/** @param {import('../../shared/api/index.mjs').Client} client @param {import('../../../contracts/api.mjs').Input<'intelligence.propose'>} input */
export function prepareCapture(client, input) {
  return client.call('intelligence.propose', input);
}
/** @param {import('../../shared/api/index.mjs').Client} client @param {string[]} ids */
export function approveCapture(client, ids) {
  return client.call('intelligence.confirm', { ids });
}
/** @param {(text:string)=>Promise<void>} prepare @param {'demo'|'live'} mode @param {string} [initial] */
export function askForm(prepare, mode, initial = '') {
  const form = el('form'),
    input = el('textarea'),
    save = submitButton('Preview records');
  input.required = true;
  input.placeholder = 'I read for 20 minutes this morning.';

  input.rows = 4;
  input.maxLength = 2000;
  input.value = initial.slice(0, 2000);
  form.append(
    el(
      'p',
      mode === 'demo'
        ? 'Fictional local rules only. Try “read 20 minutes” or “task: water the plants”. No external provider.'
        : 'Only the explicit text and approved activity definitions go to the configured provider. Do not enter secrets. No record is written before confirmation.',
      'sub'
    ),
    field('What would you like to record?', input),
    save
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (save.disabled) return;
    save.disabled = true;
    try {
      await prepare(input.value);
    } finally {
      save.disabled = false;
    }
  });
  return form;
}
/** @param {Proposal} proposal @param {Set<string>} saved @param {(ids:string[])=>Promise<void>} approve @param {Map<string,string>} failures */
export function proposalReview(proposal, saved, approve, failures) {
  const root = el('div');
  root.append(el('p', proposal.message, 'sub'));
  const choices = new Map();
  for (const item of proposal.operations) {
    const row = el('label', '', 'proposal'),
      check = el('input');
    check.type = 'checkbox';
    check.checked = !saved.has(item.id);
    check.disabled = saved.has(item.id);
    choices.set(item.id, check);
    const label = item.action === 'task' ? item.title : item.activity + ' · ' + String(item.value);
    row.append(
      check,
      el('span', label + ' · ' + (item.date || 'Backlog') + (saved.has(item.id) ? ' · Saved' : ''))
    );
    if (failures.has(item.id)) row.append(el('small', failures.get(item.id) || 'Rejected'));
    root.append(row);
  }
  const confirm = button(
    'Approve selected',
    async () => {
      if (confirm.disabled) return;
      const ids = Array.from(choices)
        .filter(([id, c]) => c.checked && !saved.has(id))
        .map(([id]) => id);
      if (!ids.length) return;
      confirm.disabled = true;
      try {
        await approve(ids);
      } finally {
        confirm.disabled = false;
      }
    },
    'primary'
  );
  root.append(confirm);
  if (!proposal.operations.length) {
    confirm.disabled = true;
    root.append(el('p', 'No supported updates were proposed.'));
  }
  return root;
}
