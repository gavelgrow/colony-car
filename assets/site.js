/* Colony Law, Version A shared behavior. Mockup only: forms send nothing. */
(function(){
 var d=document;
 /* phone menu */
 var mb=d.querySelector('.menu-btn'),nav=d.getElementById('site-nav');
 function closeMenu(){if(!mb)return;mb.setAttribute('aria-expanded','false');nav.classList.remove('open');mb.querySelector('span').textContent='Menu'}
 if(mb&&nav){mb.addEventListener('click',function(){var on=mb.getAttribute('aria-expanded')!=='true';mb.setAttribute('aria-expanded',String(on));nav.classList.toggle('open',on);mb.querySelector('span').textContent=on?'Close':'Menu';if(on){var f=nav.querySelector('a');if(f)f.focus()}})}
 /* desktop dropdowns */
 var dds=[].slice.call(d.querySelectorAll('.dd-btn'));
 function closeDD(except){dds.forEach(function(b){if(b===except)return;b.setAttribute('aria-expanded','false');d.getElementById(b.getAttribute('aria-controls')).classList.remove('open')})}
 dds.forEach(function(b){var p=d.getElementById(b.getAttribute('aria-controls'));
  b.addEventListener('click',function(e){e.stopPropagation();var on=b.getAttribute('aria-expanded')!=='true';closeDD(b);b.setAttribute('aria-expanded',String(on));p.classList.toggle('open',on)});
  p.addEventListener('focusout',function(e){if(!p.contains(e.relatedTarget)&&e.relatedTarget!==b){b.setAttribute('aria-expanded','false');p.classList.remove('open')}});
 });
 d.addEventListener('click',function(e){if(!e.target.closest('.dd'))closeDD()});
 d.addEventListener('keydown',function(e){if(e.key==='Escape'){var open=dds.filter(function(b){return b.getAttribute('aria-expanded')==='true'})[0];closeDD();if(open)open.focus();if(mb&&mb.getAttribute('aria-expanded')==='true'){closeMenu();mb.focus()}}});
 addEventListener('resize',function(){if(innerWidth>=1100)closeMenu()});

 /* forms: format the phone as typed, validate, read the number back */
 function fmt(v){var x=v.replace(/\D/g,'');if(x.length&&x[0]==='1')x=x.slice(1);x=x.slice(0,10);if(x.length<4)return x;if(x.length<7)return '('+x.slice(0,3)+') '+x.slice(3);return '('+x.slice(0,3)+') '+x.slice(3,6)+'-'+x.slice(6)}
 [].slice.call(d.querySelectorAll('form[data-lead]')).forEach(function(f){
  var n=f.querySelector('[data-name]'),p=f.querySelector('[data-phone]'),done=d.getElementById(f.getAttribute('data-lead'));
  function okPhone(){return p.value.replace(/\D/g,'').replace(/^1/,'').length===10}
  function clear(el,ok){if(ok&&el.closest('.field').classList.contains('bad')){el.closest('.field').classList.remove('bad');el.setAttribute('aria-invalid','false')}}
  p.addEventListener('input',function(){var end=p.selectionStart>=p.value.length-1;p.value=fmt(p.value);if(end)p.setSelectionRange(p.value.length,p.value.length);clear(p,okPhone())});
  p.addEventListener('change',function(){p.value=fmt(p.value)});p.addEventListener('blur',function(){p.value=fmt(p.value)});
  n.addEventListener('input',function(){clear(n,!!n.value.trim())});
  f.addEventListener('submit',function(e){e.preventDefault();p.value=fmt(p.value);
   var okN=!!n.value.trim(),okP=okPhone();
   n.closest('.field').classList.toggle('bad',!okN);p.closest('.field').classList.toggle('bad',!okP);
   n.setAttribute('aria-invalid',String(!okN));p.setAttribute('aria-invalid',String(!okP));
   if(!okN){n.focus();return}if(!okP){p.focus();return}
   done.querySelector('[data-dn]').textContent=n.value.trim().split(' ')[0];done.querySelector('[data-dp]').textContent=p.value;
   f.style.display='none';done.classList.add('show');done.focus();
  });
  done.querySelector('button').addEventListener('click',function(){done.classList.remove('show');f.style.display='';p.focus();p.select()});
 });

 /* sticky call bar on phones, once the first ask has scrolled away */
 var bar=d.querySelector('.bar'),t=d.querySelector('[data-first-ask]');
 var c=d.getElementById('tell')||d.querySelector('.close'),past=false,inClose=false;
 function upd(){bar.classList.toggle('on',past&&!inClose)}
 if(bar&&t&&'IntersectionObserver' in window){new IntersectionObserver(function(e){past=!e[0].isIntersecting&&e[0].boundingClientRect.top<0;upd()},{threshold:0}).observe(t);if(c)new IntersectionObserver(function(e){inClose=e[0].isIntersecting;upd()},{threshold:0,rootMargin:'0px 0px -35% 0px'}).observe(c)}else if(bar)bar.classList.add('on');
})();
