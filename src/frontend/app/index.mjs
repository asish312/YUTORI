import { horizonClock } from '../widgets/living-horizon/index.mjs';
import { guideRequest } from '../shared/transport/index.mjs';
import { space } from './space.mjs';
import { createClient } from '../shared/api/index.mjs';
import { normalizePreferences } from '../shared/preferences/index.mjs';
import { createDialog } from '../shared/dialog/index.mjs';
import { el, button, friendlyError, glyph } from '../shared/ui/index.mjs';
import { createDayStore } from '../entities/day/index.mjs';
import { logActivity, captureForm, correctionForm } from '../features/log-activity/index.mjs';
import { geminiInbox } from '../features/review-inbox/index.mjs';
import {
  createCommitment,
  changeCommitment,
  commitmentForm
} from '../features/manage-commitment/index.mjs';
import {
  prepareCapture,
  approveCapture,
  askForm,
  proposalReview
} from '../features/ask-yutori/index.mjs';
import { workspace } from '../widgets/workspace/index.mjs';
import { todayPage, week } from '../pages/today/index.mjs';
import { journeyPage } from '../pages/journey/index.mjs';
import { lifePage } from '../pages/life/index.mjs';
import { rhythmPage } from '../pages/rhythm/index.mjs';
import { journalPage } from '../pages/journal/index.mjs';
import { settingsPage } from '../pages/settings/index.mjs';
import { destinations, renderNav, dateRibbon } from '../widgets/navigation/index.mjs';
const routes = destinations;
/** @param {import('../shared/api/index.mjs').Transport} transport @param {()=>Promise<string>} [launchView] */
export function mount(transport, launchView = async () => '') {
  const client = createClient(transport),
    store = createDayStore(client),
    sheet = createDialog();
  let prefs = normalizePreferences(null),
    route = 'today',
    mutating = false;
  let settingsSection = '';
  /** @type {{from:string,day:string,metric:string,range:string,source:string,offset:number}|null} */
  let trace = null;
  let selectedMetric = '';
  let datesExpanded = false;
  try {
    prefs = normalizePreferences(JSON.parse(localStorage.getItem('yutori-v2-prefs') || 'null'));
  } catch (_) {}
  const root = document.getElementById('app');
  if (!root) throw Error('Missing app root');
  const updateWorld = space();
  const top = el('header', '', 'top'),
    brand = el('div', '', 'brand'),
    mode = el('small'),
    main = el('main'),
    nav = el('nav'),
    feedback = el('p', '', 'feedback'),
    scope = el('input');
  feedback.setAttribute('role', 'status');
  nav.setAttribute('aria-label', 'Main navigation');
  scope.type = 'date';
  scope.setAttribute('aria-label', 'Selected date');
  const identity = el('div', '', 'brand-identity');
  const title = el('strong', 'YUTORI');
  const japanese = el('span', ' • ゆとり', 'kana');
  japanese.lang = 'ja';
  title.append(japanese);
  identity.append(title, el('span', 'Make room for life.', 'tagline'));
  const emblem = el('span', '', 'brand-orbit');
  emblem.append(glyph('orbit'));
  identity.append(mode);
  brand.append(emblem, identity);
  const universe = (/** @type {MouseEvent} */ event) => {
    event.stopPropagation();
    const open = () => document.dispatchEvent(new Event('universeopen'));
    const quiet =
      document.documentElement.dataset.motion === 'false' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!quiet && prefs.warp) {
      document.documentElement.setAttribute('data-warping', 'out');
      window.setTimeout(() => {
        open();
        window.setTimeout(() => document.documentElement.removeAttribute('data-warping'), 360);
      }, 240);
    } else open();
  };
  brand.tabIndex = 0;
  brand.style.cursor = 'pointer';
  brand.setAttribute('role', 'button');
  brand.setAttribute('aria-label', 'YUTORI Today');
  brand.title = 'YUTORI Today';
  brand.onclick = () => navigate('today');
  brand.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      navigate('today');
    }
  };
  const clock = el('span', '', 'local-time');
  const lightUI = matchMedia('(prefers-color-scheme: light)');
  function tick() {
    const now = horizonClock(new Date(), prefs.location);
    const root = document.documentElement;
    root.dataset.theme =
      prefs.theme === 'auto'
        ? lightUI.matches && now.daylight > 0.5
          ? 'moonstone'
          : 'obsidian'
        : prefs.theme;
    root.style.setProperty('--daylight', String(now.daylight));
    root.dataset.sky = prefs.sky;
    root.dataset.particles = prefs.particles;
    root.dataset.quality = prefs.quality;
    root.dataset.water = String(prefs.water);
    root.dataset.wings = prefs.wings.join(',');
    root.dataset.mandala = String(prefs.mandala);
    root.dataset.organic = String(prefs.organic);
    updateWorld.setSky(now);
    document.dispatchEvent(new CustomEvent('skytime', { detail: now }));
    clock.title =
      (now.illustrative ? 'Illustrative sky' : 'Approximate sky') +
      ' · Moon ' +
      Math.round(now.illumination * 100) +
      '% illuminated';
    clock.textContent = now.label;
    document.documentElement.dataset.phase = now.phase;
  }
  tick();
  window.setInterval(() => {
    if (!document.hidden) tick();
  }, 5000);
  lightUI.addEventListener('change', tick);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick();
  });
  /** @param {HTMLButtonElement} node @param {string} name @param {string} icon */
  function iconButton(node, name, icon) {
    node.replaceChildren(glyph(icon));
    node.setAttribute('aria-label', name);
    node.title = name;
    node.classList.add('tool');
  }
  const find = button('Search', openWorkspace),
    refresh = button('↻', () => {
      if (!mutating) void store.load(store.get().requestedDay);
    });
  iconButton(find, 'Search', 'search');
  iconButton(refresh, 'Refresh', 'refresh');
  find.dataset.find = '';
  find.append(el('span', 'Search'));
  find.title = 'Search activities, commitments and pages';
  document.addEventListener('keydown', (event) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'k' &&
      !find.disabled &&
      !sheet.dialog.open
    ) {
      event.preventDefault();
      openWorkspace();
    }
  });
  const actions = el('div', '', 'top-actions');
  const sidebar = button(
    '',
    () => {
      navigate('settings');
    },
    'icon-action'
  );
  sidebar.append(glyph('settings'));
  sidebar.setAttribute('aria-label', 'Settings');
  sidebar.title = 'Settings';
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target instanceof Node)) return;
    const picker = main.querySelector('.view-picker');
    if (picker instanceof HTMLDetailsElement && !picker.contains(e.target)) picker.open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sheet.dialog.open) {
      const picker = main.querySelector('.view-picker');
      if (picker instanceof HTMLDetailsElement && picker.open) {
        picker.open = false;
        picker.querySelector('summary')?.focus();
      }
    }
  });
  nav.id = 'primary-navigation';
  nav.hidden = false;
  const help = button('', () => {
    const s = snapshot();
    if (!s || mutating) return;
    const page = route;
    const panel = el('div', '', 'context-guide');
    const past = s.day !== s.today;
    const tasks = s.tasks
      .filter((t) => t.status === 'OPEN' && (!t.date || t.date <= s.day))
      .sort(
        (a, b) =>
          (a.date || '9999').localeCompare(b.date || '9999') || a.priority.localeCompare(b.priority)
      );
    const notes = s.activities.find((a) => a.type === 'TEXT');
    const logged = s.activities.filter((a) => a.count > 0);
    const metric =
      s.activities.find((a) => a.id === selectedMetric) || logged.find((a) => a.type === 'NUMBER');
    let prompt = s.guide?.action || 'Start with one observation you can verify.';
    let label = 'Review today',
      run = () => navigate('today');
    if (page === 'life') {
      prompt = tasks.length
        ? tasks.length +
          ' open for this day or earlier. Start with “' +
          tasks[0].title +
          '”. What would count as finished?'
        : 'No pending work for this date. Leave a little room in the day.';
      label = 'Reflect';
      run = () => navigate('journal');
    } else if (page === 'journal') {
      prompt = logged.length
        ? 'What made ' + logged[0].name + ' easier or harder today?'
        : 'What would you like to remember about this day?';
      if (notes && s.writesEnabled && s.day <= s.today) {
        label = 'Write a reflection';
        run = () => capture(notes.id);
      }
    } else if (page === 'rhythm') {
      prompt = metric
        ? 'Compare ' +
          metric.name +
          ' on days you actually recorded it. A blank day is unknown, not zero.'
        : 'Choose a measure with at least two recorded days before comparing it.';
      label = 'Keep a note';
      run = () => navigate('journal');
    } else if (page === 'journey') {
      prompt = logged.length
        ? 'You have records for ' + logged.length + ' activities. Compare a day that felt easier.'
        : 'Start with something that already happened. One observation is enough.';
      label = logged.length ? 'See patterns' : 'Go to Today';
      run = () => navigate(logged.length ? 'rhythm' : 'today');
    } else if (s.writesEnabled && s.day <= s.today) {
      const id = s.guide?.activity;
      if (!id && tasks.length && s.tasksEnabled) {
        label = 'Choose a commitment';
        run = () => navigate('life');
      } else {
        label = id ? 'Open suggestion' : 'Capture';
        run = () => capture(id || '');
      }
    }
    panel.append(
      el('small', page === 'today' && s.guide?.ai ? 'Gemini' : 'Local guidance', 'eyebrow'),
      el('p', prompt),
      button(
        label,
        () => {
          sheet.close();
          run();
        },
        'primary'
      )
    );
    if (!past && s.mode === 'live' && s.writesEnabled) {
      const answer = el('p', '', 'sub');
      answer.setAttribute('role', 'status');
      const ask = button('Another perspective · Gemini', async () => {
        ask.disabled = true;
        answer.textContent = 'Looking at counts only…';
        const text = await guideRequest(page);
        answer.textContent =
          text ||
          'Local guidance is still available. Gemini needs consent, configuration and remaining quota.';
        ask.disabled = false;
      });
      panel.append(
        ask,
        el('small', 'Uses permitted activity counts and due totals. No notes or titles.', 'sub'),
        answer
      );
    }
    sheet.open('Guide · ' + (routes.find((r) => r.id === page)?.label || 'Today'), panel);
  });
  iconButton(help, 'Guide for this page', 'weave');
  help.classList.add('context-star');
  const worlds = el('button', '', 'icon-action');
  worlds.dataset.worlds = '';
  worlds.append(glyph('orbit'));
  worlds.setAttribute('aria-label', 'YUTORI universe');
  worlds.setAttribute('aria-haspopup', 'dialog');
  worlds.title = 'Return to the universe';
  worlds.onclick = universe;
  actions.append(clock, find, help, worlds, sidebar);
  top.append(brand, actions);
  const scopebar = el('div', '', 'scopebar'),
    dateCaption = el('div', '', 'scope-label'),
    ribbon = el('div', '', 'date-shell');
  const reset = button('Today', () => {
    if (!mutating) void store.load(null);
  });
  scopebar.append(dateCaption, scope, reset);
  const dates = button('Date', () => {
    datesExpanded = scopebar.hidden;
    scopebar.hidden = !datesExpanded;
    ribbon.hidden = scopebar.hidden;
    dates.setAttribute('aria-expanded', String(datesExpanded));
    if (datesExpanded) {
      scopebar.classList.remove('is-opening');
      ribbon.classList.remove('is-opening');
      void scopebar.offsetWidth;
      scopebar.classList.add('is-opening');
      ribbon.classList.add('is-opening');
    }
  });
  iconButton(dates, 'Date', 'calendar');
  dates.setAttribute('aria-controls', 'date-controls');
  scopebar.id = 'date-controls';
  actions.insertBefore(dates, worlds);
  const fab = button('+', quickAdd, 'fab'),
    companion = button('✦', () => openAsk(), 'fab companion');
  fab.title = 'Capture an observation or commitment';
  fab.setAttribute('aria-label', 'Quick Add');
  companion.setAttribute('aria-label', 'Log with AI');
  fab.hidden = true;
  companion.hidden = true;
  const floating = el('div', '', 'floating');
  fab.replaceChildren(glyph('plus'), el('span', 'Capture'));
  floating.append(companion);
  root.append(top, nav, scopebar, ribbon, feedback, main, floating);
  // This event stays inside the app. Cross-world links carry only a fixed intent.
  document.addEventListener('rewindday', (event) => {
    if (!(event instanceof CustomEvent) || mutating || !snapshot()) return;
    const day = event.detail;
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    const parsed = new Date(day + 'T00:00:00Z');
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) return;
    navigate('today');
    void store.load(day);
  });
  scope.addEventListener('change', () => {
    if (!mutating && scope.value) void store.load(scope.value);
  });
  /** @param {string} day @param {string} metric */
  function follow(day, metric) {
    const origin = snapshot();
    if (!origin || mutating) return;
    trace = {
      from: route,
      day,
      source: origin.day,
      metric,
      offset: window.scrollY,
      range:
        main.querySelector('.observatory .controls [data-window]')?.getAttribute('data-window') ||
        '30'
    };
    route = 'today';
    void store.load(day);
  }
  async function returnToTrace() {
    const previous = trace;
    if (!previous || mutating) return;
    trace = null;
    if (!(await store.load(previous.source)) || route !== 'today') return;
    navigate(previous.from, previous.metric);
    if (previous.from === 'rhythm') {
      const windowSelect = main.querySelector('[data-window]');
      if (windowSelect instanceof HTMLSelectElement && previous.range !== windowSelect.value) {
        windowSelect.value = previous.range;
        windowSelect.dispatchEvent(new Event('change'));
      }
    } else {
      const week = main.querySelector('.passage select');
      if (week instanceof HTMLSelectElement) {
        week.value = previous.metric;
        week.dispatchEvent(new Event('change'));
      }
    }
    const restore = () => {
      const target = main.querySelector(
        previous.from === 'rhythm' ? '.journey-track input' : '.passage select'
      );
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
      window.scrollTo({ top: previous.offset, behavior: 'instant' });
    };
    // The trace controls are built only after the asynchronous series arrives.
    const current = main.firstElementChild;
    if (!current) return;
    const observer = new MutationObserver(() => {
      if (!current.isConnected) {
        observer.disconnect();
        return;
      }
      if (!current.querySelector('.week-line button,.evidence-day')) return;
      observer.disconnect();
      restore();
    });
    observer.observe(current, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 15000);
    restore();
  }
  /** @param {string} id @param {string} [activity] @param {boolean} [fromHistory] */
  function navigate(id, activity, fromHistory = false) {
    if (
      id === 'today' &&
      route === 'today' &&
      !mutating &&
      main.querySelector('.opening[hidden]')
    ) {
      main.querySelector('.today-grid')?.dispatchEvent(new CustomEvent('return-home'));
      return;
    }
    if (activity) selectedMetric = activity;
    if (mutating || !routes.some((r) => r.id === id)) return;
    const fromIdx = routes.findIndex((r) => r.id === route);
    const toIdx = routes.findIndex((r) => r.id === id);
    document.documentElement.dataset.turn = toIdx < fromIdx ? 'back' : 'forward';
    if (!fromHistory && id !== route) {
      try {
        const url = new URL(location.href);
        url.searchParams.set('view', id);
        history.pushState({ yutoriRoute: id }, '', url.toString());
      } catch {
        // Ignore history restrictions in sandboxed iframes (e.g. Apps Script HtmlService)
      }
    }
    sheet.close();
    trace = null;
    route = id;
    settingsSection = '';
    datesExpanded = false;
    const quiet =
      document.documentElement.dataset.motion === 'false' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    const apply = () => {
      render();
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    };
    const vtDoc = /** @type {Document & {startViewTransition?:(cb:()=>void)=>unknown}} */ (
      document
    );
    if (!quiet && typeof vtDoc.startViewTransition === 'function') {
      try {
        vtDoc.startViewTransition(apply);
        return;
      } catch {
        // Fall through to standard swap if the browser declines the transition
      }
    }
    apply();
  }
  window.addEventListener('popstate', (event) => {
    const next =
      (event.state && typeof event.state.yutoriRoute === 'string' && event.state.yutoriRoute) ||
      new URLSearchParams(location.search).get('view') ||
      'today';
    if (routes.some((r) => r.id === next)) navigate(next, undefined, true);
  });
  /** @param {Partial<typeof prefs>} patch */
  function changePrefs(patch) {
    prefs = normalizePreferences({ ...prefs, ...patch });
    try {
      localStorage.setItem('yutori-v2-prefs', JSON.stringify(prefs));
    } catch (_) {}
    render();
  }
  function snapshot() {
    const state = store.get();
    return state.phase === 'ready' ? state.snapshot : null;
  }
  /** @param {()=>Promise<unknown>} write @param {boolean} [closeOnSuccess] @param {(error:unknown)=>void} [onFailure] */
  async function mutate(write, closeOnSuccess = true, onFailure = undefined) {
    if (mutating || !snapshot()) return;
    mutating = true;
    sheet.busy(true);
    feedback.textContent = 'Saving…';
    render();
    try {
      await write();
      sheet.busy(false);
      if (closeOnSuccess) {
        sheet.close();
        feedback.textContent = 'Saved · updating view…';
      }
      const fresh = await store.load(store.get().requestedDay);
      feedback.textContent = fresh
        ? closeOnSuccess
          ? 'Saved.'
          : 'Review the individual approval receipts.'
        : 'Request acknowledged; refresh to see updated evidence.';
    } catch (error) {
      onFailure?.(error);
      const text = friendlyError(error);
      sheet.message(text);
      feedback.textContent = text;
    } finally {
      mutating = false;
      sheet.busy(false);
      render();
    }
  }
  /** @param {string} id @param {number} [initial] */
  function capture(id, initial) {
    const s = snapshot(),
      a = s?.activities.find((x) => x.id === id);
    if (!s || !s.writesEnabled || s.day > s.today) return;
    if (!id) {
      quickAdd();
      return;
    }
    if (!a) return;
    sheet.open(
      a.name,
      captureForm(
        a,
        s.day,
        s.today,
        async (draft) => {
          let rejected = false,
            confirmed = false;
          let savedId = '';
          await mutate(
            async () => {
              const receipt = await logActivity(client, draft);
              confirmed = true;
              if (!receipt.duplicate) savedId = receipt.id;
            },
            true,
            (error) => {
              rejected = error instanceof Error && 'code' in error && error.code === 'INVALID';
            }
          );
          if (savedId && snapshot()?.writesEnabled) {
            if (
              draft.date === s.day &&
              snapshot()?.events.some((e) => e.id === savedId && e.activity === a.id)
            ) {
              if (a.type === 'TEXT')
                document.documentElement.dataset.reflectionPulse = String(performance.now());
              document.documentElement.dataset.bloomDomain = a.dimension.trim();
              document.documentElement.dataset.bloom = String(performance.now());
            }
            if (a.type === 'CHECK') {
              const undo = button('Undo', () => {
                if (snapshot()?.day === s.day)
                  void mutate(() =>
                    client.call('capture.void', { id: savedId, reason: 'Undo recent check-in' })
                  );
                else feedback.textContent = 'Return to the recorded date to change this entry.';
              });
              feedback.append(' ' + a.name + ' · ' + draft.date + ' ', undo);
              window.setTimeout(() => {
                if (undo.isConnected) feedback.replaceChildren();
              }, 12000);
            }
          }
          return confirmed ? 'saved' : rejected ? 'edit' : 'retry';
        },
        initial
      )
    );
  }
  /** @param {string} [initial] */
  function task(initial = '') {
    const s = snapshot();
    if (!s?.writesEnabled || !s.tasksEnabled) return;
    sheet.open(
      'New commitment',
      commitmentForm(
        initial ? s.today : s.day,
        (draft) => mutate(() => createCommitment(client, draft)),
        initial
      )
    );
  }
  /** @param {string} [initial] */
  function openAsk(initial = '') {
    const s = snapshot();
    if (!s || mutating) return;
    if (!s.ai || !s.writesEnabled) {
      sheet.open(
        'Log with AI',
        el('p', 'Optional AI capture is off. Use Search or manual capture.')
      );
      return;
    }
    sheet.open(
      'Log with AI',
      askForm(
        async (text) => {
          if (mutating) return;
          mutating = true;
          sheet.busy(true);
          try {
            const p = await prepareCapture(client, { text, day: s.day });
            /** @type {Set<string>} */ const saved = new Set();
            /** @type {Map<string,string>} */ const failures = new Map();
            sheet.busy(false);
            /** @param {string[]} ids */ async function confirm(ids) {
              await mutate(async () => {
                const receipt = await approveCapture(client, ids);
                for (const r of receipt.results) {
                  if (r.ok) {
                    saved.add(r.id);
                    failures.delete(r.id);
                  } else
                    failures.set(
                      r.id,
                      r.code === 'EXPIRED'
                        ? 'Expired: prepare a new proposal for this unsaved item.'
                        : 'Not accepted. Review before retry.'
                    );
                }
                sheet.busy(false);
                sheet.open('Review proposed updates', proposalReview(p, saved, confirm, failures));
              }, false);
            }
            sheet.open('Review proposed updates', proposalReview(p, saved, confirm, failures));
          } catch (error) {
            sheet.message(friendlyError(error));
          } finally {
            mutating = false;
            sheet.busy(false);
          }
        },
        s.mode,
        initial
      )
    );
  }
  /** @param {string} id */
  function correct(id) {
    const s = snapshot(),
      event = s?.events.find((e) => e.id === id);
    if (!s?.writesEnabled || !event || mutating) return;
    const name = s.activities.find((a) => a.id === event.activity)?.name || event.activity;
    sheet.open(
      'Correct observation',
      correctionForm(event, name, (reason) =>
        mutate(() => client.call('capture.void', { id, reason }))
      )
    );
  }
  async function openGemini() {
    const s = snapshot();
    if (!s || mutating) return;
    sheet.open('Gemini draft inbox', el('p', 'Loading drafts…', 'sub'));
    sheet.busy(true);
    try {
      const data = await client.call('inbox.gemini.list', {});
      sheet.busy(false);
      sheet.open(
        'Gemini draft inbox',
        geminiInbox(
          data,
          s.writesEnabled,
          (draft) => {
            const confirm = el('div', '', 'results');
            confirm.append(
              el('h2', draft.activity + ' · ' + String(draft.value)),
              el('p', 'Date: ' + draft.date),
              el('p', 'Evidence: ' + draft.evidence, 'reflection'),
              el('p', 'Confirm only if this actually happened.', 'sub'),
              button(
                'Approve observation',
                () => {
                  void mutate(() =>
                    client.call('inbox.gemini.approve', { id: draft.id, revision: draft.revision })
                  );
                },
                'primary'
              ),
              button('Back to drafts', () => {
                void openGemini();
              })
            );
            sheet.open('Approve draft', confirm);
          },
          () => {
            void openGemini();
          }
        )
      );
    } catch (error) {
      sheet.message(friendlyError(error));
    } finally {
      sheet.busy(false);
    }
  }
  function openWorkspace() {
    const s = snapshot();
    if (s && !mutating)
      sheet.open(
        'Search YUTORI',
        workspace(s, routes, navigate, capture, openAsk, () => task())
      );
  }
  document.addEventListener('quickcapture', () => {
    if (!fab.hidden && !sheet.dialog.open) quickAdd();
  });
  document.addEventListener('keydown', (event) => {
    if (
      event.key.toLowerCase() !== 'c' ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.repeat ||
      event.defaultPrevented ||
      fab.hidden ||
      sheet.dialog.open ||
      document.documentElement.hasAttribute('data-universe-open')
    )
      return;
    if (
      event.target instanceof Element &&
      event.target.closest('input,textarea,select,[contenteditable],dialog')
    )
      return;
    event.preventDefault();
    quickAdd();
  });
  function quickAdd() {
    const s = snapshot();
    if (!s?.writesEnabled || mutating) return;
    sheet.open(
      'Capture',
      workspace(s, routes, navigate, capture, openAsk, () => task(), true)
    );
  }
  function render() {
    const state = store.get(),
      s = state.snapshot,
      ready = state.phase === 'ready' && !mutating;
    tick();
    document.documentElement.dataset.warp = String(prefs.warp);
    document.documentElement.dataset.motion = String(prefs.motion);
    if (document.documentElement.dataset.route !== route)
      document.documentElement.removeAttribute('data-quiet');
    document.documentElement.dataset.route = route;
    document.documentElement.dataset.compactNav = String(prefs.compactNav);
    sidebar.setAttribute('aria-expanded', String(!prefs.compactNav));
    dates.hidden = route === 'settings';
    dates.disabled = !ready;
    scope.disabled = !ready;
    find.disabled = !ready;
    help.disabled = !ready;
    help.hidden = route === 'settings' || prefs.priority === 'off';
    refresh.disabled = mutating;
    fab.hidden =
      !ready ||
      !s?.writesEnabled ||
      (!s.tasksEnabled && !(s.day <= s.today && s.activities.length));
    companion.hidden =
      route === 'today' ||
      route === 'journal' ||
      !ready ||
      !s?.ai ||
      !s.writesEnabled ||
      !prefs.companion;
    // Persistent 1-tap floating bottom dock across EVERY route (zero hamburger hunting)
    renderNav(nav, route, mutating, navigate);
    nav.hidden = false;
    sidebar.setAttribute('aria-current', route === 'settings' ? 'page' : 'false');
    sidebar.disabled = !ready;
    reset.disabled = !ready;
    if (!s) {
      main.inert = false;
      main.removeAttribute('aria-busy');
      scopebar.hidden = true;
      mode.textContent = state.phase === 'error' ? 'Connection issue' : '';
      const panel = el('section', '', 'panel');
      if (state.error) panel.append(el('p', state.error));
      if (state.phase === 'error') {
        panel.append(
          button('Retry connection', () => {
            void store.load(state.requestedDay);
          })
        );
      }
      main.replaceChildren(panel);
      return;
    }
    // Keep the mounted scene during writes and receipt refresh. Rebuild once on completion.
    if (mutating && main.firstElementChild) {
      main.inert = true;
      main.setAttribute('aria-busy', 'true');
      return;
    }
    updateWorld(s);
    scope.value = s.day;
    mode.textContent =
      s.mode === 'demo'
        ? 'DEMO · SESSION ONLY'
        : 'PRIVATE · ' + (s.writesEnabled ? 'WRITES ON' : 'READ ONLY');
    dateCaption.replaceChildren(
      el('span', routes.find((r) => r.id === route)?.label || 'Today', 'eyebrow'),
      el('strong', s.day === s.today ? 'Current day' : 'Selected date')
    );
    scopebar.hidden = route === 'settings' || (!datesExpanded && s.day === s.today);
    dates.setAttribute('aria-expanded', String(!scopebar.hidden));
    ribbon.hidden = scopebar.hidden;
    ribbon.replaceChildren(
      dateRibbon(s.day, s.today, ready, (day) => {
        void store.load(day);
      })
    );
    if (state.phase === 'loading' && route === 'today' && main.querySelector('.opening')) {
      main.querySelector('.today-grid')?.setAttribute('inert', '');
      main.setAttribute('aria-busy', 'true');
      return;
    }
    main.inert = false;
    main.removeAttribute('aria-busy');
    const view =
      route === 'today'
        ? todayPage(
            s,
            capture,
            () => navigate('life'),
            prefs.priority,
            correct,
            () => navigate('rhythm'),
            (id, expectedRevision) => {
              void mutate(() =>
                changeCommitment(client, { id, status: 'COMPLETED', expectedRevision })
              );
            },
            () => navigate('journal'),
            prefs.location,
            prefs.particles,
            (initial) => openAsk(initial)
          )
        : route === 'journey'
          ? journeyPage(s, navigate, capture)
          : route === 'life'
            ? lifePage(
                s,
                () => task(),
                (id, status, expectedRevision) => {
                  void mutate(() => changeCommitment(client, { id, status, expectedRevision }));
                }
              )
            : route === 'rhythm'
              ? rhythmPage(
                  s,
                  client,
                  ready,
                  (day) => follow(day, selectedMetric),
                  task,
                  selectedMetric,
                  (id) => {
                    selectedMetric = id;
                  }
                )
              : route === 'journal'
                ? journalPage(s, capture, client, () => openAsk())
                : settingsPage(
                    s,
                    prefs,
                    changePrefs,
                    () => {
                      void mutate(() => client.call('inbox.reconcile', {}));
                    },
                    () => {
                      void openGemini();
                    },
                    settingsSection,
                    (id) => {
                      settingsSection = id;
                      render();
                    }
                  );
    if (route === 'today' && ready) {
      const slot = view.querySelector('.week-slot');
      const wView = week(
        s,
        client,
        (day, id) => follow(day, id),
        task,
        (id) => navigate('rhythm', id)
      );
      if (slot) slot.append(wView);
      else view.append(wView);
    }
    // Keep the active review tab through loading, acknowledgement and refresh.
    // A historical trace selects Records explicitly after the new DOM mounts.
    if (route === 'today' && main.dataset.day === s.day && !trace) {
      const active = main
        .querySelector('.review-tray [aria-selected=true]')
        ?.getAttribute('data-sec');
      if (active) view.dispatchEvent(new CustomEvent('restore-review', { detail: active }));
    }
    if (!ready) {
      for (const b of Array.from(view.querySelectorAll('button,input,select,textarea')))
        if (
          b instanceof HTMLButtonElement ||
          b instanceof HTMLInputElement ||
          b instanceof HTMLSelectElement ||
          b instanceof HTMLTextAreaElement
        )
          b.disabled = true;
    }
    main.dataset.day = s.day;
    main.replaceChildren(
      ...(state.phase === 'stale' || state.phase === 'loading'
        ? [
            el(
              'p',
              state.phase === 'stale'
                ? state.error || 'Previous snapshot · refresh required'
                : 'Refreshing evidence…',
              'notice'
            )
          ]
        : []),
      view
    );
    if (ready && route === 'today' && trace) {
      if (trace.day !== s.day) trace = null;
      else
        view.dispatchEvent(
          new CustomEvent('inspect-domain', {
            detail: {
              metric: trace.metric,
              label: trace.from === 'rhythm' ? 'Back to Life Patterns' : 'Back to week',
              back: returnToTrace
            }
          })
        );
    }
  }
  store.subscribe(render);
  render();
  const demo = document.documentElement.dataset.runtime === 'demo';
  const intent = demo
    ? Promise.resolve(new URLSearchParams(location.search).get('view') || '')
    : launchView().catch(() => '');
  // Resolve private launch intent in parallel with data. The public sky
  // starts in the shell before the dashboard has been constructed.
  void Promise.all([store.load(null), intent])
    .then(([ready, view]) => {
      if (ready && !sheet.dialog.open && !mutating) {
        if (view === 'quick-add') quickAdd();
        else if (view === 'observatory') navigate('rhythm');
        else if (routes.some((r) => r.id === view) && view !== route)
          navigate(view, undefined, true);
      }
    })
    .finally(() => document.documentElement.removeAttribute('data-boot'));
  document.addEventListener('keydown', (e) => {
    if (
      (e.ctrlKey || e.metaKey) &&
      e.key.toLowerCase() === 'k' &&
      !mutating &&
      !sheet.dialog.open
    ) {
      e.preventDefault();
      openWorkspace();
    }
  });
}
