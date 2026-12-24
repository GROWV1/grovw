/* =========================================================
   GROWV — full-screen hero that glides section to section
   ---------------------------------------------------------
   Used on any page whose hero carries data-flip-hero (home and Sell).

   Stops: the hero, then every element marked data-flip-stop, in page order
   (on the home page: the photo, Our agents, About). From the top of a stop,
   one scroll down (wheel, trackpad, swipe, or arrow / Page Down / Space)
   glides to the next stop in about 1.3s; one scroll up from the top of a stop
   glides back to the previous one. A stop much taller than the screen (the
   agents on a phone, say) is not skipped: inside it the page scrolls
   normally. Past the last stop, scrolling is completely normal.

   The "tech" layer:
   - a rail of labelled dots on the right edge (tablet and up) showing which
     section you are on, clickable to glide there
   - a thin gold progress line under the header
   - --hero-p (0 -> 1 as the hero leaves) and --sheet-p on each sheet
     (0 -> 1 as it arrives), which hero-flip.css uses to lift and fade the
     hero text, ease the photo forward and slide each section up like a
     panel.

   Remove this <script> tag and hero-flip.css from a page to turn it off.
   ========================================================= */
(() => {
  const hero = document.querySelector('[data-flip-hero]');
  if (!hero) return;

  const stops = [hero, ...document.querySelectorAll('[data-flip-stop]')];
  if (stops.length === 1) {
    // Older markup: data-flip-hero="#id", or simply the next section.
    const sel = hero.getAttribute('data-flip-hero');
    const next = (sel && document.querySelector(sel)) || hero.nextElementSibling;
    if (next) stops.push(next);
  }
  if (stops.length < 2) return;

  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const DURATION = 1300;
  const NEAR = 10;   // px: counts as "at the top of a stop"
  const TALL = 1.8;  // a stop taller than this many screens is scrolled, not skipped

  const headerH = () =>
    parseInt(getComputedStyle(root).getPropertyValue('--header-h'), 10) || 80;
  const topOf = (el) => (el === hero ? 0
    : Math.round(el.getBoundingClientRect().top + window.scrollY - headerH() + 1));
  const tops = () => stops.map(topOf);

  /* ---------- Rail and progress line ---------- */
  const rail = document.createElement('nav');
  rail.className = 'flip-rail';
  rail.setAttribute('aria-label', 'Page sections');
  rail.innerHTML = stops.map((el, i) => {
    const label = el.getAttribute('data-flip-label') || (i === 0 ? 'Top' : `Section ${i + 1}`);
    return `<button type="button" class="flip-rail__dot" data-i="${i}">` +
      `<span class="flip-rail__num" aria-hidden="true">0${i + 1}</span>` +
      `<span class="flip-rail__label">${label}</span></button>`;
  }).join('') + '<span class="flip-rail__track" aria-hidden="true"><i></i></span>';
  document.body.appendChild(rail);
  const dots = [...rail.querySelectorAll('.flip-rail__dot')];
  const trackFill = rail.querySelector('.flip-rail__track i');

  const bar = document.createElement('div');
  bar.className = 'flip-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  /* ---------- Scroll-linked paint ---------- */
  let ticking = false;
  const paint = () => {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight || 1;
    const t = tops();

    hero.style.setProperty('--hero-p',
      Math.min(1, Math.max(0, y / (hero.offsetHeight || 1))).toFixed(3));

    // Each later stop: 0 while it is a screen away, 1 once it reaches the top.
    stops.forEach((el, i) => {
      if (i === 0) return;
      const p = 1 - Math.min(1, Math.max(0, (t[i] - y) / vh));
      el.style.setProperty('--sheet-p', p.toFixed(3));
    });

    // Which stop are we on? The last one whose top is above mid-screen.
    let cur = 0;
    t.forEach((top, i) => { if (y + vh * 0.45 >= top) cur = i; });
    dots.forEach((d, i) => {
      d.classList.toggle('is-active', i === cur);
      if (i === cur) d.setAttribute('aria-current', 'true');
      else d.removeAttribute('aria-current');
    });
    const span = Math.max(1, t[t.length - 1]);
    trackFill.style.transform = `scaleY(${Math.min(1, y / span).toFixed(3)})`;

    const max = Math.max(1, root.scrollHeight - vh);
    bar.style.transform = `scaleX(${Math.min(1, y / max).toFixed(4)})`;

    // The rail only belongs while you are moving through the stops.
    rail.classList.toggle('is-away', y > t[t.length - 1] + vh * 0.6);
  };
  const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  window.addEventListener('load', queue);
  paint();

  /* ---------- The glide ---------- */
  // Gentle start, an unhurried middle and a soft landing, so it feels like
  // the page is being drawn down rather than jumping.
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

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
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / DURATION);
      window.scrollTo({ top: from + (to - from) * ease(k), behavior: 'instant' });
      if (k < 1) {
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

  // Where should a gesture in this direction go from here, if anywhere?
  const intent = (dir) => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const t = tops();
    if (dir > 0) {
      // Anywhere in the hero: on to the first stop.
      if (y < t[1] - NEAR) return t[1];
      // At the top of a later stop that fits on screen: on to the next one.
      for (let i = 1; i < t.length - 1; i++) {
        if (Math.abs(y - t[i]) <= NEAR) {
          return t[i + 1] - t[i] <= vh * TALL ? t[i + 1] : null;
        }
      }
      return null;
    }
    // Up from inside the hero: back to the very top.
    if (y > 0 && y < t[1] - NEAR) return 0;
    // Up from the top of a stop: back to the previous one, if it was short.
    for (let i = 1; i < t.length; i++) {
      if (Math.abs(y - t[i]) <= NEAR) {
        return i === 1 || t[i] - t[i - 1] <= vh * TALL ? t[i - 1] : null;
      }
    }
    return null;
  };

  // Is the page sitting where the glide is in charge (so momentum is held)?
  const inZone = () => {
    const y = window.scrollY;
    const t = tops();
    return y < t[1] + NEAR || t.some((top) => Math.abs(y - top) <= NEAR);
  };

  const blocked = () =>
    root.classList.contains('is-nav-open') ||
    root.classList.contains('gate-open') ||
    document.querySelector('dialog[open]') !== null;

  /* Wheel and trackpad */
  window.addEventListener('wheel', (e) => {
    if (blocked() || e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    if (busy || performance.now() < lockUntil) {
      if (busy || inZone()) e.preventDefault();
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
    if (busy) { if (e.cancelable) e.preventDefault(); return; }
    if (touchY === null || blocked()) return;
    const dy = touchY - e.touches[0].clientY;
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

  /* Rail clicks */
  rail.addEventListener('click', (e) => {
    const d = e.target.closest('.flip-rail__dot');
    if (d) glide(tops()[Number(d.dataset.i)]);
  });
})();
