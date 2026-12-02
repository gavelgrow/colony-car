/* Consent-gated tracking. Runs only after ColonyConsent reports 'granted'. Event map: see TRACKING-MAP-A.md.
   Loads: GA4 + Google Ads tag (gtag.js), Microsoft Clarity, CallRail swap.js. NOT the GTM container.
   Every event carries site_version, page_type and page_variant. Tracking failures are silent: nothing here can block a form or a link. */
(function () {
  var C = window.COLONY_CONFIG || {}, X = window.ColonyCtx || { test: false, pageType: function () { return 'page'; }, attorney: function () { return ''; } }, loaded = false, d = document;
  var ids = { ga_client_id: '', ga_session_id: '', clarity: '', callrail: '' };

  function base() { return { site_version: X.siteVersion || 'a', page_type: X.pageType(), page_variant: X.pageVariant || 'default', page: location.pathname }; }
  function ev(name, params) {
    if (!loaded || typeof window.gtag !== 'function') return;
    try {
      var p = base(), k; for (k in (params || {})) p[k] = params[k];
      p.transport_type = 'beacon';
      window.gtag('event', name, p);
    } catch (e) {}
  }
  function script(src) { var s = d.createElement('script'); s.async = true; s.src = src; d.head.appendChild(s); return s; }

  /* where on the page a click happened */
  function loc(el) {
    if (el.closest('.bar')) return 'sticky_bar';
    if (el.closest('header.top')) return 'header';
    if (el.closest('.site-foot')) return 'footer';
    if (X.pageType() === 'contact' && el.closest('.c-hero, .ways, .w-form')) return 'contact_page';
    if (el.closest('.person, .kf, .bio-ph')) return 'attorney_card';
    if (el.closest('.phero, .hero')) return 'hero';
    if (el.closest('.close')) return 'closing_band';
    return 'inline';
  }
  function text(el) { return ((el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim()).slice(0, 60); }

  function load() {
    if (loaded) return; loaded = true;
    var b = base(), cfg = { site_version: b.site_version, page_type: b.page_type, page_variant: b.page_variant };
    if (X.test) { cfg.traffic_type = 'internal'; cfg.debug_mode = true; }            /* ?gg_test=1: keeps test traffic out of reports */
    if (C.callrailSwap && !X.test) script(C.callrailSwap);
    window.gtag('js', new Date());
    if (C.ga4) {
      script('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(C.ga4));
      window.gtag('config', C.ga4, cfg);
      try {
        window.gtag('get', C.ga4, 'client_id', function (v) { ids.ga_client_id = v || ''; });
        window.gtag('get', C.ga4, 'session_id', function (v) { ids.ga_session_id = String(v || ''); });
      } catch (e) {}
    }
    if (C.googleAds) window.gtag('config', C.googleAds);
    if (C.clarity && !X.test) {                                                       /* Clarity is not loaded for test traffic */
      (function (c, l, a, r, i, t, y) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); }; t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i; y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, d, 'clarity', 'script', C.clarity);
      window.clarity('consentv2', { ad_Storage: 'granted', analytics_Storage: 'granted' });
      window.clarity('set', 'site_version', b.site_version); window.clarity('set', 'page_type', b.page_type);
    }
    if (b.page_type === 'attorney') ev('attorney_view', { attorney_name: X.attorney() });
    startScroll(); startEngaged();
  }

  /* ---- clicks: phone_call, vcard_download, map_or_directions_click, cta_click, nav_click (one handler, first match wins) ---- */
  d.addEventListener('click', function (e) {
    if (!loaded || !e.target.closest) return;
    var a = e.target.closest('a');
    var sum = e.target.closest('details[name=faq] > summary');
    if (sum && !sum.parentNode.open) { ev('faq_open', { question: text(sum.querySelector('.q') || sum).slice(0, 80), faq_index: [].indexOf.call(sum.parentNode.parentNode.children, sum.parentNode) + 1 }); return; }
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/^tel:/i.test(href)) { ev('phone_call', { cta_location: loc(a), phone_display: text(a), link_url: href }); return; }
    if (/\.vcf($|\?)/i.test(href) || a.hasAttribute('download')) { ev('vcard_download', { attorney_name: X.attorney(), cta_location: loc(a) }); return; }
    if (/maps\.google|google\.[a-z.]+\/maps|goo\.gl\/maps/i.test(href) || /directions/i.test(a.textContent)) { ev('map_or_directions_click', { cta_location: loc(a) }); return; }
    if (a.matches('a.btn, .bar a, a.ph, a.call, .cta-row a') ) { ev('cta_click', { cta_location: loc(a), cta_text: text(a), link_url: href.slice(0, 120) }); return; }
    if (a.closest('#site-nav, .dd, .ft-nav, a.logo') || a.matches('a.logo')) { ev('nav_click', { menu_item: text(a), menu_area: a.closest('.site-foot') ? 'footer' : 'header', link_url: href.slice(0, 120) }); }
  }, true);

  /* ---- forms (form.js dispatches these; they wait for consent through ev) ---- */
  function fp(e, extra) { var o = { form_name: (e.detail && e.detail.formName) || 'form', form_id: (e.detail && e.detail.formId) || '' }, k; for (k in (extra || {})) o[k] = extra[k]; return o; }
  d.addEventListener('colony:form-start', function (e) { ev('form_start', fp(e)); });
  d.addEventListener('colony:form-attempt', function (e) { ev('form_submit_attempt', fp(e)); });
  d.addEventListener('colony:form-error', function (e) { ev('form_error', fp(e, { field: e.detail.field, code: e.detail.code })); });
  d.addEventListener('colony:form-api-error', function (e) { ev('form_api_error', fp(e, { status: e.detail.status })); });
  d.addEventListener('colony:lead', function (e) {
    ev('generate_lead', fp(e));
    adsConversion(e.detail && e.detail.phone);
  });

  /* ---- Ads secondary conversion with enhanced conversions: SHA-256 of the E.164 phone, after Accept, successful non-test submit only ---- */
  function hex(buf) { return [].map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function adsConversion(digits) {
    if (!loaded || X.test || !C.googleAds || !C.adsConversionLabel) return;
    function send(h) {
      try {
        if (h) window.gtag('set', 'user_data', { sha256_phone_number: h });
        window.gtag('event', 'conversion', { send_to: C.googleAds + '/' + C.adsConversionLabel, site_version: X.siteVersion || 'a', page_type: X.pageType() });
      } catch (e) {}
    }
    var norm = String(digits || '').replace(/\D/g, ''); if (norm.length === 10) norm = '1' + norm;
    if (norm.length === 11 && window.crypto && crypto.subtle && window.TextEncoder) {
      crypto.subtle.digest('SHA-256', new TextEncoder().encode('+' + norm)).then(function (b) { send(hex(b)); }, function () { send(''); });
    } else send('');
  }

  /* ---- scroll_depth 25/50/75/90, once each ---- */
  function startScroll() {
    var seen = {}, tick = false;
    function chk() {
      tick = false;
      var h = d.documentElement.scrollHeight - window.innerHeight; if (h <= 0) return;
      var pct = (window.scrollY || window.pageYOffset) / h * 100;
      [25, 50, 75, 90].forEach(function (t) { if (pct >= t && !seen[t]) { seen[t] = 1; ev('scroll_depth', { percent: t }); } });
    }
    window.addEventListener('scroll', function () { if (!tick) { tick = true; setTimeout(chk, 100); } }, { passive: true });
  }
  /* ---- engaged_time 30/60/120 seconds of VISIBLE time ---- */
  function startEngaged() {
    var secs = 0, marks = [30, 60, 120];
    setInterval(function () {
      if (d.hidden) return;
      secs++;
      if (marks.indexOf(secs) > -1) ev('engaged_time', { seconds: secs });
    }, 1000);
  }

  window.ColonyTrack = { event: ev, loaded: function () { return loaded; }, ids: function () { return ids; } };
  if (window.ColonyConsent) window.ColonyConsent.onGrant(load);
})();
