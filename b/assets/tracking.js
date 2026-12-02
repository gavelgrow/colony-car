/* Colony Law tracking. Full event map: TRACKING-MAP-B.md.
   TIER 1 (ColonyCtx): operational context, no IDs, no storage; always safe to send with a lead.
   TIER 2 (ColonyAttr + gtag): attribution and analytics, only after ColonyConsent says "granted", only in the production build.
   Tracking failures are silent and never block a form. */
(function () {
  var C = window.COLONY_CONFIG || {}, ids = C.ids || {}, loaded = false;
  var PTYPES = { '': 'home', 'la-car-accident-lawyer': 'landing', 'los-angeles-personal-injury-lawyer': 'practice', 'beverly-hills-personal-injury-lawyer': 'practice', 'los-angeles-slip-and-fall-lawyer': 'practice',
    'car-accidents': 'practice', 'los-angeles-truck-accident-lawyer': 'truck', 'kevin-k-javidzad': 'attorney', 'ronen-nahouray': 'attorney', 'diamo-dokhanian': 'attorney', 'attorneys': 'attorneys_index', 'about-us': 'about', 'contact-us': 'contact' };
  function slug() { var b = (C.site && C.site.basePath) || '/b/', p = location.pathname; if (p.indexOf(b) === 0) p = p.slice(b.length); return p.replace(/^\/+|\/+$/g, '').split('/')[0] || ''; }

  /* ---------- test marker: ?gg_test=1 (kept for the tab in sessionStorage, never sent in a URL) ---------- */
  var TEST = false;
  try {
    var tq = new URLSearchParams(location.search).get('gg_test');
    if (tq === '1') { sessionStorage.setItem('colony_test', '1'); }
    TEST = sessionStorage.getItem('colony_test') === '1';
  } catch (e) {}

  /* ---------- TIER 1: operational context ---------- */
  function pageType() { var d = document.body && document.body.getAttribute('data-page-type'); return d || PTYPES[slug()] || 'other'; }
  function device() { var w = window.innerWidth || document.documentElement.clientWidth || 0; return w < 600 ? 'phone' : (w < 1024 ? 'tablet' : 'desktop'); }
  function region(el) {
    if (!el || !el.closest) return 'inline';
    if (el.closest('.bar')) return 'sticky_bar';
    if (el.closest('.top,header,.mnav')) return 'header';
    if (el.closest('footer,.foot-top,.foot-cols,.foot-base')) return 'footer';
    if (el.closest('.acard,.team-card,.tcard')) return 'attorney_card';
    if (pageType() === 'contact') return 'contact_page';
    if (el.closest('.phero,.hero,.splithero,.biohero,.lighthero')) return 'hero';
    if (el.closest('.callband,.contactsec')) return 'closing_band';
    return 'inline';
  }
  function formName(f, stepper) { if (stepper) return 'stepper'; if (pageType() === 'contact') return 'contact_page'; return region(f) === 'hero' ? 'hero_card' : 'closing_band'; }
  window.ColonyCtx = {
    siteVersion: function () { return (C.versionTag && C.versionTag.indexOf('__') !== 0) ? C.versionTag : ''; },
    pageType: pageType, pageVariant: function () { return slug() || 'home'; }, device: device, viewportW: function () { return window.innerWidth || 0; },
    region: region, formName: formName, isTest: function () { return TEST; },
    pageUrl: function () { return location.origin + location.pathname; }   // never query or hash
  };
  function common() { var X = window.ColonyCtx; return { site_version: X.siteVersion(), page_type: X.pageType(), page_variant: X.pageVariant() }; }

  /* ---------- GA4 / Ads / Clarity / CallRail loader (after Accept only) ---------- */
  var ga = { client: '', session: '' };
  function addScript(src) { var s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }
  function granted() { return !!(C.trackingEnabled && window.ColonyConsent && window.ColonyConsent.state() === 'granted'); }
  function track(name, extra) {
    if (!loaded || typeof window.gtag !== 'function') return;
    var p = common(); for (var k in (extra || {})) p[k] = extra[k]; p.transport_type = 'beacon';
    try { window.gtag('event', name, p); } catch (e) {}
  }
  function load() {
    if (loaded || !C.trackingEnabled) return;
    if (!window.ColonyConsent || window.ColonyConsent.state() !== 'granted') return;
    loaded = true; window.ColonyConsent.markLoaded();
    window.gtag('js', new Date());
    var cfg = common(); if (TEST) { cfg.traffic_type = 'internal'; cfg.debug_mode = true; }
    window.gtag('config', ids.ga4, cfg);
    window.gtag('config', ids.ads);
    addScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ids.ga4));
    try { window.gtag('get', ids.ga4, 'client_id', function (v) { ga.client = v || ''; }); window.gtag('get', ids.ga4, 'session_id', function (v) { ga.session = v ? String(v) : ''; }); } catch (e) {}
    if (!TEST) {
      (function (c, l, a, r, i, t, y) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
        t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i; y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, document, 'clarity', 'script', ids.clarity);
      window.clarity('consentv2', { ad_Storage: 'granted', analytics_Storage: 'granted' });
    }
    addScript(ids.callrailSwap);
    startMeters();
  }

  /* ---------- TIER 2: attribution (first and last touch), only after Accept ---------- */
  var AKEY = 'colony_attr_v1', AMAX = 90 * 864e5;
  var APARAMS = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  function readAttr() { try { var o = JSON.parse(localStorage.getItem(AKEY) || 'null'); if (!o || Date.now() - o.t > AMAX) return null; return o; } catch (e) { return null; } }
  function refClean() { try { if (!document.referrer) return ''; var u = new URL(document.referrer); return (u.origin + u.pathname).slice(0, 512); } catch (e) { return ''; } }
  /* Click ids sit in the URL of the landing page view. They are read only once the visitor has accepted, and only from the page view they accepted on or later landings. */
  function captureAttr() {
    if (!granted()) return;
    var qs = new URLSearchParams(location.search), cur = {}, sig = false;
    APARAMS.forEach(function (k) { var v = qs.get(k); if (v) { cur[k] = v.slice(0, 512); sig = true; } });
    sessionId();   // own random id, one per tab session, created only after Accept
    var st = readAttr() || {}, now = new Date().toISOString();
    var base = { landing_page: location.origin + location.pathname, referrer: refClean() };
    if (!st.first) { st.first = Object.assign({}, cur, base, { first_touch_at: now, ts: now }); }
    if (sig || !st.last) { st.last = Object.assign({}, cur, base, { last_touch_at: now, ts: now }); }
    st.t = Date.now();
    try { localStorage.setItem(AKEY, JSON.stringify(st)); } catch (e) {}
  }
  function cookie(re) { var m = document.cookie.match(re); return m ? decodeURIComponent(m[1]) : ''; }
  function sessionId() {
    try { var s = sessionStorage.getItem('colony_sid'); if (!s) { var a = new Uint8Array(8); (window.crypto || {}).getRandomValues && crypto.getRandomValues(a); s = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('') || String(Date.now()); sessionStorage.setItem('colony_sid', s); } return s; } catch (e) { return ''; }
  }
  /* Extra Tier 2 identifiers the platform has no column for. They go into the lead notes ("Analytics" block) after Accept. */
  function tier2Extra() {
    if (!granted()) return null;
    var ci = (window.ColonyConsent.info && window.ColonyConsent.info()) || {}, tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    return { session_id: sessionId(), ga_client_id: ga.client, ga_session_id: ga.session,
      clarity_session: (cookie(/(?:^|;\s*)_clck=([^;^]*)/) || '').split('|')[0], callrail_session: cookie(/(?:^|;\s*)calltrk_session_id=([^;]*)/),
      language: navigator.language || '', timezone: tz, consent_ts: ci.ts || '', consent_version: ci.version || '' };
  }
  window.ColonyAttr = {
    get: function () { if (!granted()) return null; captureAttr(); return readAttr(); },
    extra: tier2Extra
  };
  document.addEventListener('colony:consent', function () { if (granted()) captureAttr(); else { try { localStorage.removeItem(AKEY); sessionStorage.removeItem('colony_sid'); } catch (e) {} } });

  /* ---------- engagement meters (after Accept) ---------- */
  var depthDone = {}, engaged = 0, engagedDone = {}, metersOn = false;
  function startMeters() {
    if (metersOn) return; metersOn = true;
    var tick = false;
    function depth() {
      tick = false; var d = document.documentElement, h = Math.max(d.scrollHeight, document.body.scrollHeight), pct = ((window.pageYOffset || d.scrollTop) + window.innerHeight) / h * 100;
      [25, 50, 75, 90].forEach(function (t) { if (pct >= t && !depthDone[t]) { depthDone[t] = 1; track('scroll_depth', { percent: t }); } });
    }
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(depth); } }, { passive: true });
    depth();
    setInterval(function () {
      if (document.visibilityState !== 'visible') return; engaged++;
      [30, 60, 120].forEach(function (t) { if (engaged >= t && !engagedDone[t]) { engagedDone[t] = 1; track('engaged_time', { seconds: t }); } });
    }, 1000);
    if (pageType() === 'attorney') { var h = document.querySelector('h1'); track('attorney_view', { attorney_name: h ? h.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '' }); }
  }

  /* ---------- click events ---------- */
  function telDisplay(a) { var d = (a.getAttribute('href') || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : txt(a, 30); }
  function txt(el, n) { return (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, n || 60); }
  function pathOf(a) { try { var u = new URL(a.href, location.href); return u.origin === location.origin ? u.pathname : u.origin + u.pathname; } catch (e) { return ''; } }
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var a = t.closest('a[href]'); if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href.indexOf('tel:') === 0) { track('phone_call', { cta_location: region(a), phone_display: telDisplay(a) }); return; }
    if (/\.vcf($|\?)/i.test(href) || a.hasAttribute('data-vcard')) { var h = document.querySelector('h1'); track('vcard_download', { attorney_name: h ? txt(h, 80) : '', cta_location: region(a) }); return; }
    if (/maps\.|goo\.gl\/maps|google\.[a-z.]+\/maps|\/maps\//i.test(href) || /directions/i.test(a.textContent)) { track('map_or_directions_click', { cta_location: region(a) }); return; }
    if (a.matches('.btn') && !a.closest('[data-consent],[data-form-slot] form')) { track('cta_click', { cta_location: region(a), cta_text: txt(a), link_url: pathOf(a) }); return; }
    if (a.closest('.nav,.mnav,.foot-cols')) { track('nav_click', { menu_item: txt(a), nav_location: a.closest('.mnav') ? 'menu' : (a.closest('footer,.foot-cols') ? 'footer' : 'header'), link_url: pathOf(a) }); }
  });
  document.addEventListener('toggle', function (e) {
    var d = e.target; if (d && d.matches && d.matches('details[name=faq]') && d.open) { var s = d.querySelector('summary'); track('faq_open', { question: s ? txt(s, 80) : '' }); }
  }, true);

  /* ---------- form events (called by forms.js) ---------- */
  var started = {};
  function hashPhone(display, cb) {
    var d = String(display || '').replace(/\D/g, ''); if (d.length === 10) d = '1' + d; if (d.length !== 11) return cb('');
    try { crypto.subtle.digest('SHA-256', new TextEncoder().encode('+' + d)).then(function (b) { cb(Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('')); }, function () { cb(''); }); } catch (e) { cb(''); }
  }
  function fire(info) {
    var lead = { form_name: info.form, form_position: info.position || '', lead_id: info.leadId || '' };
    track('generate_lead', lead);
    if (!loaded || TEST || !ids.adsLabel || typeof window.gtag !== 'function') return;
    hashPhone(info.phone, function (h) {
      try { if (h) window.gtag('set', 'user_data', { sha256_phone_number: h }); window.gtag('event', 'conversion', { send_to: ids.ads + '/' + ids.adsLabel }); } catch (e) {}
    });
  }
  window.ColonyTrack = {
    event: track,
    isLoaded: function () { return loaded; },
    formStart: function (name, position) { if (started[name]) return; started[name] = 1; track('form_start', { form_name: name, form_position: position || '' }); },
    formStep: function (form, step, answer) { track('form_step', { form_name: form, step: step, answer: answer }); },
    formError: function (form, field, code) { track('form_error', { form_name: form, field: field, code: code }); },
    formAttempt: function (form, valid) { track('form_submit_attempt', { form_name: form, valid: !!valid }); },
    apiError: function (form, status) { track('form_api_error', { form_name: form, status: status }); },
    leadSuccess: fire
  };
  document.addEventListener('colony:consent', load);
  if (document.readyState !== 'loading') load(); else document.addEventListener('DOMContentLoaded', load);
})();
