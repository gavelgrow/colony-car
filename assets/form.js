/* Colony Law PC landing site: lead forms.
   Mode comes from COLONY_CONFIG.form.mode.
   - 'embed'  : injects the GavelGrow intake iframe script into the page.
   - 'native' : the on-page 2-field forms. Submits JSON to apiBase + /api/public/leads with a Cloudflare Turnstile token.
                Turnstile loads on the FIRST interaction with a form, never on page load.
   Consent: before Accept only the plain fields are sent. After Accept the page URL and first/last touch attribution are added. */
(function () {
  var C = window.COLONY_CONFIG || {}, F = C.form || {}, d = document, TELD = (C.callNumbers || {}).display || '(866) 265-6699', TELH = (C.callNumbers || {}).tel || '+18662656699';
  var KF = 'colony_ft', KL = 'colony_lt';
  function granted() { return !!(window.ColonyConsent && window.ColonyConsent.state() === 'granted'); }

  /* ---------------- embed mode ---------------- */
  if (F.mode !== 'native') {
    if (d.getElementById('gavelgrow-intake') && !d.querySelector('script[data-gg-embed]')) {
      var es = d.createElement('script'); es.src = F.embedSrc; es.async = true; es.setAttribute('data-gg-embed', ''); d.body.appendChild(es);
    }
    return;
  }

  /* ---------------- TIER 2: attribution, stored and sent only after Accept ---------------- */
  var SIG = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  function put(k, v, days) { try { localStorage.setItem(k, JSON.stringify({ v: v, exp: Date.now() + days * 864e5 })); } catch (e) {} }
  function get(k) { try { var o = JSON.parse(localStorage.getItem(k) || 'null'); if (!o || !o.exp || o.exp < Date.now()) { localStorage.removeItem(k); return null; } return o.v; } catch (e) { return null; } }
  function purge() { try { localStorage.removeItem(KF); localStorage.removeItem(KL); sessionStorage.removeItem('colony_sid'); } catch (e) {} }
  function hostPath(u) { try { var x = new URL(u); return (x.origin + x.pathname).slice(0, 512); } catch (e) { return ''; } }
  /* In-memory only: what this page view arrived with. Nothing is written until Accept, and nothing survives a page change. */
  var landing = (function () {
    var q = new URLSearchParams(location.search), t = {}, sig = false;
    SIG.forEach(function (k) { var v = q.get(k); if (v) { t[k] = v.slice(0, 512); sig = true; } });
    t.landing_page = (location.origin + location.pathname).slice(0, 512);
    try { if (document.referrer && new URL(document.referrer).hostname !== location.hostname) t.referrer = hostPath(document.referrer); } catch (e) {}
    return { t: t, sig: sig };
  })();
  function sid() {
    try { var v = sessionStorage.getItem('colony_sid'); if (!v) { v = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now().toString(36); sessionStorage.setItem('colony_sid', v); } return v; } catch (e) { return ''; }
  }
  function record() {
    if (!granted()) { purge(); return; }
    var t = {}, k; for (k in landing.t) t[k] = landing.t[k];
    if (!get(KF)) { t.ts = new Date().toISOString(); put(KF, t, 90); }
    if (landing.sig) put(KL, t, 30);
    sid();
  }
  if (!granted()) purge();
  if (window.ColonyConsent) window.ColonyConsent.onGrant(record);
  function cookie(n) { var m = d.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; }

  /* ---------------- Turnstile (lazy, shared script) ---------------- */
  var tsLoad = null;
  function loadTS() {
    if (window.turnstile) return Promise.resolve();
    if (tsLoad) return tsLoad;
    tsLoad = new Promise(function (res, rej) {
      var s = d.createElement('script'); s.src = F.turnstileSrc; s.async = true;
      s.onload = function () { var n = 0; (function w() { if (window.turnstile) res(); else if (n++ > 40) { tsLoad = null; rej(new Error('ts-missing')); } else setTimeout(w, 50); })(); };
      s.onerror = function () { tsLoad = null; rej(new Error('ts-load')); };
      d.head.appendChild(s);
    });
    return tsLoad;
  }

  var simulate = C.build === 'preview' && !F.live;      /* preview with no mock endpoint: nothing is sent anywhere */

  function init(form) {
    var nm = form.querySelector('[data-name]'), ph = form.querySelector('[data-phone]'), msg = form.querySelector('[data-msg]'), hp = form.querySelector('[data-hp]'),
        btn = form.querySelector('button[type=submit]'), ferr = form.querySelector('[data-ferr]'), box = form.querySelector('[data-ts]'), stat = form.querySelector('[data-status]'),
        done = d.getElementById(form.getAttribute('data-lead')), label = btn.textContent;
    var started = 0, busy = false, wid = null, pending = null, warm = null, lastStatus = 0;
    function fire(name, extra) { var dt = { formId: form.getAttribute('data-lead'), formName: form.getAttribute('data-form-name') || 'form' }, k; for (k in (extra || {})) dt[k] = extra[k]; d.dispatchEvent(new CustomEvent('colony:' + name, { detail: dt })); }

    function fld(el) { return el.closest('.field'); }
    function mark(el, bad, text) {
      var f = fld(el); f.classList.toggle('bad', bad); el.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad && text) { var e = f.querySelector('.err'); if (e) e.textContent = text; }
    }
    function digits() { var v = ph.value.replace(/\D/g, ''); return v.length === 11 && v[0] === '1' ? v.slice(1) : v; }
    function fmt(v) { v = v.replace(/\D/g, ''); if (v.length === 11 && v[0] === '1') v = v.slice(1); v = v.slice(0, 10); return v.length > 6 ? v.slice(0, 3) + '-' + v.slice(3, 6) + '-' + v.slice(6) : v.length > 3 ? v.slice(0, 3) + '-' + v.slice(3) : v; }
    ph.addEventListener('blur', function () { ph.value = fmt(ph.value); });
    ph.addEventListener('input', function () { if (digits().length === 10) mark(ph, false); });
    nm.addEventListener('input', function () { if (nm.value.trim()) mark(nm, false); });

    function say(node, text, tel) {
      node.textContent = text + ' ';
      if (tel) { var a = d.createElement('a'); a.href = 'tel:' + TELH; a.textContent = TELD; node.appendChild(a); node.appendChild(d.createTextNode('.')); }
    }
    function fail(text) { say(ferr, text, true); ferr.hidden = false; ferr.focus(); }
    function clearFail() { ferr.hidden = true; ferr.textContent = ''; }
    function busyOn(on) { busy = on; btn.setAttribute('aria-busy', on ? 'true' : 'false'); btn.textContent = on ? 'Sending' : label; if (stat) stat.textContent = on ? 'Sending your request.' : ''; }

    function render() {
      if (wid !== null || !window.turnstile) return;
      wid = window.turnstile.render(box, {
        sitekey: F.turnstileSiteKey, execution: 'execute', appearance: 'interaction-only', theme: 'auto',
        callback: function (t) { if (pending) { pending.res(t); } },
        'error-callback': function () { if (pending) pending.rej(new Error('ts-error')); return true; },
        'timeout-callback': function () { if (pending) pending.rej(new Error('ts-timeout')); },
        'expired-callback': function () {}
      });
    }
    function warmUp() { if (simulate) return Promise.resolve(); if (!warm) warm = loadTS().then(render); return warm; }
    function token() {
      if (simulate) return Promise.resolve('');
      return warmUp().then(function () {
        return new Promise(function (res, rej) {
          var to = setTimeout(function () { rej(new Error('ts-timeout')); }, 25000);
          pending = { res: function (t) { clearTimeout(to); pending = null; res(t); }, rej: function (e) { clearTimeout(to); pending = null; rej(e); } };
          try { window.turnstile.reset(wid); window.turnstile.execute(wid); } catch (e) { pending.rej(e); }
        });
      });
    }
    function resetTS() { try { if (wid !== null && window.turnstile) window.turnstile.reset(wid); } catch (e) {} }

    /* first interaction: record the start time, announce form_start, and fetch Turnstile */
    form.addEventListener('focusin', function once() {
      form.removeEventListener('focusin', once);
      started = Date.now();
      fire('form-start');
      warmUp().catch(function () { warm = null; });
    });

    var redo = done.querySelector('[data-redo]');
    if (redo) redo.addEventListener('click', function () { done.classList.remove('show'); form.hidden = false; ph.focus(); });

    function validate() {
      var bad = null;
      if (!nm.value.trim()) { mark(nm, true); bad = bad || nm; fire('form-error', { field: 'first_name', code: 'required' }); } else mark(nm, false);
      if (digits().length !== 10) { mark(ph, true); bad = bad || ph; fire('form-error', { field: 'phone', code: ph.value.trim() ? 'invalid' : 'required' }); } else mark(ph, false);
      if (bad) bad.focus();
      return !bad;
    }

    function trackIds() { return (window.ColonyTrack && window.ColonyTrack.ids && window.ColonyTrack.ids()) || {}; }
    function body(tok) {
      var X = window.ColonyCtx, parts = nm.value.trim().split(/\s+/), user = msg && msg.value.trim() ? msg.value.trim() : '';
      var secs = started ? Math.max(0, Math.round((Date.now() - started) / 1000)) : 0, fname = form.getAttribute('data-form-name') || 'form', fpos = form.getAttribute('data-form-position') || '';
      var b = { orgSlug: F.slug, firstName: parts[0], phone: ph.value.trim(), hp: hp ? hp.value : '', elapsedMs: started ? Date.now() - started : 0 };
      if (parts.length > 1) b.lastName = parts.slice(1).join(' ');
      if (tok) b.turnstileToken = tok;
      /* TIER 1: always sent (decliners included). Page and form context only: no IDs, no cookies, no storage. */
      var u = X.pageUrl(); b.pageUrl = u; b.formUrl = u;
      b.attribution = { first: { landing_page: u } };          /* the platform fills leads.landing_page only from attribution.first.landing_page */
      var L = ['Page: ' + X.path(), 'Site version: ' + X.siteVersion, 'Page type: ' + X.pageType(), 'Form: ' + fname + (fpos ? ' (' + fpos + ')' : ''), 'Device: ' + X.device() + ' (viewport ' + X.viewportW() + 'px)', 'Time to submit: ' + secs + 's', 'Steps completed: 1 of 1', 'Message provided: ' + (user ? 'yes' : 'no')];
      if (granted()) {                                         /* TIER 2: only after Accept */
        var f = get(KF), l = get(KL) || f, ids = trackIds(), ci = window.ColonyConsent.info();
        if (f) {
          b.attribution = { first: f, last: l };
          ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { if (f[k]) b[k] = f[k]; });
        }
        L.push('--- tracking (visitor accepted) ---', 'Session: ' + sid(), 'GA client id: ' + (ids.ga_client_id || ''), 'GA session id: ' + (ids.ga_session_id || ''),
               'Clarity: ' + (ids.clarity || cookie('_clck').split('|')[0] || ''), 'CallRail session: ' + (ids.callrail || cookie('calltrk_session_id') || ''),
               'Language: ' + (navigator.language || ''), 'Timezone: ' + ((window.Intl && Intl.DateTimeFormat().resolvedOptions().timeZone) || ''),
               'Consent: accepted ' + (ci.ts || '') + ' (' + ci.version + ')');
        if (f) L.push('First touch: ' + (f.ts || '') + ' ' + (f.landing_page || '') + (f.gclid ? ' gclid' : '') , 'Referrer: ' + ((f.referrer) || ''));
      }
      b.message = (X.test ? 'TEST LEAD (do not call)\n' : '') + (user ? user + '\n\n' : '') + L.join('\n');
      return b;
    }

    function success(dup) {
      busyOn(false); var dg = digits();
      done.querySelector('[data-dn]').textContent = nm.value.trim().split(/\s+/)[0];
      done.querySelector('[data-dp]').textContent = '(' + dg.slice(0, 3) + ') ' + dg.slice(3, 6) + '-' + dg.slice(6);
      form.hidden = true; done.classList.add('show'); done.focus();
      if (!dup && !simulate) fire('lead', { phone: dg });
    }
    function problem(kind, json) {
      busyOn(false); resetTS(); fire('form-api-error', { status: kind === 'verify' && !lastStatus ? 'turnstile' : lastStatus });
      if (kind === 'field') {
        var m = (json && json.error) || '', hit = null;
        if (/firstName/i.test(m)) { mark(nm, true, 'Please enter your first name.'); hit = nm; }
        else if (/phone/i.test(m)) { mark(ph, true, /required/i.test(m) ? 'Please enter a 10-digit number we can reach you on.' : 'That phone number does not look right. Please check it.'); hit = ph; }
        if (hit) { hit.focus(); return; }
        fail('We could not send this. Please check what you entered, or call');
      } else if (kind === 'verify') fail('We could not confirm this request came from a person. Please try again, or call');
      else if (kind === 'rate') fail('Too many requests right now. Please wait a minute and try again, or call');
      else fail('We could not send this. Please try again, or call');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      clearFail();
      if (!validate()) return;
      if (!started) started = Date.now() - 2000;
      lastStatus = 0; fire('form-attempt');
      busyOn(true);
      if (simulate) { setTimeout(function () { success(false); }, 500); return; }
      token().then(function (tok) {
        var ctl = typeof AbortController === 'function' ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
        return fetch(F.apiBase + '/api/public/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body(tok)), credentials: 'omit', signal: ctl ? ctl.signal : undefined })
          .then(function (r) { clearTimeout(to); return r.json().catch(function () { return null; }).then(function (j) { return { s: r.status, j: j }; }); },
                function (err) { clearTimeout(to); throw err; });
      }).then(function (r) {
        lastStatus = r.s;
        if (r.s >= 200 && r.s < 300 && r.j && r.j.success !== false) return success(!!r.j.deduplicated);
        if (r.s === 400) return problem('field', r.j);
        if (r.s === 403 && r.j && r.j.code === 'turnstile_failed') return problem('verify');
        if (r.s === 429) return problem('rate');
        return problem('other');
      }).catch(function (err) { lastStatus = 0; problem(err && /^ts-/.test(err.message) ? 'verify' : 'other'); });
    });
  }

  [].slice.call(d.querySelectorAll('form[data-lead]')).forEach(init);
})();
