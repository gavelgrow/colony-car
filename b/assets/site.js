/* Colony Law site B: shared behaviour. Form submission itself lives in forms.js (ColonyForms.submit). */
(function(){
 // mobile menu
 var mb=document.getElementById('menubtn'),mn=document.getElementById('mnav');
 if(mb&&mn){
  mb.addEventListener('click',function(){var o=mb.getAttribute('aria-expanded')==='true';mb.setAttribute('aria-expanded',o?'false':'true');mn.hidden=o;mb.querySelector('.ml').textContent=o?'Menu':'Close'});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!mn.hidden){mn.hidden=true;mb.setAttribute('aria-expanded','false');mb.querySelector('.ml').textContent='Menu';mb.focus()}});
 }
 // desktop dropdown: close on outside click and Escape
 var dds=document.querySelectorAll('.nav details');
 function shut(e){dds.forEach(function(d){if(d.open&&!d.contains(e.target))d.open=false})}
 document.addEventListener('pointerdown',shut);document.addEventListener('click',shut); // iOS sends no click from plain page areas
 document.addEventListener('keydown',function(e){if(e.key==='Escape')dds.forEach(function(d){if(d.open){d.open=false;d.querySelector('summary').focus()}})});
 // mock forms
 function fmt(v){var d=v.replace(/\D/g,'');if(d.length&&d[0]==='1')d=d.slice(1);d=d.slice(0,10);if(d.length<4)return d;if(d.length<7)return '('+d.slice(0,3)+') '+d.slice(3);return '('+d.slice(0,3)+') '+d.slice(3,6)+'-'+d.slice(6)}
 document.querySelectorAll('form[data-lead-form]').forEach(function(f){
  var box=f.parentNode,done=box.querySelector('.done'),n=f.querySelector('[data-name]'),p=f.querySelector('[data-phone]');
  if(p)p.addEventListener('input',function(){var e=p.selectionStart===p.value.length;p.value=fmt(p.value);if(e)p.setSelectionRange(p.value.length,p.value.length)});
  f.addEventListener('submit',function(e){e.preventDefault();
   var okN=!!n.value.trim(),okP=p.value.replace(/\D/g,'').length===10;
   n.closest('.field').classList.toggle('bad',!okN);p.closest('.field').classList.toggle('bad',!okP);
   n.setAttribute('aria-invalid',okN?'false':'true');p.setAttribute('aria-invalid',okP?'false':'true');
   if(!okN){n.focus();return}if(!okP){p.focus();return}
   var data={form:f.id||'lead_form',name:n.value.trim(),phone:p.value,source:location.pathname};
   window.ColonyForms.submit(data,function(){
    done.querySelector('.dn').textContent=data.name;done.querySelector('.dp').textContent=data.phone;
    f.hidden=true;done.classList.add('show');done.focus();
   },function(){f.hidden=true;window.ColonyForms.pendingMessage(done)});
  });
  done.querySelector('button').addEventListener('click',function(){done.classList.remove('show');f.hidden=false;p.focus();p.select()});
 });
 // sticky call bar on phones: show once the page hero is out of view
 var bar=document.querySelector('.bar[data-site]'),h=document.querySelector('.phero,.hero,.splithero,.biohero,.lighthero');
 if(bar&&h&&'IntersectionObserver' in window){new IntersectionObserver(function(e){bar.classList.toggle('on',!e[0].isIntersecting)},{threshold:.01}).observe(h)}else if(bar)bar.classList.add('on');
})();
