/* Opt-in consent for Colony Law PC landing pages.
   Loads synchronously in <head>. Nothing tracking-related loads or is stored until the visitor accepts.
   - Google Consent Mode v2 defaults are written as DENIED before anything else runs.
   - Global Privacy Control or Do Not Track = Decline, and cannot be overridden by the banner.
   - The choice is stored for 12 months (localStorage, with an expiry). */
(function () {
  var C = window.COLONY_CONFIG || {}, KEY = C.consentStorageKey || 'colony_consent_v1';
  var d = document, mem = null, listeners = [], stamp = null;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', { ad_storage: 'denied', analytics_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });

  function signal() {
    var n = navigator, w = window;
    if (n.globalPrivacyControl === true) return 'Global Privacy Control';
    if (n.doNotTrack === '1' || w.doNotTrack === '1' || n.msDoNotTrack === '1') return 'Do Not Track';
    return '';
  }
  function read() {
    try {
      var raw = localStorage.getItem(KEY); if (!raw) return mem;
      var o = JSON.parse(raw);
      if (!o || (o.v !== 'granted' && o.v !== 'denied') || !o.exp || o.exp < Date.now()) { localStorage.removeItem(KEY); return null; }
      stamp = o.t || null; return o.v;
    } catch (e) { return mem; }
  }
  function write(v) {
    mem = v;
    var exp = new Date(); exp.setMonth(exp.getMonth() + (C.consentMonths || 12));
    stamp = new Date().toISOString(); try { localStorage.setItem(KEY, JSON.stringify({ v: v, exp: exp.getTime(), t: stamp })); } catch (e) {}
  }
  function state() { return signal() ? 'denied' : read(); }     /* 'granted' | 'denied' | null */

  function clearCookies() {
    try { localStorage.removeItem('colony_ft'); localStorage.removeItem('colony_lt'); sessionStorage.removeItem('colony_sid'); } catch (e) {}
    var names = d.cookie.split(';').map(function (c) { return c.split('=')[0].trim(); });
    var host = location.hostname.split('.'), doms = [location.hostname];
    for (var i = 1; i < host.length - 1; i++) doms.push('.' + host.slice(i).join('.'));
    names.forEach(function (n) {
      if (!/^(_ga|_gid|_gcl|_gac|_clck|_clsk|CLID|SM|MR|ANONCHK|calltrk|_cltk|__cf_bm_cr)/i.test(n) && !/^(_ga|_gcl|_clck|_clsk)/.test(n)) return;
      doms.forEach(function (dm) { d.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=' + dm; });
      d.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    });
  }
  function set(v) {
    var was = state();
    write(v);
    if (v === 'granted') {
      window.gtag('consent', 'update', { ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' });
      listeners.forEach(function (f) { try { f(); } catch (e) {} });
    } else if (was === 'granted') {         /* withdrawing consent: scripts are already running, so clear and reload */
      clearCookies(); location.reload(); return;
    }
  }

  /* ---------- banner ---------- */
  var el = null;
  function closeBanner(focusMain) {
    if (el && el.parentNode) el.parentNode.removeChild(el);
    el = null;
    if (focusMain) { var m = d.getElementById('main'); if (m) { m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true }); } }
  }
  function mount(reopen) {
    var slot = d.getElementById('cc-slot'); if (!slot) return;
    var sig = signal(), cur = read();
    if (!reopen && (sig || cur)) return;                 /* nothing to ask */
    if (el) return;
    el = d.createElement('section');
    el.className = 'cc'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Privacy choices');
    var inner, PL = '<a href="' + (C.privacyUrl || 'https://colonylaw.com/privacy-policy/') + '" rel="noopener">Privacy policy</a>';
    if (sig) {
      inner = '<p class="cc-t">Your browser sent a privacy signal (' + sig + '), so analytics and ad tools stay off on this site. ' + PL + '</p>' +
              '<div class="cc-b one"><button type="button" class="cc-btn" data-cc="close">OK</button></div>';
    } else {
      inner = '<p class="cc-t"><b>Your privacy choice.</b> We use analytics and ad tools only if you allow them. Nothing loads until you choose. ' + PL +
              (reopen ? ' <span class="cc-s">Current choice: ' + (cur === 'granted' ? 'Accepted' : cur === 'denied' ? 'Declined' : 'none') + '.</span>' : '') + '</p>' +
              '<div class="cc-b"><button type="button" class="cc-btn" data-cc="granted">Accept</button><button type="button" class="cc-btn" data-cc="denied">Decline</button></div>';
    }
    el.innerHTML = '<div class="wrap cc-in">' + inner + '</div>';
    slot.appendChild(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cc]'); if (!b) return;
      var v = b.getAttribute('data-cc');
      if (v === 'close') { closeBanner(true); return; }
      set(v); closeBanner(true);
    });
    el.addEventListener('keydown', function (e) { if (e.key === 'Escape' && (cur || sig)) { closeBanner(true); } });
    if (reopen) { window.scrollTo(0, 0); var f = el.querySelector('button'); if (f) f.focus(); }
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-consent-open]'); if (b) { e.preventDefault(); mount(true); }
  });

  window.ColonyConsent = {
    state: state, signal: signal, mount: mount,
    info: function () { read(); return { state: state(), ts: stamp, version: C.consentVersion || 'v1' }; },
    set: set,
    onGrant: function (f) { if (state() === 'granted') f(); else listeners.push(f); }
  };
  /* test/preview helper: ?consent=reset clears a stored choice. Preview build only. */
  if (C.build === 'preview' && /[?&]consent=reset\b/.test(location.search)) { try { localStorage.removeItem(KEY); } catch (e) {} mem = null; }
})();
