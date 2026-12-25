(function(){function run(){
var style=document.body.getAttribute('data-nav')||'floating';
var h=document.querySelector('header');if(!h||h.querySelector('.n15-links'))return;
var seen={},links=[];
function add(a){var href=a.getAttribute('href');var t=(a.textContent||'').trim().replace(/\s+/g,' ');
 if(!href||href==='#'||href==='#top'||!t||t.length>24||seen[href+t]||!document.getElementById(href.slice(1)))return;
 if(a.classList.contains('brand')||a.classList.contains('logo'))return;
 if(links.some(function(x){return x.t.toLowerCase()===t.toLowerCase()}))return;
 seen[href+t]=1;links.push({href:href,t:t});}
h.querySelectorAll('a[href^="#"]').forEach(add);
if(links.length<3)document.querySelectorAll('a[href^="#"]').forEach(function(a){if(document.querySelector(a.getAttribute('href')))add(a);});
links=links.slice(0,6);if(!links.length)return;
var icons=['M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z','M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z','M4 20V10M10 20V4M16 20v-8M22 20H2','M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z','M6 3h9l5 5v13H6zM14 3v6h6','M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z'];
var nav=document.createElement('nav');nav.className='n15-links';nav.setAttribute('aria-label','Site');
links.forEach(function(l,i){var a=document.createElement('a');a.href=l.href;
 a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[i%icons.length]+'"/></svg><span></span><em>0'+(i+1)+'</em>';
 a.querySelector('span').textContent=l.t;a.setAttribute('aria-label',l.t);
 a.addEventListener('click',function(e){e.preventDefault();close();
  nav.querySelectorAll('a').forEach(function(x){x.classList.remove('active')});a.classList.add('active');
  var el=document.getElementById(l.href.slice(1));if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
  history.replaceState(null,'',l.href);});
 nav.appendChild(a);});
var brand=h.querySelector('.brand,.logo');
var host=(brand&&brand.parentElement!==h)?brand.parentElement:h;
var panelStyles={fullscreen:1,mega:1,vmega:1,command:1};
var toggle=null,panel=null;
function close(){if(panel){panel.classList.remove('open');document.body.classList.remove('n15-open');
 if(toggle)toggle.setAttribute('aria-expanded','false');}}
if(panelStyles[style]){
 toggle=document.createElement('button');toggle.className='n15-toggle';toggle.type='button';
 toggle.setAttribute('aria-expanded','false');
 toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(style==='command'?'M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm5 11l5 5':'M4 7h16M4 12h16M4 17h10')+'"/></svg><span>'+(style==='command'?'Search':'Menu')+'</span>'+(style==='command'?'<kbd>Ctrl K</kbd>':'');
 panel=document.createElement('div');panel.className='n15-panel';
 if(style==='command'){var inp=document.createElement('input');inp.className='n15-search';
  inp.placeholder='Type to jump to a section';inp.setAttribute('aria-label','Search sections');
  inp.addEventListener('input',function(){var q=inp.value.toLowerCase();
   nav.querySelectorAll('a').forEach(function(a){a.style.display=a.textContent.toLowerCase().indexOf(q)>-1?'':'none';});});
  panel.appendChild(inp);}
 if(style==='vmega'){var side=document.createElement('div');side.className='n15-side';
  side.innerHTML='<strong>Explore</strong><small>Pick a section</small>';panel.appendChild(side);}
 panel.appendChild(nav);document.body.appendChild(panel);
 toggle.addEventListener('click',function(){var open=panel.classList.toggle('open');
  document.body.classList.toggle('n15-open',open);toggle.setAttribute('aria-expanded',open?'true':'false');
  if(open){var i=panel.querySelector('input');if(i)setTimeout(function(){i.focus();},60);}});
 document.addEventListener('keydown',function(e){if(e.key==='Escape')close();
  if(style==='command'&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();toggle.click();}});
 panel.addEventListener('click',function(e){if(e.target===panel)close();});
 if(brand&&brand.nextSibling)host.insertBefore(toggle,brand.nextSibling);else host.appendChild(toggle);
}else{
 if(brand&&brand.nextSibling)host.insertBefore(nav,brand.nextSibling);else host.appendChild(nav);
}
if(style==='dual'){var u=document.createElement('div');u.className='n15-util';
 u.innerHTML='<span>Product</span><span>Proof</span><span>Pricing</span>';h.insertBefore(u,h.firstChild);}
h.querySelectorAll('.menu-btn,.burger,.hamburger,#menuBtn,button[id*="menu" i],button[aria-controls*="menu" i]').forEach(function(b){
 if(b!==toggle){b.style.display='none';b.setAttribute('aria-hidden','true');}});
if('IntersectionObserver' in window){var map={};links.forEach(function(l){map[l.href.slice(1)]=l.href;});
 var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){
  nav.querySelectorAll('a').forEach(function(a){a.classList.toggle('active',a.getAttribute('href')==='#'+en.target.id);});}});},
  {rootMargin:'-30% 0px -60% 0px'});
 links.forEach(function(l){var el=document.getElementById(l.href.slice(1));if(el)io.observe(el);});}
if(style==='sticky'){var on=function(){h.classList.toggle('n15-shrunk',window.scrollY>40);};
 window.addEventListener('scroll',on,{passive:true});on();}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();})();
