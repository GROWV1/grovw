/* =========================================================
   GROWV — cookie banner
   ---------------------------------------------------------
   Shows a small bilingual banner until the visitor picks
   Accept or Decline, then remembers the choice for 12 months.

   - The choice lives in localStorage: 'growv_consent' = 'granted' | 'denied'
     and 'growv_consent_at' = timestamp. analytics.js reads it.
   - A browser sending Global Privacy Control (GPC) is treated as
     "Decline" automatically and is not shown the banner.
   - Any element with [data-cookie-settings] reopens the banner, so the
     visitor can change their mind ("Cookie settings" in the footer).

   Load this AFTER analytics.js (both deferred) and add
   assets/css/consent.css to the page.
   ========================================================= */
(() => {
  'use strict';

  const KEY = 'growv_consent';
  const KEY_AT = 'growv_consent_at';
  const TTL_MS = 365 * 24 * 60 * 60 * 1000;

  const get = (k) => { try { return window.localStorage.getItem(k); } catch (_) { return null; } };
  const set = (k, v) => { try { window.localStorage.setItem(k, v); } catch (_) {} };

  const stored = () => {
    const v = get(KEY);
    const at = parseInt(get(KEY_AT) || '0', 10);
    if ((v === 'granted' || v === 'denied') && Date.now() - at < TTL_MS) return v;
    return null;
  };

  // Cookie policy lives at the site root; landing pages one folder down
  // are not wired to this banner, so a root-relative link is safe.
  const POLICY = '/cookies.html';

  const TEXT = {
    en: {
      label: 'Cookie notice',
      body: 'We use cookies from Google Analytics to understand how people use this site. ' +
            'They are only set if you accept. We never sell your information.',
      more: 'Cookie Policy',
      accept: 'Accept',
      decline: 'Decline',
      other: 'Español',
    },
    es: {
      label: 'Aviso de cookies',
      body: 'Usamos cookies de Google Analytics para entender cómo se usa este sitio. ' +
            'Solo se activan si usted acepta. Nunca vendemos su información.',
      more: 'Política de cookies',
      accept: 'Aceptar',
      decline: 'Rechazar',
      other: 'English',
    },
  };

  let lang = /^es\b/i.test(navigator.language || '') ? 'es' : 'en';
  let banner = null;

  const render = () => {
    const t = TEXT[lang];
    banner.setAttribute('lang', lang);
    banner.setAttribute('aria-label', t.label);
    banner.innerHTML =
      `<p class="consent__text">${t.body} <a href="${POLICY}">${t.more}</a>.</p>` +
      '<div class="consent__actions">' +
        `<button type="button" class="consent__btn" data-consent="denied">${t.decline}</button>` +
        `<button type="button" class="consent__btn consent__btn--primary" data-consent="granted">${t.accept}</button>` +
        `<button type="button" class="consent__lang" data-consent-lang>${t.other}</button>` +
      '</div>';
  };

  const choose = (value) => {
    set(KEY, value);
    set(KEY_AT, String(Date.now()));
    if (typeof window.growvSetConsent === 'function') window.growvSetConsent(value === 'granted');
    hide();
  };

  const show = () => {
    if (!banner) {
      banner = document.createElement('section');
      banner.className = 'consent';
      banner.setAttribute('role', 'region');
      banner.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        if (btn.hasAttribute('data-consent-lang')) {
          lang = lang === 'es' ? 'en' : 'es';
          render();
          banner.querySelector('[data-consent-lang]').focus();
          return;
        }
        const v = btn.getAttribute('data-consent');
        if (v) choose(v);
      });
      document.body.appendChild(banner);
      // Tell the pinned call buttons how tall the banner is, so they sit
      // above it instead of underneath. Goes back to 0 when it is hidden.
      if ('ResizeObserver' in window) {
        new ResizeObserver(() => {
          document.documentElement.style.setProperty('--consent-h', `${banner.offsetHeight}px`);
        }).observe(banner);
      }
    }
    render();
    banner.hidden = false;
  };

  const hide = () => { if (banner) banner.hidden = true; };

  document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('click', (e) => {
      const opener = e.target.closest && e.target.closest('[data-cookie-settings]');
      if (!opener) return;
      e.preventDefault();
      show();
      const first = banner.querySelector('button');
      if (first) first.focus();
    });

    if (stored()) return;

    // Global Privacy Control: honor it as a "Decline" without asking.
    if (navigator.globalPrivacyControl === true) {
      choose('denied');
      return;
    }

    show();
  });
})();
