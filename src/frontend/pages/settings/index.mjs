import { guideRequest, verifyAstronomy } from '../../shared/transport/index.mjs';
import { el, button, field } from '../../shared/ui/index.mjs';
let sessionEffects = false;
/** @param {import('../../../contracts/api.mjs').Snapshot} snapshot @param {import('../../shared/preferences/index.mjs').Preferences} prefs @param {(patch:Partial<import('../../shared/preferences/index.mjs').Preferences>)=>void} change @param {()=>void} reconcile @param {()=>void} gemini @param {string} selected @param {(id:string)=>void} select */
export function settingsPage(snapshot, prefs, change, reconcile, gemini, selected, select) {
  const page = el('div', '', 'page'),
    header = el('section', '', 'panel page-intro');
  header.append(
    el('span', 'YOUR SPACE', 'eyebrow'),
    el('h1', 'Settings'),
    el('p', 'Preferences on this device do not change the workbook or enable AI.', 'sub')
  );
  page.append(header);
  if (!selected) {
    const categories = el('section', '', 'panel settings-categories');
    for (const [id, label, hint] of [
      ['appearance', 'Appearance', 'Theme and motion'],
      ['life', 'Life & intelligence', 'Next action and optional companion'],
      ['data', 'Data & Gemini', 'Connection status and draft review']
    ]) {
      const row = button('', () => select(id), 'settings-category');
      const text = el('span');
      text.append(el('strong', label), el('small', hint));
      row.append(text, el('span', '›'));
      categories.append(row);
    }
    const links = el('button', '', 'settings-category');
    links.dataset.worldSettings = '';
    const label = el('span');
    label.append(el('strong', 'World links'), el('small', 'YUTORI, GrowingTogether and FINORA'));
    links.append(label, el('span', '›'));
    categories.append(links);
    page.append(categories);
    return page;
  }
  page.append(button('← All settings', () => select(''), 'settings-back'));
  const grid = el('div', '', 'desk-grid'),
    appearance = el('section', '', 'panel'),
    life = el('section', '', 'panel'),
    data = el('section', '', 'panel');
  appearance.append(el('h2', 'Appearance'), el('p', 'Quiet by design.', 'sub'));
  const warp = button('Warp Portal: ' + (prefs.warp ? 'On' : 'Off'), () =>
    change({ warp: !prefs.warp })
  );
  warp.setAttribute('aria-pressed', String(prefs.warp));
  const motion = button('Motion: ' + (prefs.motion ? 'On' : 'Off'), () =>
    change({ motion: !prefs.motion })
  );
  motion.setAttribute('aria-pressed', String(prefs.motion));
  const replayHint = el('p', '', 'sub');
  replayHint.setAttribute('role', 'status');
  const replay = button('Replay full opening', () => {
    const played = document.dispatchEvent(new Event('yutorireplay', { cancelable: true }));
    replayHint.textContent = played
      ? ''
      : 'Turn on Motion and check Reduce motion in World links and your device settings.';
  });
  const theme = el('select');
  for (const name of ['auto', 'obsidian', 'moonstone']) {
    const option = el('option', name[0].toUpperCase() + name.slice(1));
    option.value = name;
    theme.append(option);
  }
  theme.value = prefs.theme;
  theme.onchange = () => {
    const value = theme.value;
    if (value === 'auto' || value === 'moonstone' || value === 'obsidian') change({ theme: value });
  };
  const location = el('form'),
    lat = el('input'),
    lon = el('input');
  for (const [box, max] of /** @type {const} */ ([
    [lat, 90],
    [lon, 180]
  ])) {
    box.type = 'number';
    box.min = String(-max);
    box.max = String(max);
    box.step = '1';
    box.required = true;
  }
  if (prefs.location) {
    lat.value = String(prefs.location.latitude);
    lon.value = String(prefs.location.longitude);
  }
  const save = el('button', 'Use coordinates', 'primary');
  save.type = 'submit';
  location.onsubmit = (event) => {
    event.preventDefault();
    change({ location: { latitude: lat.valueAsNumber, longitude: lon.valueAsNumber } });
  };
  location.append(
    el('h3', 'Sky clock'),
    el(
      'p',
      'The clock follows this device. The sky is illustrative. For approximate sunlight and Moon phases near you, enter whole degrees. Coordinates stay on this device.',
      'sub'
    ),
    field('Latitude (south is negative)', lat),
    field('Longitude (west is negative)', lon),
    save
  );
  if (prefs.location)
    location.append(button('Clear coordinates', () => change({ location: null })));
  const effects = el('details');
  effects.append(el('summary', 'Water, wind and performance'));
  /** @param {string} label @param {'opening'|'sky'|'quality'|'particles'} key @param {string[][]} options */
  function preference(label, key, options) {
    const select = el('select');
    for (const [id, name] of options) {
      const opt = el('option', name);
      opt.value = id;
      select.append(opt);
    }
    select.value = prefs[key];
    select.onchange = () => change({ [key]: select.value });
    return field(label, select);
  }
  for (const [key, name] of /** @type {const} */ ([
    ['mandala', 'Lotus mandala'],
    ['water', 'Water movement'],
    ['organic', 'Wind and sky currents']
  ])) {
    const toggle = button(name + ' · ' + (prefs[key] ? 'On' : 'Off'), () =>
      change({ [key]: !prefs[key] })
    );
    toggle.setAttribute('aria-pressed', String(prefs[key]));
    effects.append(toggle);
  }
  const colors = el('div', '', 'wing-colors');
  prefs.wings.forEach((color, index) => {
    const pick = el('input');
    pick.type = 'color';
    pick.value = color;
    pick.onchange = () => {
      const wings = prefs.wings.slice();
      wings[index] = pick.value;
      change({ wings });
    };
    colors.append(field('Butterfly ' + (index + 1), pick));
  });
  effects.append(
    colors,
    preference('Particles', 'particles', [
      ['off', 'Off'],
      ['soft', 'Subtle'],
      ['full', 'Full']
    ]),
    preference('Rendering', 'quality', [
      ['auto', 'Auto'],
      ['economy', 'Economy'],
      ['high', 'High']
    ]),
    el('p', 'System reduced motion always takes precedence.', 'sub')
  );
  // A preference change replaces this page before the queued toggle event can run.
  effects.open = sessionEffects;
  const rememberEffects = () => {
    sessionEffects = effects.open;
  };
  effects.addEventListener('change', rememberEffects, true);
  effects.addEventListener('click', rememberEffects, true);
  effects.ontoggle = () => {
    if (effects.isConnected) sessionEffects = effects.open;
  };
  appearance.append(
    field('Theme', theme),
    document.getElementById('living-universe')?.dataset.opening === 'off'
      ? el('p', 'Automatic openings are off for this deployment.', 'sub')
      : preference('Opening on next visit', 'opening', [
          ['full', 'On · Full voyage · 60s (default)'],
          ['classic', 'Classic · Full voyage · 30s'],
          ['quick', 'Quick · Full voyage · 15s'],
          ['short', 'Short · Eclipse only · 8s'],
          ['skip', 'Off · Go straight to Today']
        ]),
    replay,
    replayHint,
    motion,
    warp,
    el('p', 'Only when opening the Solar Atlas from Today. Requires motion.', 'sub'),
    preference('Horizon', 'sky', [
      ['natural', 'Natural Sky · Auto'],
      ['cinematic', 'Cinematic · First Light']
    ]),
    el('p', 'Natural Sky follows local time. First Light keeps a warm twilight sky.', 'sub'),
    effects,
    location
  );
  life.append(
    el('h2', 'Life & companion'),
    el('p', 'Choose whether the next step should focus on commitments or observations.', 'sub')
  );
  const companion = button(
    'Floating companion: ' + (prefs.companion ? 'Shown when available' : 'Hidden'),
    () => change({ companion: !prefs.companion })
  );
  companion.setAttribute('aria-pressed', String(prefs.companion));
  const priority = el('select');
  for (const [key, label] of [
    ['balanced', 'Balanced'],
    ['commitments', 'Commitments only'],
    ['rhythm', 'Rhythm first'],
    ['off', 'No prompt']
  ]) {
    const option = el('option', label);
    option.value = key;
    priority.append(option);
  }
  priority.value = prefs.priority;
  priority.addEventListener('change', () => {
    if (
      priority.value === 'balanced' ||
      priority.value === 'commitments' ||
      priority.value === 'rhythm' ||
      priority.value === 'off'
    )
      change({ priority: priority.value });
  });
  life.append(field('Next-action preference', priority), companion);
  data.append(
    el('h2', 'Data & intelligence'),
    el(
      'p',
      'Mode: ' +
        snapshot.mode +
        ' · writes ' +
        (snapshot.writesEnabled ? 'enabled' : 'disabled') +
        ' · AI capture ' +
        (snapshot.mode === 'demo' ? 'simulated' : snapshot.ai ? 'enabled' : 'disabled'),
      'notice'
    )
  );
  const guidance =
    snapshot.mode === 'demo'
      ? 'Demo guidance'
      : snapshot.day !== snapshot.today
        ? 'Only shown for today'
        : prefs.priority === 'off'
          ? 'Hidden on this device'
          : snapshot.guide?.ai
            ? 'Gemini'
            : 'Local guidance';
  data.append(el('p', 'Today · ' + guidance, 'sub'));
  if (guidance === 'Local guidance') {
    data.append(
      el(
        'small',
        snapshot.guide?.goal
          ? 'Daily Gemini guidance requires consent, a model, a key and available quota. A change in today’s activity can also switch the suggestion back to local guidance.'
          : 'In Personal_Guide, set active to TRUE on one row and enter a goal to enable personal guidance.',
        'sub'
      )
    );
  }
  const sheetInfo = el('details', '', 'daily-detail sheet-status');
  sheetInfo.append(
    el('summary', 'Workbook diagnostics · ' + snapshot.activities.length + ' activities')
  );
  const pills = el('div', '', 'status-pills');
  for (const [k, v, ok] of [
    ['Writes', snapshot.writesEnabled ? 'Active' : 'Disabled / Dry-run', snapshot.writesEnabled],
    ['Tasks', snapshot.tasksEnabled ? 'Enabled' : 'Off', snapshot.tasksEnabled],
    [
      'AI capture',
      snapshot.mode === 'demo' ? 'Simulated' : snapshot.ai ? 'Enabled' : 'Off',
      snapshot.ai
    ],
    [
      'Health Metrics',
      snapshot.healthArc ? 'Data present' : 'No entry today',
      Boolean(snapshot.healthArc)
    ],
    ['Events Today', String(snapshot.events.length), snapshot.events.length > 0]
  ]) {
    const chip = el('div', '', 'status-chip' + (ok ? ' is-ok' : ''));
    chip.append(el('small', String(k)), el('strong', String(v)));
    pills.append(chip);
  }
  sheetInfo.append(pills);
  data.append(sheetInfo);
  const review = button('Gemini draft inbox', gemini);
  data.append(
    review,
    el(
      'p',
      'Optional. Review drafts from the existing Manual_Entry tab before they become records.',
      'sub'
    )
  );
  if (snapshot.mode === 'live') {
    const schedule = el('p', 'Checking manual inbox schedule…', 'sub');
    data.append(schedule);
    void guideRequest('').then((s) => {
      schedule.textContent = 'Manual inbox · ' + (s || 'Schedule unavailable');
    });
    const inbox = button('Process READY manual inbox', reconcile);
    inbox.disabled = !snapshot.writesEnabled;
    const result = el(
      'p',
      'Make a fresh request to NASA using this project’s Script Properties.',
      'sub'
    );
    result.setAttribute('role', 'status');
    const check = button('Check NASA connection', async () => {
      check.disabled = true;
      result.textContent = 'Contacting NASA…';
      try {
        result.textContent = await verifyAstronomy();
      } catch {
        result.textContent = 'Could not run the check. Try again.';
      } finally {
        check.disabled = false;
      }
    });
    data.append(inbox, el('h3', 'Solar system'), check, result);
  }
  grid.append(selected === 'appearance' ? appearance : selected === 'life' ? life : data);
  page.append(grid);
  return page;
}
