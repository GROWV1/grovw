/* =========================================================
   GROWV — full-screen hero that glides to the next section
   ---------------------------------------------------------
   Used on any page whose hero carries data-flip-hero (home and Sell).
   While the visitor is on the hero, the first downward scroll (wheel,
   trackpad, swipe, or arrow / Page Down / Space) glides to the next section
   in about 1.3s. Scrolling up from the top of that section glides back.
   Anywhere else on the page, scrolling is completely normal.

   It also sets --hero-p (0 -> 1 as the hero leaves the screen), which
   hero-flip.css uses to lift and fade the hero text and ease the photo
   forward while the next section slides up over it like a panel.

   Remove this <script> tag and hero-flip.css from a page to turn it off.
   ========================================================= */
(() => {
  const hero = document.querySelector('[data-flip-hero]');
  if (!hero) return;
  // data-flip-hero="#id" names the destination; otherwise the next section.
  const sel = hero.getAttribute('data-flip-hero');
  const team = (sel && document.querySelector(sel)) || hero.nextElementSibling;
  if (!team) return;

  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- Scroll-linked progress for the CSS effect ---- */
  let ticking = false;
  const paint = () => {
    const h = hero.offsetHeight || 1;
    const p = Math.min(1, Math.max(0, window.scrollY / h));
    hero.style.setProperty('--hero-p', p.toFixed(3));
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(paint); }
  }, { passive: true });
  window.addEventListener('resize', paint, { passive: true });
  paint();

  /* ---- The glide ---- */
  const headerH = () =>
    parseInt(getComputedStyle(root).getPropertyValue('--header-h'), 10) || 80;
  const teamTop = () =>
    Math.round(team.getBoundingClientRect().top + window.scrollY - headerH() + 1);

  // Gentle start, a long unhurried middle and a soft landing, so it feels
  // like the page is being drawn down rather than jumping.
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  let busy = false;
  let lockUntil = 0;

  const glide = (to) => {
    if (busy) return;
    const from = window.scrollY;
    if (Math.abs(to - from) < 4) return;
    if (reduced.matches) {
      window.scrollTo({ top: to, behavior: 'instant' });
      return;
    }
    busy = true;
    root.classList.add('is-gliding');
    const dur = 1300;
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      window.scrollTo({ top: from + (to - from) * ease(t), behavior: 'instant' });
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        busy = false;
        root.classList.remove('is-gliding');
        // Swallow the tail of trackpad / Magic Mouse momentum so it does not
        // carry on past the target.
        lockUntil = performance.now() + 450;
      }
    };
    requestAnimationFrame(step);
  };

  // Which way should a scroll gesture go from where we are now?
  // 'down' only from inside the hero, 'up' only from the very top of the team.
  const intent = (dir) => {
    const y = window.scrollY;
    const target = teamTop();
    if (dir > 0 && y < target - 8) return target;
    if (dir < 0 && y > 0 && y <= target + 8) return 0;
    return null;
  };

  const blocked = () =>
    root.classList.contains('is-nav-open') ||
    document.querySelector('dialog[open]') !== null;

  /* Wheel and trackpad */
  window.addEventListener('wheel', (e) => {
    if (blocked() || e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    if (busy || performance.now() < lockUntil) {
      // Mid-glide (or its momentum tail) inside the snap zone: hold still.
      if (window.scrollY <= teamTop() + 8) e.preventDefault();
      return;
    }
    if (Math.abs(e.deltaY) < 2) return;
    const to = intent(Math.sign(e.deltaY));
    if (to === null) return;
    e.preventDefault();
    glide(to);
  }, { passive: false });

  /* Touch: decide on the first real movement of a swipe */
  let touchY = null;
  window.addEventListener('touchstart', (e) => {
    touchY = e.touches.length === 1 ? e.touches[0].clientY : null;
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (touchY === null || blocked()) return;
    const dy = touchY - e.touches[0].clientY;
    if (busy) { if (e.cancelable) e.preventDefault(); return; }
    if (Math.abs(dy) < 12) return;
    const to = intent(Math.sign(dy));
    touchY = null;
    if (to === null) return;
    if (e.cancelable) e.preventDefault();
    glide(to);
  }, { passive: false });
  window.addEventListener('touchend', () => { touchY = null; }, { passive: true });

  /* Keyboard */
  window.addEventListener('keydown', (e) => {
    if (blocked() || e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(tag) || (e.target && e.target.isContentEditable)) return;
    let dir = 0;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) dir = 1;
    if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) dir = -1;
    if (!dir) return;
    const to = intent(dir);
    if (to === null) return;
    e.preventDefault();
    glide(to);
  });
})();
