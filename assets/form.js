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

  /* ---------------- attribution: stored and sent only after Accept ---------------- */
  var SIG = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  function put(k, v, days) { try { localStorage.setItem(k, JSON.stringify({ v: v, exp: Date.now() + days * 864e5 })); } catch (e) {} }
  function get(k) { try { var o = JSON.parse(localStorage.getItem(k) || 'null'); if (!o || !o.exp || o.exp < Date.now()) { localStorage.removeItem(k); return null; } return o.v; } catch (e) { return null; } }
  function purge() { try { localStorage.removeItem(KF); localStorage.removeItem(KL); } catch (e) {} }
  function touch() {
    var q = new URLSearchParams(location.search), t = {}, sig = false;
    SIG.forEach(function (k) { var v = q.get(k); if (v) { t[k] = v.slice(0, 512); sig = true; } });
    t.landing_page = (location.origin + location.pathname).slice(0, 512);
    try { if (document.referrer && new URL(document.referrer).hostname !== location.hostname) { t.referrer = document.referrer.slice(0, 512); } } catch (e) {}
    return { t: t, sig: sig };
  }
  function record() {
    if (!granted()) { purge(); return; }
    var x = touch();
    if (!get(KF)) { x.t.first_touch_at = new Date().toISOString(); put(KF, x.t, 90); }
    if (x.sig) put(KL, x.t, 30);
  }
  if (!granted()) purge();
  if (window.ColonyConsent) window.ColonyConsent.onGrant(record);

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
    var started = 0, busy = false, wid = null, pending = null, warm = null;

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
      d.dispatchEvent(new CustomEvent('colony:form-start', { detail: { formId: form.getAttribute('data-lead') } }));
      warmUp().catch(function () { warm = null; });
    });

    var redo = done.querySelector('[data-redo]');
    if (redo) redo.addEventListener('click', function () { done.classList.remove('show'); form.hidden = false; ph.focus(); });

    function validate() {
      var bad = null;
      if (!nm.value.trim()) { mark(nm, true); bad = bad || nm; } else mark(nm, false);
      if (digits().length !== 10) { mark(ph, true); bad = bad || ph; } else mark(ph, false);
      if (bad) bad.focus();
      return !bad;
    }

    function body(tok) {
      var parts = nm.value.trim().split(/\s+/), b = { orgSlug: F.slug, firstName: parts[0], phone: ph.value.trim(), hp: hp ? hp.value : '', elapsedMs: started ? Date.now() - started : 0 };
      if (parts.length > 1) b.lastName = parts.slice(1).join(' ');
      if (msg && msg.value.trim()) b.message = msg.value.trim();
      if (tok) b.turnstileToken = tok;
      if (granted()) {                                         /* only after Accept */
        var u = location.origin + location.pathname, f = get(KF), l = get(KL) || f;
        b.pageUrl = u; b.formUrl = u;
        if (f) {
          b.attribution = { first: f, last: l };
          ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { if (f[k]) b[k] = f[k]; });
        }
      }
      return b;
    }

    function success(dup) {
      busyOn(false);
      done.querySelector('[data-dn]').textContent = nm.value.trim().split(/\s+/)[0];
      var dg = digits(); done.querySelector('[data-dp]').textContent = '(' + dg.slice(0, 3) + ') ' + dg.slice(3, 6) + '-' + dg.slice(6);
      form.hidden = true; done.classList.add('show'); done.focus();
      if (!dup && !simulate) d.dispatchEvent(new CustomEvent('colony:lead', { detail: { formId: form.getAttribute('data-lead') } }));
    }
    function problem(kind, json) {
      busyOn(false); resetTS();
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
      busyOn(true);
      if (simulate) { setTimeout(function () { success(false); }, 500); return; }
      token().then(function (tok) {
        var ctl = typeof AbortController === 'function' ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
        return fetch(F.apiBase + '/api/public/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body(tok)), credentials: 'omit', signal: ctl ? ctl.signal : undefined })
          .then(function (r) { clearTimeout(to); return r.json().catch(function () { return null; }).then(function (j) { return { s: r.status, j: j }; }); },
                function (err) { clearTimeout(to); throw err; });
      }).then(function (r) {
        if (r.s >= 200 && r.s < 300 && r.j && r.j.success !== false) return success(!!r.j.deduplicated);
        if (r.s === 400) return problem('field', r.j);
        if (r.s === 403 && r.j && r.j.code === 'turnstile_failed') return problem('verify');
        if (r.s === 429) return problem('rate');
        return problem('other');
      }).catch(function (err) { problem(err && /^ts-/.test(err.message) ? 'verify' : 'other'); });
    });
  }

  [].slice.call(d.querySelectorAll('form[data-lead]')).forEach(init);
})();
