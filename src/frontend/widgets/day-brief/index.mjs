import { evidence } from '../../entities/day/index.mjs';
import { el, button } from '../../shared/ui/index.mjs';
import { coverage, applicable, formatDay } from '../../shared/presentation/index.mjs';
/** @param {import('../../../contracts/api.mjs').Snapshot} snapshot @param {()=>void} openDesk @param {(id:string)=>void} capture @param {import('../../shared/preferences/index.mjs').Preferences['priority']} priority @param {()=>void} explore @param {(id:string,revision:string)=>void} complete */
export function dayBrief(snapshot, openDesk, capture, priority, explore, complete) {
  const facts = evidence(snapshot),
    progress = coverage(snapshot),
    panel = el('section', '', 'panel brief');
  const orbit = button('', explore, 'coverage-orbit');
  orbit.setAttribute(
    'aria-label',
    'Observation coverage: ' +
      progress.observed +
      ' of ' +
      progress.configured +
      ' applicable activities. Open Life Patterns.'
  );
  orbit.style.setProperty('--coverage', String(progress.ratio * 100) + '%');
  const center = el('span', '', 'orbit-center');
  center.append(
    el('strong', progress.observed + ' / ' + progress.configured),
    el('small', 'Activities observed')
  );
  const track = el('span', '', 'coverage-track');
  track.setAttribute('aria-hidden', 'true');
  track.append(el('span'));
  orbit.append(center, track);
  const arrival = el('div', '', 'arrival-lens');
  panel.append(arrival);
  const signals = el('div', '', 'signal-strip');
  for (const [number, label] of [
    [String(facts.due), 'Commitments due'],
    [
      String(snapshot.events.length) + (snapshot.events.length === 80 ? '+' : ''),
      'Recorded observations'
    ]
  ]) {
    const signal = el('div');
    signal.append(el('strong', number), el('small', label));
    signals.append(signal);
  }
  const footer = el('div', '', 'brief-evidence');
  footer.append(orbit, signals);
  if (priority === 'off' || snapshot.day !== snapshot.today || !snapshot.writesEnabled) {
    panel.append(footer);
    return panel;
  }
  const action = el('div', '', 'next-action');
  action.append(el('span', 'Next commitment', 'eyebrow'));
  action.setAttribute('aria-label', 'Context lens');
  const unrecorded = snapshot.activities.find(
    (a) => a.quick && a.value === null && applicable(a, snapshot.day)
  );
  const next = snapshot.tasksEnabled ? facts.next : null;
  if (next && (priority !== 'rhythm' || !unrecorded)) {
    action.append(
      el('h2', next.title),
      el(
        'p',
        next.date
          ? 'Due ' + formatDay(next.date, { month: 'short', day: 'numeric' })
          : 'Open commitment · unscheduled',
        'sub'
      )
    );
    const actions = el('div', '', 'lens-actions');
    const begin = button(
      'Begin',
      () => {
        begin.hidden = true;
        guidance.hidden = false;
        guidance.focus();
      },
      'primary'
    );
    const guidance = el('p', 'Do the action away from the screen. Return when ready.', 'sub');
    guidance.hidden = true;
    guidance.tabIndex = -1;
    guidance.setAttribute('role', 'status');
    actions.append(
      begin,
      button('Mark completed', () => complete(next.id, next.revision), 'completion-action'),
      button('Life Desk', openDesk)
    );
    action.append(actions, guidance);
  } else if (priority !== 'commitments' && unrecorded) {
    action.replaceChildren(el('span', 'RECORD AN OBSERVATION', 'eyebrow'));
    action.append(
      el('h2', unrecorded.name),
      el('p', 'Shown because this applicable activity has no observation yet.', 'sub'),
      el('p', 'If it happened, capture it. Otherwise leave it unrecorded.', 'sub'),
      button('Log observation', () => capture(unrecorded.id))
    );
  } else {
    action.replaceChildren(el('span', 'ALL CLEAR', 'eyebrow'));
    action.append(
      el('h2', 'No next action selected'),
      el('p', 'Review your commitments or return to your day.', 'sub'),
      button('Life Desk', openDesk)
    );
  }
  arrival.append(action);
  panel.append(footer);
  return panel;
}
