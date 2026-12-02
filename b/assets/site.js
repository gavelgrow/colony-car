/* Colony Law site B: shared behaviour. All form behaviour lives in forms.js. */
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
 // sticky call bar on phones: show once the page hero is out of view
 var bar=document.querySelector('.bar[data-site]'),h=document.querySelector('.phero,.hero,.splithero,.biohero,.lighthero');
 if(bar&&h&&'IntersectionObserver' in window){new IntersectionObserver(function(e){bar.classList.toggle('on',!e[0].isIntersecting)},{threshold:.01}).observe(h)}else if(bar)bar.classList.add('on');
})();
