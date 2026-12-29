/* =========================================================
   GROWV — Spanish callback form (espanol.html)
   ---------------------------------------------------------
   Posts to the same Apps Script endpoint as every other form on the
   site, so these leads reach the same inbox and sheet. Source is
   "mygrowv.com/espanol". The script stores a fixed set of columns, so
   the call-back time and what they want travel inside `message`.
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

      const details = val('details');
      const data = {
        name: val('name'),
        email: '',
        phone: val('phone'),
        message: [
          'SPANISH FORM: please call back in Spanish.',
          'Best time to call: ' + val('best_time'),
          'Looking for: ' + val('looking_for'),
          details ? '\nIn their words:\n' + details : '',
        ].filter(Boolean).join('\n'),
        source: 'mygrowv.com/espanol',
        submitted_at: new Date().toISOString(),
      };

      button.disabled = true;
      label.textContent = 'Enviando…';

      try {
        const endpoint = window.GROWV_FORM_ENDPOINT;
        if (!endpoint) throw new Error('No endpoint');
        const res = await fetch(endpoint, {
          method: 'POST',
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
