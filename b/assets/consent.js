/* Colony Law consent manager. Opt-in: nothing tracking-related loads or sets cookies before Accept.
   Loaded synchronously in <head> so Consent Mode v2 defaults are "denied" before anything else runs. */
(function () {
  var C = window.COLONY_CONFIG || {}, CC = C.consent || {};
  var KEY = CC.storageKey || 'colony_consent_v1', MONTHS = CC.months || 12;
  var html = document.documentElement, loadedThisPage = false;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  gtag('consent', 'default', { ad_storage: 'denied', analytics_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    functionality_storage: 'denied', personalization_storage: 'denied', security_storage: 'granted' });

  function signal() {
    try {
      if (CC.honorGPC !== false && navigator.globalPrivacyControl === true) return 'gpc';
      var dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack;
      if (CC.honorDNT !== false && (dnt === '1' || dnt === 'yes')) return 'dnt';
    } catch (e) {}
    return '';
  }
  function readStored() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!o || (o.v !== 'granted' && o.v !== 'denied')) return null;
      if (Date.now() - o.t > MONTHS * 30.4375 * 864e5) { localStorage.removeItem(KEY); return null; }
      return o.v;
    } catch (e) { return null; }
  }
  function store(v) { try { localStorage.setItem(KEY, JSON.stringify({ v: v, t: Date.now() })); } catch (e) {} }
  var sig = signal();
  var state = sig ? 'denied' : readStored();      // 'granted' | 'denied' | null (not chosen yet)
  if (sig) { try { if (readStored() === 'granted') localStorage.removeItem(KEY); } catch (e) {} }

  function updateGoogle(v) {
    var g = v === 'granted' ? 'granted' : 'denied';
    gtag('consent', 'update', { ad_storage: g, analytics_storage: g, ad_user_data: g, ad_personalization: g });
  }
  if (state === 'granted') updateGoogle('granted');
  if (state === null) html.classList.add('consent-pending');   // banner is in the document flow; no layout shift

  function clearCookies() {
    try { localStorage.removeItem('colony_attr_v1'); sessionStorage.removeItem('colony_sid'); } catch (e) {}
    var re = /^(_ga|_gid|_gat|_gcl|_gac|_gb|_clck|_clsk|CLID|SM|MR|MUID|ANONCHK|calltrk|_ce\.|__utm)/;
    var host = location.hostname, parts = host.split('.'), doms = [host, '.' + host];
    for (var i = 1; i < parts.length - 1; i++) doms.push('.' + parts.slice(i).join('.'));
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (!re.test(n)) return;
      doms.forEach(function (d) { document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=' + d; });
      document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    });
  }

  function emit() { try { document.dispatchEvent(new CustomEvent('colony:consent', { detail: { state: state } })); } catch (e) {} }

  var API = window.ColonyConsent = {
    state: function () { return state; },
    markLoaded: function () { loadedThisPage = true; },
    info: function () { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return { ts: o && o.t ? new Date(o.t).toISOString() : '', version: 'v1' }; } catch (e) { return { ts: '', version: 'v1' }; } },
    set: function (v) {
      var was = state; state = v; store(v); updateGoogle(v);
      html.classList.remove('consent-pending');
      var live = document.getElementById('consent-live');
      if (live) live.textContent = v === 'granted' ? 'Saved. Analytics and call tracking are on. You can change this with Manage consent in the footer.' : 'Saved. Analytics and call tracking stay off. You can change this with Manage consent in the footer.';
      if (v === 'denied' && (was === 'granted' || loadedThisPage)) { clearCookies(); setTimeout(function () { location.reload(); }, 400); return; }
      emit();
      var m = document.querySelector('[data-consent-open]'); if (m) m.focus();
    },
    open: function () {
      var b = document.getElementById('consent'); if (!b) return;
      var s = signal();
      b.classList.toggle('is-signal', !!s);
      var sm = b.querySelector('.consent-signal'); if (sm) sm.hidden = !s;
      html.classList.add('consent-pending');
      var h = b.querySelector('.consent-title'); if (h) { h.scrollIntoView({ block: 'nearest' }); window.scrollTo(0, 0); h.focus(); }
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('consent');
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-consent],[data-consent-open],[data-consent-close]'); if (!t) return;
      if (t.hasAttribute('data-consent-open')) { e.preventDefault(); API.open(); }
      else if (t.hasAttribute('data-consent-close')) { html.classList.remove('consent-pending'); var m = document.querySelector('[data-consent-open]'); if (m) m.focus(); }
      else if (!signal()) { API.set(t.getAttribute('data-consent') === 'accept' ? 'granted' : 'denied'); }
    });
    if (b) b.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state !== null) html.classList.remove('consent-pending'); });
    emit();
  });
})();
