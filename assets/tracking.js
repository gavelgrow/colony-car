/* Consent-gated tracking loader. Runs only after ColonyConsent reports 'granted'.
   Loads: GA4 + Google Ads tag (gtag.js), Microsoft Clarity, CallRail swap.js. NOT the GTM container. */
(function () {
  var C = window.COLONY_CONFIG || {}, loaded = false, d = document;
  function vtag() { return C.versionTag && !/^TODO/.test(C.versionTag) ? { version_tag: C.versionTag } : {}; }
  function ev(name, params) {
    if (!loaded || typeof window.gtag !== 'function') return;
    var p = { page: location.pathname }, v = vtag(), k;
    for (k in v) p[k] = v[k];
    for (k in (params || {})) p[k] = params[k];
    p.transport_type = 'beacon';
    window.gtag('event', name, p);
  }
  function script(src) { var s = d.createElement('script'); s.async = true; s.src = src; d.head.appendChild(s); return s; }

  function load() {
    if (loaded) return; loaded = true;
    if (C.callrailSwap) script(C.callrailSwap);
    window.gtag('js', new Date());
    var base = {}, v = vtag(), k; for (k in v) base[k] = v[k];
    if (C.ga4) { script('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(C.ga4)); window.gtag('config', C.ga4, base); }
    if (C.googleAds) window.gtag('config', C.googleAds);
    if (C.clarity) {
      (function (c, l, a, r, i, t, y) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); }; t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i; y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, d, 'clarity', 'script', C.clarity);
      window.clarity('consentv2', { ad_Storage: 'granted', analytics_Storage: 'granted' });
    }
  }

  /* events: attached always, but they do nothing until consent has loaded the tags (ev() checks `loaded`) */
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="tel:"]'); if (!a) return;
    ev('phone_call', { link_text: (a.textContent || '').trim().slice(0, 40), link_url: a.getAttribute('href') });
  }, true);
  /* The intake form is a cross-site iframe, so first-focus events cannot be seen here. embed.js re-dispatches
     gg:submitted on document when a lead is saved. Partial saves (isPartial) are not leads. */
  d.addEventListener('gg:submitted', function (e) {
    var det = (e && e.detail) || {};
    if (det.isPartial) return;
    ev('generate_lead', { form_id: 'gavelgrow-intake' });
  });

  /* Native forms (form.js) announce a saved lead, and the first focus in a form, on document. Both still wait for consent via ev(). */
  d.addEventListener('colony:lead', function (e) { ev('generate_lead', { form_id: (e.detail && e.detail.formId) || 'native' }); });
  d.addEventListener('colony:form-start', function (e) { ev('form_start', { form_id: (e.detail && e.detail.formId) || 'native' }); });

  window.ColonyTrack = { event: ev, loaded: function () { return loaded; } };
  if (window.ColonyConsent) window.ColonyConsent.onGrant(load);
})();
