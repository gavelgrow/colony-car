/* Colony Law forms. ONE place for everything a form does.
   Modes (assets/site-config.js -> form.mode):
     'mock'   preview build: every form works, nothing is sent
     'native' our own forms POST to the GavelGrow lead API (Turnstile token required)
     'embed'  the forms are replaced at runtime by the GavelGrow iframe embed
   To change where data goes, edit ONLY ColonyForms.submit / sendLead below. */
(function () {
  var C = window.COLONY_CONFIG || {}, F = C.form || {}, MODE = F.mode || 'mock';
  var TEL = (C.callNumbers && C.callNumbers.tel) || '+18662656699';
  var TELD = (C.callNumbers && C.callNumbers.display) || '(866) 265-6699';

  /* ---------- helpers ---------- */
  function fmt(v) { var d = v.replace(/\D/g, ''); if (d.length && d[0] === '1') d = d.slice(1); d = d.slice(0, 10); if (d.length < 4) return d; if (d.length < 7) return '(' + d.slice(0, 3) + ') ' + d.slice(3); return '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6); }
  function q(s, r) { return (r || document).querySelector(s); }
  function qa(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function pagePath() { return location.pathname; }
  function pageUrl() { return location.origin + location.pathname; }   // never the query string (click ids go in attribution, after consent only)

  /* ---------- Turnstile: script loads on the first interaction, never on page load ---------- */
  var ts = { state: 'idle', cbs: [], widgets: [] };
  function loadTurnstile(cb) {
    if (MODE !== 'native') return cb && cb();
    if (ts.state === 'ready') return cb && cb();
    if (cb) ts.cbs.push(cb);
    if (ts.state === 'loading') return;
    ts.state = 'loading';
    var s = document.createElement('script');
    s.src = (F.turnstileSrc || 'https://challenges.cloudflare.com/turnstile/v0/api.js') + '?render=explicit';
    s.async = true; s.defer = true;
    s.onload = function () { ts.state = 'ready'; var l = ts.cbs.splice(0); l.forEach(function (f) { f(); }); };
    s.onerror = function () { ts.state = 'failed'; var l = ts.cbs.splice(0); l.forEach(function (f) { f(); }); };
    document.head.appendChild(s);
  }
  function mountTurnstile(form) {
    if (MODE !== 'native' || form._tsId != null || !window.turnstile || !F.turnstileSiteKey) return;
    var box = q('[data-ts]', form); if (!box) return;
    form._tsToken = null;
    try {
      form._tsId = window.turnstile.render(box, { sitekey: F.turnstileSiteKey, appearance: 'interaction-only', size: 'flexible',
        callback: function (t) { form._tsToken = t; if (form._tsWait) { var w = form._tsWait; form._tsWait = null; w(t); } },
        'expired-callback': function () { form._tsToken = null; },
        'error-callback': function () { form._tsToken = null; if (form._tsWait) { var w = form._tsWait; form._tsWait = null; w(null); } } });
    } catch (e) { form._tsId = null; }
  }
  function getToken(form, cb) {
    if (form._tsToken) return cb(form._tsToken);
    if (!window.turnstile || form._tsId == null) return cb(null);
    var done = false; form._tsWait = function (t) { if (!done) { done = true; cb(t); } };
    try { window.turnstile.reset(form._tsId); } catch (e) {}
    setTimeout(function () { if (!done) { done = true; form._tsWait = null; cb(null); } }, 12000);
  }
  function firstTouch(form) {
    if (form._started) return;
    form._started = Date.now();
    loadTurnstile(function () { mountTurnstile(form); });
  }

  /* ---------- the one submit entry point ---------- */
  var ColonyForms = window.ColonyForms = {
    /* data: {form,name,phone,caseType,hurt,answers,started,hp,formEl}.  ok({leadId,deduplicated}) | fail({kind,message,fields}) */
    submit: function (data, ok, fail) {
      if (MODE === 'mock') { setTimeout(function () { ok({ mock: true }); }, 0); return; }
      if (MODE === 'native') { sendLead(data, ok, fail); return; }
      fail({ kind: 'server', message: callMsg('This form is not available.') });
    }
  };
  function callMsg(lead) { return lead + ' Please call ' + TELD + '.'; }

  function attributionFor() {
    var a = window.ColonyAttr && window.ColonyAttr.get(); return a || null;   // null until the visitor has accepted
  }
  function notesFor(d) {
    var lines = [];
    if (d.caseType) lines.push('What happened: ' + d.caseType);
    if (d.hurt) lines.push('Were you hurt: ' + d.hurt);
    if (F.noteIncludesPage !== false) lines.push('Page: ' + pagePath());
    return lines.join('\n');
  }
  function buildPayload(d, token) {
    var p = { orgSlug: F.slug, firstName: d.name, phone: d.phone, pageUrl: pageUrl(), formUrl: pageUrl(),
      turnstileToken: token || undefined, hp: d.hp || '', elapsedMs: Math.max(0, Date.now() - (d.started || Date.now())) };
    if (d.caseType) p.caseType = d.caseType;
    var n = notesFor(d); if (n) p.message = n;
    var a = attributionFor();
    if (a) {
      p.attribution = { first: a.first || {}, last: a.last || {} };
      var u = (a.last && a.last.utm_source) ? a.last : (a.first || {});
      ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { if (u[k]) p[k] = u[k]; });
    }
    return p;
  }
  function sendLead(d, ok, fail) {
    var form = d.formEl;
    getToken(form, function (token) {
      if (!token && ts.state !== 'failed') { /* no token: the server decides (403 turnstile_failed) */ }
      var ctl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
      fetch((F.apiBase || 'https://app.gavelgrow.com') + '/api/public/leads', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(buildPayload(d, token)), signal: ctl ? ctl.signal : undefined
      }).then(function (r) {
        clearTimeout(timer);
        return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) {} return { s: r.status, j: j || {} }; });
      }).then(function (r) {
        if (r.s >= 200 && r.s < 300 && r.j.success) return ok({ leadId: r.j.leadId, deduplicated: !!r.j.deduplicated });
        resetToken(form);
        if (r.s === 400) {
          var e = String(r.j.error || ''), fields = {};
          if (/firstName/i.test(e)) fields.name = 'Please enter your first name.';
          else if (/phone|email/i.test(e)) fields.phone = 'Please enter a 10-digit number we can reach you on.';
          return fail({ kind: 'field', fields: fields, message: Object.keys(fields).length ? '' : callMsg('Something in the form needs another look.') });
        }
        if (r.s === 403) return fail({ kind: 'turnstile', message: callMsg('We could not verify this request.') });
        if (r.s === 429) return fail({ kind: 'rate', message: 'There have been too many requests just now. Please wait a minute and try again, or call ' + TELD + '.' });
        return fail({ kind: 'server', message: callMsg('We could not send your request.') });
      }).catch(function () { clearTimeout(timer); resetToken(form); fail({ kind: 'network', message: callMsg('We could not send your request.') }); });
    });
  }
  function resetToken(form) { form._tsToken = null; try { if (window.turnstile && form._tsId != null) window.turnstile.reset(form._tsId); } catch (e) {} }

  /* ---------- wiring one lead form (cards, contact page, intake step 3) ---------- */
  function wireForm(f, opts) {
    opts = opts || {};
    var box = f.parentNode, done = q('.done', box), n = q('[data-name]', f), p = q('[data-phone]', f), btn = q('button[type=submit]', f), err = q('.form-err', f), hp = q('[name=hp]', f);
    var sel = q('select', f);
    if (p) p.addEventListener('input', function () { var e = p.selectionStart === p.value.length; p.value = fmt(p.value); if (e) p.setSelectionRange(p.value.length, p.value.length); });
    ['focusin', 'input', 'click'].forEach(function (ev) { f.addEventListener(ev, function () { firstTouch(f); if (window.ColonyTrack && ev === 'focusin') window.ColonyTrack.formStart(f.id || opts.name || 'lead_form'); }); });
    function setBad(el, on, msg) { var fld = el.closest('.field'); fld.classList.toggle('bad', on); el.setAttribute('aria-invalid', on ? 'true' : 'false'); var e = q('.err', fld); if (e && msg) e.textContent = msg; }
    function busy(on) { if (!btn) return; btn.disabled = on; btn.setAttribute('aria-busy', on ? 'true' : 'false'); if (on) { btn._t = btn.textContent; btn.textContent = 'Sending'; } else if (btn._t) btn.textContent = btn._t; }
    [n, p].forEach(function (el) { if (el) el.addEventListener('input', function () { if (el.closest('.field').classList.contains('bad')) { el.closest('.field').classList.remove('bad'); el.setAttribute('aria-invalid', 'false'); } showErr(''); }); });
    function showErr(m) { if (!err) return; err.textContent = m; err.hidden = !m; }
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (btn && btn.disabled) return; showErr('');
      var okN = !!n.value.trim(), okP = p.value.replace(/\D/g, '').length === 10;
      setBad(n, !okN); setBad(p, !okP);
      if (!okN) { n.focus(); return; } if (!okP) { p.focus(); return; }
      var data = { form: opts.name || f.id || 'lead_form', name: n.value.trim(), phone: p.value, caseType: sel ? sel.value : (opts.caseType ? opts.caseType() : ''), hurt: opts.hurt ? opts.hurt() : '',
        started: f._started, hp: hp ? hp.value : '', formEl: f, source: pagePath() };
      busy(true);
      ColonyForms.submit(data, function (res) {
        busy(false);
        q('.dn', done).textContent = data.name;
        f.hidden = true; if (opts.onDone) opts.onDone();
        done.classList.add('show'); done.focus();
        if (MODE === 'mock') { if (window.ColonyTrack) window.ColonyTrack.leadSuccess(data); }
        else if (!res.deduplicated && window.ColonyTrack) window.ColonyTrack.leadSuccess({ form: data.form, leadId: res.leadId });
      }, function (info) {
        busy(false);
        if (info.kind === 'field' && info.fields) {
          if (info.fields.name) { setBad(n, true, info.fields.name); n.focus(); }
          else if (info.fields.phone) { setBad(p, true, info.fields.phone); p.focus(); }
        }
        if (info.message) { showErr(info.message); if (!(info.fields && (info.fields.name || info.fields.phone))) err.focus(); }
      });
    });
    var again = q('button', done);
    if (again) again.addEventListener('click', function () { done.classList.remove('show'); f.hidden = false; if (opts.reset) opts.reset(); else { p.focus(); p.select(); } });
  }

  /* ---------- the two-question intake stepper (landing page) ---------- */
  function initStepper() {
    var A = document.getElementById('stepA'); if (!A) return;
    var STEPS = [
      { q: 'What happened?', opts: ['Car accident', 'Uber or Lyft crash', 'Truck accident', 'Motorcycle accident', 'Pedestrian or bicycle accident'] },
      { q: 'Were you hurt?', opts: ['Yes', 'Not sure yet'] }
    ];
    var step = 0, ans = [];
    var opts = q('#opts'), qEl = q('#cs-q'), form = q('#lead'), back = q('#back'), lab = q('#cs-step'), trk = q('.trk i'), live = q('#cs-live'), done = q('#done');
    function pulse(el) { el.classList.remove('slide'); void el.offsetWidth; el.classList.add('slide'); }
    function render() {
      trk.style.width = ((step + 1) / 3 * 100) + '%'; lab.textContent = 'Step ' + (step + 1) + ' of 3'; back.hidden = step === 0; done.classList.remove('show');
      if (step < 2) {
        A.hidden = false; form.hidden = true; pulse(A); qEl.textContent = STEPS[step].q; opts.innerHTML = '';
        STEPS[step].opts.forEach(function (t) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = t; b.setAttribute('aria-pressed', ans[step] === t ? 'true' : 'false');
          b.addEventListener('click', function () {
            firstTouch(form); if (window.ColonyTrack) window.ColonyTrack.formStart('intake_stepper');
            ans[step] = t; b.setAttribute('aria-pressed', 'true');
            setTimeout(function () { step++; render(); var f = step < 2 ? q('.chip', opts) : q('#name'); if (f) f.focus({ preventScroll: true }); }, 170);
          });
          opts.appendChild(b);
        });
        live.textContent = 'Step ' + (step + 1) + ' of 3. ' + STEPS[step].q;
      } else { A.hidden = true; form.hidden = false; pulse(form); live.textContent = 'Step 3 of 3. Where can we reach you?'; }
    }
    back.addEventListener('click', function () { if (step > 0) { step--; render(); var c = q('.chip', opts); if (c) c.focus({ preventScroll: true }); } });
    render();
    wireForm(form, { name: 'intake_stepper', caseType: function () { return ans[0] || ''; }, hurt: function () { return ans[1] || ''; },
      onDone: function () { back.hidden = true; lab.textContent = 'Done'; },
      reset: function () { step = 0; ans = []; form.hidden = true; q('#name').value = ''; q('#phone').value = ''; render(); } });
  }

  /* ---------- embed mode: replace every form slot with the GavelGrow iframe ---------- */
  function useEmbed() {
    var E = C.embed || {}, first = true;
    qa('[data-form-slot]').forEach(function (slot) {
      if (!first) { slot.parentNode.removeChild(slot); return; }
      first = false;
      slot.innerHTML = '<div class="gg-embed"><div id="gavelgrow-intake" data-slug="' + E.slug + '"><div class="gg-ph"><p>Loading the request form.</p><p>If it does not appear, call <a href="tel:' + TEL + '">' + TELD + '</a>.</p></div></div></div>';
      var pre = document.createElement('link'); pre.rel = 'preconnect'; pre.href = E.origin; document.head.appendChild(pre);
      var s = document.createElement('script'); s.src = E.src; s.async = true; document.body.appendChild(s);
    });
  }

  function init() {
    if (MODE === 'embed') { useEmbed(); return; }
    qa('form[data-lead-form]').forEach(function (f) { if (f.id === 'lead') return; wireForm(f, { name: f.getAttribute('data-form-name') || 'lead_form' }); });
    initStepper();
  }
  if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})();
