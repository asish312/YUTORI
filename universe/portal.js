// The opening map and Today share one dissolve. Keep the dialog modal until
// the last frame so a second tap cannot activate something underneath.
function entryPortal(button, dialog, still, finish) {
  const controls = [...dialog.querySelectorAll('#space, header, footer, #fact')];
  const duration = 3;
  let timer,
    remaining,
    age = null;
  const diving = () => age !== null;
  function stop() {
    clearInterval(timer);
    button.hidden = true;
    if (!diving()) return;
    age = null;
    dialog.removeAttribute('data-diving');
    dialog.style.opacity = '';
    document.body.style.removeProperty('--entry-copy');
    for (const node of controls) node.inert = false;
  }
  function dive() {
    if (button.hidden) return;
    if (still() || diving() || !scene) return finish();
    clearInterval(timer);
    age = 0;
    last = 0;
    dialog.setAttribute('data-diving', '');
    for (const node of controls) node.inert = true;
    button.textContent = 'Skip';
    button.focus({ preventScroll: true });
    refresh();
  }
  function tick() {
    button.textContent = 'Enter YUTORI · ' + remaining + 's';
  }
  function start() {
    remaining = 30;
    button.hidden = false;
    tick();
    timer = setInterval(() => {
      if (document.hidden) return;
      --remaining;
      if (remaining === 0 || (remaining === duration && !still())) dive();
      else tick();
    }, 1000);
  }
  button.onclick = dive;

  function advance(dt) {
    if (!diving()) return false;
    age += Math.min(0.16, dt);
    if (still() || age >= duration) {
      finish();
      return true;
    }
    // Reveal the lake first. The greeting waits for the Sun to clear.
    if (age >= 2) {
      document.body.style.setProperty('--entry-copy', String(ease((age - 2.66) / 0.34)));
      revealToday();
      dialog.style.opacity = String(1 - ease((age - 2.12) / 0.64));
    }
    return false;
  }
  return { start, stop, advance, diving, dive, progress: () => (age ?? 0) / duration };
}
