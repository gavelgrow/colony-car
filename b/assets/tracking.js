/* Colony Law tracking loader. Does nothing until ColonyConsent says "granted" (and only in the production build). */
(function () {
  var C = window.COLONY_CONFIG || {}, ids = C.ids || {}, loaded = false, formStarted = false;
  function addScript(src) { var s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }
  function params(extra) {
    var p = { page: location.pathname };
    if (C.versionTag && C.versionTag.indexOf('__') !== 0) p.site_version = C.versionTag;
    for (var k in extra) p[k] = extra[k];
    return p;
  }
  function track(name, extra) {
    if (!loaded || typeof window.gtag !== 'function') return;
    var p = params(extra || {}); p.transport_type = 'beacon';
    window.gtag('event', name, p);
  }
  function load() {
    if (loaded || !C.trackingEnabled) return;
    if (!window.ColonyConsent || window.ColonyConsent.state() !== 'granted') return;
    loaded = true; window.ColonyConsent.markLoaded();
    window.gtag('js', new Date());
    window.gtag('config', ids.ga4);
    window.gtag('config', ids.ads);
    addScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ids.ga4));
    (function (c, l, a, r, i, t, y) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i; y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, document, 'clarity', 'script', ids.clarity);
    window.clarity('consentv2', { ad_Storage: 'granted', analytics_Storage: 'granted' });
    addScript(ids.callrailSwap);
  }
  function where(a) {
    if (a.closest('.bar')) return 'sticky_bar'; if (a.closest('.mnav')) return 'menu'; if (a.closest('header')) return 'header';
    if (a.closest('footer')) return 'footer'; return 'body';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="tel:"]');
    if (a) track('phone_call', { link_location: where(a), phone_number: (a.getAttribute('href') || '').replace('tel:', '') });
  });
  function startForm(name) { if (formStarted) return; formStarted = true; track('form_start', { form_name: name }); }

  /* Attribution (first and last touch). Read from the URL only AFTER consent; stored under one key, cleared on Decline. */
  var AKEY = 'colony_attr_v1', AMAX = 90 * 864e5;
  var APARAMS = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  function granted() { return !!(C.trackingEnabled && window.ColonyConsent && window.ColonyConsent.state() === 'granted'); }
  function readAttr() { try { var o = JSON.parse(localStorage.getItem(AKEY) || 'null'); if (!o || Date.now() - o.t > AMAX) return null; return o; } catch (e) { return null; } }
  function captureAttr() {
    if (!granted()) return;
    var qs = new URLSearchParams(location.search), cur = {}, sig = false;
    APARAMS.forEach(function (k) { var v = qs.get(k); if (v) { cur[k] = v.slice(0, 512); sig = true; } });
    var st = readAttr() || {}, now = new Date().toISOString();
    var base = { landing_page: location.origin + location.pathname, referrer: (document.referrer || '').split('?')[0].slice(0, 512) };
    if (!st.first) st.first = Object.assign({}, cur, base, { first_touch_at: now });
    if (sig || !st.last) st.last = Object.assign({}, cur, base, { last_touch_at: now });
    st.t = Date.now();
    try { localStorage.setItem(AKEY, JSON.stringify(st)); } catch (e) {}
  }
  window.ColonyAttr = { get: function () { if (!granted()) return null; captureAttr(); return readAttr(); } };
  document.addEventListener('colony:consent', function () { if (granted()) captureAttr(); else { try { localStorage.removeItem(AKEY); } catch (e) {} } });

  /* GavelGrow intake embed re-dispatches gg:submitted on document. Partial saves are skipped. Only fires after consent (track() is a no-op otherwise). */
  document.addEventListener('gg:submitted', function (e) {
    var d = (e && e.detail) || {};
    if (d.isPartial) return;
    track('generate_lead', { form_name: 'gavelgrow_intake', lead_id: d.leadId || '', value: 1, currency: 'USD' });
  });

  window.ColonyTrack = {
    event: track,
    isLoaded: function () { return loaded; },
    /* called by ColonyForms on a successful submit; wired for when the real form lands */
    formStart: startForm,
    leadSuccess: function (info) { track('generate_lead', { form_name: (info && info.form) || 'lead_form', lead_id: (info && info.leadId) || '', value: 1, currency: 'USD' }); }
  };
  document.addEventListener('colony:consent', load);
  if (document.readyState !== 'loading') load(); else document.addEventListener('DOMContentLoaded', load);
})();
