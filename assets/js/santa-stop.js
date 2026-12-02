/* ============================================================
   GROWV — Santa's stop (seasonal)
   ------------------------------------------------------------
   The sleigh parks on the word "Move" in the headline and Santa hops off to
   shovel the snow from it. Where that word actually sits depends on the
   viewport: the headline is fluid type (clamp + container units) inside a
   centred column, so the word moves both horizontally and vertically as the
   window changes. CSS cannot read that, so this measures it and publishes
   the result as custom properties; the keyframes in christmas.css then
   animate to var(--park-x) / var(--park-y) instead of to a guess.

   Nothing here starts, stops or sequences the animation — that stays in CSS.
   This only answers "where is the word?".

   Delete this <script> along with the christmas.css <link> and the hero
   falls back to a plain flyover: every variable below has a sane fallback
   baked into the stylesheet.
   ============================================================ */
(function () {
  'use strict';

  var scene = document.querySelector('.season-scene');
  var word = document.getElementById('snowWord');
  var santa = document.querySelector('.santa');
  if (!scene || !word || !santa) return;

  /* The whole sequence is motion, so a reduced-motion visitor gets none of
     it — and without the class the stylesheet keeps the scene static. */
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (calm.matches) return;

  /* Fraction of the sleigh artwork's height at which the runners sit, taken
     from the drawing's own viewBox (runner path at y=94 of 120). Parking is
     "runners on the word", not "box top at the word". */
  var RUNNER = 0.78;

  function measure() {
    var s = scene.getBoundingClientRect();
    var w = word.getBoundingClientRect();
    /* offsetWidth/Height, not the rect: the rect is the TRANSFORMED box, and
       mid-flip the sleigh is scaled through zero. Layout size is stable. */
    var sw = santa.offsetWidth;
    var sh = santa.offsetHeight;
    if (!w.width || !sw || !s.height) return;

    var wx = w.left - s.left;
    var wy = w.top - s.top;

    scene.style.setProperty('--word-x', wx.toFixed(1) + 'px');
    scene.style.setProperty('--word-y', wy.toFixed(1) + 'px');
    scene.style.setProperty('--word-w', w.width.toFixed(1) + 'px');
    scene.style.setProperty('--word-h', w.height.toFixed(1) + 'px');

    /* Centre the sleigh on the word, runners resting on its cap. */
    scene.style.setProperty('--park-x', (wx + w.width / 2 - sw / 2).toFixed(1) + 'px');
    scene.style.setProperty('--park-y', (wy - sh * RUNNER).toFixed(1) + 'px');

    /* The second pass flies low over the neighbourhood instead, so the two
       crossings are at visibly different heights. */
    scene.style.setProperty('--low-y', (s.height * 0.70 - sh).toFixed(1) + 'px');

    scene.classList.add('is-measured');
  }

  measure();

  /* The display serif loads late; until it does the word is the wrong width
     and in the wrong place. */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(measure).catch(function () {});
  }
  window.addEventListener('load', measure);

  var t = 0;
  window.addEventListener('resize', function () {
    clearTimeout(t);
    t = setTimeout(measure, 150);
  });

  /* If the visitor turns reduced motion on mid-visit, stop maintaining the
     parking spot — the stylesheet will have hidden the scene by then. */
  var onCalm = function (e) { if (!e.matches) measure(); };
  if (calm.addEventListener) calm.addEventListener('change', onCalm);
  else if (calm.addListener) calm.addListener(onCalm);
})();
