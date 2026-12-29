/* =========================================================
   GROWV — Spanish callback form (espanol.html)
   ---------------------------------------------------------
   Posts to the same Apps Script endpoint as every other form on the
   site, so these leads reach the same inbox and sheet. Source is
   "mygrowv.com/espanol". The script stores a fixed set of columns, so
   the call-back time and what they want travel inside `message`.

   Only the phone is required. If someone types a phone number and leaves
   without pressing the button, what they typed is sent anyway, marked
   INCOMPLETE, with source "mygrowv.com/espanol-partial". espanol.html and
   privacy.html both say so; change them together with this.
   ========================================================= */
(() => {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('esForm');
    if (!form) return;
    const status = document.getElementById('esStatus');
    const button = document.getElementById('esSubmit');
    const label = button.querySelector('span');
    const originalLabel = label.textContent;
    const val = (n) => form.elements[n].value.trim();

    const CALL = '<a href="tel:+18019403551">(801)&nbsp;940-3551</a>';
    const say = (html) => { status.innerHTML = html; status.hidden = !html; };

    const digits = (s) => s.replace(/\D/g, '');
    const valid = (el) => (el.name === 'phone'
      ? digits(el.value).length >= 10
      : el.value.trim() !== '');

    const check = (el) => {
      const ok = valid(el);
      const err = document.getElementById(el.getAttribute('aria-describedby'));
      err.textContent = ok ? '' : el.dataset.error;
      err.hidden = ok;
      if (ok) el.removeAttribute('aria-invalid');
      else el.setAttribute('aria-invalid', 'true');
      return ok;
    };

    const required = Array.from(form.querySelectorAll('[required]'));
    // Clear a complaint as soon as it is fixed; never complain mid-typing.
    required.forEach((el) => ['input', 'change'].forEach((ev) =>
      el.addEventListener(ev, () => { if (el.hasAttribute('aria-invalid')) check(el); })));

    let finished = false;      // the full form was sent, or is being sent
    let partialSent = false;
    let asked = false;         // they pressed the button, so it is a real request

    function payload(partial) {
      const details = val('details');
      const or = (n) => val(n) || 'not answered';
      return {
        name: val('name'),
        email: '',
        phone: val('phone'),
        message: [
          partial
            ? 'INCOMPLETE: this person started the Spanish form and left without '
              + 'pressing send. They have NOT asked for a call; treat it as a warm '
              + 'lead. They speak Spanish.'
            : 'SPANISH FORM: please call back in Spanish.',
          !partial && partialSent
            ? 'This replaces the INCOMPLETE lead from the same phone number.' : '',
          'Best time to call: ' + or('best_time'),
          'Looking for: ' + or('looking_for'),
          details ? '\nIn their words:\n' + details : '',
        ].filter(Boolean).join('\n'),
        source: partial ? 'mygrowv.com/espanol-partial' : 'mygrowv.com/espanol',
        submitted_at: new Date().toISOString(),
      };
    }

    // Leaving without sending. sendBeacon is the only request that survives a
    // closing tab. Without a full phone number there is nobody to call, so
    // nothing is sent.
    const sendPartial = () => {
      if (finished || partialSent || form.elements.hp_check.value) return;
      if (digits(val('phone')).length < 10) return;
      const endpoint = window.GROWV_FORM_ENDPOINT;
      if (!endpoint || !navigator.sendBeacon) return;
      try {
        partialSent = navigator.sendBeacon(endpoint,
          new Blob([JSON.stringify(payload(!asked))], { type: 'text/plain;charset=utf-8' }));
      } catch (_) { /* nothing more we can do while leaving */ }
    };
    // pagehide covers closing and navigating; on phones, switching away is
    // often the real end of the visit.
    window.addEventListener('pagehide', sendPartial);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') sendPartial();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (button.disabled) return;
      say('');

      // Never drop anyone silently: say so, clear the trap, let them retry.
      if (form.elements.hp_check.value) {
        form.elements.hp_check.value = '';
        say('No se envió. Por favor toque el botón otra vez.');
        return;
      }

      const bad = required.filter((el) => !check(el));
      if (bad.length) { bad[0].focus(); return; }

      if (window.growvTrack) window.growvTrack('form_submit', { form: 'espanol' });

      asked = true;
      const data = payload(false);
      finished = true;   // no partial while this is on its way
      button.disabled = true;
      label.textContent = 'Enviando…';

      try {
        const endpoint = window.GROWV_FORM_ENDPOINT;
        if (!endpoint) throw new Error('No endpoint');
        const res = await fetch(endpoint, {
          method: 'POST',
          keepalive: true,   // still goes out if they leave right after pressing
          // text/plain avoids a CORS preflight Apps Script can't answer.
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error('Bad response ' + res.status);
        // Apps Script answers 200 even when it failed; the body is the verdict.
        let verdict = null;
        try { verdict = await res.json(); } catch (_) { /* unreadable: let it pass */ }
        if (verdict && verdict.ok === false) throw new Error(verdict.error || 'unknown');
      } catch (_) {
        finished = false;
        say('Algo salió mal y no se envió. Inténtelo otra vez o llame al ' + CALL + '.');
        button.disabled = false;
        label.textContent = originalLabel;
        return;
      }

      // They are a lead now, so the home page pop-up leaves them alone for
      // the same 180 days it gives anyone who registers (REMEMBER_DAYS).
      try {
        window.localStorage.setItem('growv_registered', String(Date.now() + 180 * 864e5));
      } catch (_) {}
      if (window.growvTrack) {
        window.growvTrack('generate_lead', { form: 'espanol', value: 1 }, 'Lead');
      }
      form.hidden = true;
      document.getElementById('esIntro').hidden = true;
      document.getElementById('esDone').hidden = false;
      window.scrollTo({ top: 0, behavior: 'instant' });
      document.getElementById('esDoneTitle').focus({ preventScroll: true });
    });
  });
})();
