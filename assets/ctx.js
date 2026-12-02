/* Page and form context shared by form.js and tracking.js. Loads in <head>, after site-config.js and consent.js.
   No requests, no cookies, no storage except the test-marker flag below (sessionStorage, this tab only, spec section 6).
   Everything here is TIER 1 operational context: it describes the page and the device class, not the person. */
(function () {
  var C = window.COLONY_CONFIG || {}, d = document, test = false;
  try {
    if (/[?&]gg_test=1(&|$)/.test(location.search)) sessionStorage.setItem('colony_gg_test', '1');
    test = sessionStorage.getItem('colony_gg_test') === '1';
  } catch (e) { test = /[?&]gg_test=1(&|$)/.test(location.search); }
  function body() { return d.body || d.documentElement; }
  window.ColonyCtx = {
    test: test,                                                         /* ?gg_test=1 marker, see TRACKING-MAP-A.md */
    siteVersion: C.siteVersion || 'a',
    pageVariant: C.pageVariant || 'default',
    pageType: function () { return body().getAttribute('data-page-type') || 'page'; },
    attorney: function () { return body().getAttribute('data-attorney') || ''; },
    device: function () { var w = window.innerWidth; return w < 768 ? 'phone' : w < 1100 ? 'tablet' : 'desktop'; },   /* class only, no user-agent string */
    viewportW: function () { return window.innerWidth; },
    path: function () { return location.pathname; },
    pageUrl: function () { return location.origin + location.pathname; }  /* origin + path: never the query string or hash */
  };
})();
