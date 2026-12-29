import { el, button } from '../ui/index.mjs';
export function createDialog() {
  const dialog = el('dialog');
  const viewport = window.visualViewport;
  function resize() {
    if (!viewport) return;
    document.documentElement.style.setProperty('--visual-height', viewport.height + 'px');
    document.documentElement.style.setProperty(
      '--keyboard-inset',
      Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) + 'px'
    );
  }
  viewport?.addEventListener('resize', resize);
  viewport?.addEventListener('scroll', resize);
  resize();
  dialog.id = 'yutori-sheet';
  dialog.setAttribute('aria-labelledby', 'sheet-title');
  const header = el('header', '', 'dialog-head'),
    title = el('h2');
  title.id = 'sheet-title';
  const body = el('div', '', 'dialog-body'),
    status = el('p', '', 'feedback');
  status.setAttribute('role', 'status');
  let busy = false;
  /** @type {HTMLElement|null} */
  let origin = null;
  const close = button('Close', () => {
    dismiss();
  });
  const daylight = button('☀', () => {
    const bright = dialog.classList.toggle('daylight');
    daylight.setAttribute('aria-pressed', String(bright));
    daylight.textContent = bright ? '☾' : '☀';
  });
  daylight.className = 'daylight-toggle';
  daylight.title = 'Daylight contrast';
  daylight.setAttribute('aria-label', daylight.title);
  daylight.setAttribute('aria-pressed', 'false');
  header.append(title, daylight, close);
  dialog.append(header, body, status);
  document.body.append(dialog);
  dialog.addEventListener('cancel', (event) => {
    if (busy) event.preventDefault();
  });
  // Search and dates share one non-modal panel. Editors stay modal.
  /** @type {HTMLElement|null} */
  let anchor = null;
  function release() {
    anchor?.setAttribute('aria-expanded', 'false');
    anchor = null;
  }
  function dismiss() {
    if (busy || !dialog.open) return;
    release();
    dialog.close();
  }
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (
        anchor &&
        event.target instanceof Node &&
        !dialog.contains(event.target) &&
        !anchor.contains(event.target)
      )
        dismiss();
    },
    true
  );
  document.addEventListener('keydown', (event) => {
    if (anchor && event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      dismiss();
    }
  });
  dialog.addEventListener('close', () => {
    // A result may have opened an editor before this queued event arrived.
    if (dialog.open) return;
    release();
    if (document.activeElement === document.body && origin?.isConnected)
      origin.focus({ preventScroll: true });
    origin = null;
  });
  return {
    dialog,
    body,
    status,
    /** @param {string} name @param {HTMLElement} content @param {HTMLElement} [trigger] */
    open(name, content, trigger) {
      if (busy) return;
      if (anchor && anchor === trigger) return dismiss();
      if (dialog.open && !!trigger !== !!anchor) dismiss();
      release();
      if (trigger) {
        anchor = trigger;
        anchor.setAttribute('aria-expanded', 'true');
        origin = trigger;
      } else if (!dialog.open) {
        origin = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      dialog.classList.toggle('tool-panel', !!trigger);
      title.textContent = name;
      const compact = content.matches('.entry-form,.quick-list');
      dialog.classList.toggle('compact-sheet', compact);
      close.textContent = compact || trigger ? '×' : 'Close';
      close.setAttribute('aria-label', 'Close');
      body.replaceChildren(content);
      status.textContent = '';
      if (!dialog.open) {
        if (trigger) dialog.show();
        else dialog.showModal();
      }
      dialog.scrollTop = 0;
      const first = content.querySelector('input[type=search]');
      if (!compact && first instanceof HTMLInputElement) first.focus({ preventScroll: true });
      else close.focus({ preventScroll: true });
    },
    close() {
      dismiss();
    },
    /** @param {boolean} value */
    busy(value) {
      busy = value;
      close.disabled = value;
      dialog.setAttribute('aria-busy', String(value));
    },
    /** @param {string} message */
    message(message) {
      status.textContent = message;
    },
    isBusy: () => busy
  };
}
