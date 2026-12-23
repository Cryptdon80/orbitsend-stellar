
(function(){var C={"tabs": [["Create", "Seal the amount, opening and expiry in one claimable balance.", ["Amount and dates locked", "PIN protected claim link", "Receiver needs no wallet first"]], ["Claim", "The link opens only inside its window. Wrong PIN claims nothing.", ["Opening enforced on chain", "Key rotates at claim", "Sealed note rides along"]], ["Proof", "Judge mode runs the full lifecycle on testnet with public receipts.", ["Early claim rejected", "Early reclaim rejected", "Claim and reclaim receipts"]]]};/* SEAL word stack strip removed. Bold white menu only. */
var main=document.querySelector('main')||document.body;
var LINKS=[["Send","#send"],["My Orbits","#orbits"],["Claim","#claim"],["Proof","#proof"],["Refund proof","#refund-proof"],["How it works","#how"],["Security","#security"],["Threat model","#threat-model"],["Fees and safeguards","#fees"],["Audit readiness","#audit"],["Reclaim radar","#cycle-tools"],["Planner tools","#super-tools"],["Docs","#docs"]];
var panel=document.createElement('nav');panel.className='cl-panel bold-white';panel.id='cl-panel';panel.setAttribute('aria-label','Menu');panel.setAttribute('aria-hidden','true');
panel.innerHTML='<div class="bw-top"><a class="bw-logo" href="#top" aria-label="OrbitSend home"><img src="logo.svg" alt="" width="30" height="30"><span>Orbit<em>Send</em></span></a><span class="bw-spacer"></span><button class="bw-close" aria-label="Close menu"><span aria-hidden="true">&times;</span> Close</button><span class="bw-net" title="Stellar testnet"><i></i></span><a class="bw-cta" href="#send">CREATE AN ORBIT <span aria-hidden="true">&rarr;</span></a></div>'
+'<div class="bw-scroll"><p class="bw-label">Navigation</p><div class="bw-list">'+LINKS.map(function(l){return '<a href="'+l[1]+'">'+l[0]+'</a>'}).join('')+'</div>'
+'<div class="bw-foot"><div><p>Network</p><span>Stellar testnet</span><span>Claimable balances</span><span>Testnet demo, play money</span></div>'
+'<div><p>Contacts</p><a href="https://t.me/Cryptdon80" target="_blank" rel="noopener">&#8599; Telegram Cryptdon80</a><span>Discord Crypt_don</span></div>'
+'<div><p>Socials</p><a href="https://github.com/Cryptdon80" target="_blank" rel="noopener">&#8599; GitHub Cryptdon80</a><a href="https://x.com/ArchonDigital2" target="_blank" rel="noopener">&#8599; X ArchonDigital2</a></div></div></div>';
document.body.appendChild(panel);
var burger=document.createElement('button');burger.className='cl-burger';burger.setAttribute('aria-label','Open menu');burger.setAttribute('aria-expanded','false');burger.setAttribute('aria-controls','cl-panel');burger.innerHTML='<span></span><span></span><span></span>';
var header=document.querySelector('header');if(header)header.appendChild(burger);else{document.body.appendChild(burger);burger.style.cssText='position:fixed;top:14px;right:14px;z-index:1000;color:#fff'}
function setOpen(o){panel.classList.toggle('open',o);panel.setAttribute('aria-hidden',o?'false':'true');burger.setAttribute('aria-expanded',o);burger.setAttribute('aria-label',o?'Close menu':'Open menu');document.body.style.overflow=o?'hidden':'';document.documentElement.style.overflow=o?'hidden':''}
burger.addEventListener('click',function(){setOpen(!panel.classList.contains('open'))});
panel.querySelector('.bw-close').addEventListener('click',function(){setOpen(false);burger.focus()});
/* Every in-page link goes straight to its section: menu words, desktop
   nav, More dropdown, hero buttons, logo and CTA. Close first, unlock
   scroll, then instant jump with sticky header offset. Settle re-jumps
   beat layout shift from late rendering. Claim fragments have no matching
   element id, so they fall through untouched. */
document.addEventListener('click',function(ev){
  var a=ev.target.closest?ev.target.closest('a[href^="#"]'):null;
  if(!a)return;
  var id=a.getAttribute('href').slice(1);
  if(!id)return;
  var target=document.getElementById(id);
  if(!target)return;
  ev.preventDefault();
  if(panel.classList.contains('open'))setOpen(false);
  var oldMenu=document.getElementById('menu');if(oldMenu)oldMenu.hidden=true;
  document.body.classList.remove('menu-open');
  try{history.pushState(null,'','#'+id)}catch(e){}
  function jump(){if(location.hash!=='#'+id)return;var y=id==='top'?0:target.getBoundingClientRect().top+window.scrollY-70;window.scrollTo({top:Math.max(0,y),left:0,behavior:'instant'})}
  requestAnimationFrame(function(){requestAnimationFrame(jump)});
  [140,380,800].forEach(function(ms){setTimeout(jump,ms)});
});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&panel.classList.contains('open')){setOpen(false);burger.focus()}});
var sec=document.createElement('section');sec.className='cl-scroll';
sec.innerHTML='<h2>How it works, step by step.</h2><div class="cl-tabs" role="tablist">'+C.tabs.map(function(t,k){return '<button role="tab" class="'+(k?'':'active')+'" data-k="'+k+'">'+t[0]+'</button>'}).join('')+'</div><p class="cl-tab-lede"></p><div class="cl-cards"></div>';
var footer=document.querySelector('footer');if(footer&&footer.parentNode)footer.parentNode.insertBefore(sec,footer);else main.appendChild(sec);
function show(k){sec.querySelectorAll('.cl-tabs button').forEach(function(b,j){b.classList.toggle('active',j===k)});sec.querySelector('.cl-tab-lede').textContent=C.tabs[k][1];sec.querySelector('.cl-cards').innerHTML=C.tabs[k][2].map(function(c){return '<article class="cl-card"><b>'+c+'</b><span>Checked in the live build, honest limits stated on this page.</span></article>'}).join('');observe()}
sec.querySelectorAll('.cl-tabs button').forEach(function(b){b.addEventListener('click',function(){show(+b.dataset.k)})});
var io=('IntersectionObserver'in window)?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)e.target.classList.add('in')})},{threshold:.15}):null;
function observe(){sec.querySelectorAll('.cl-card').forEach(function(c){if(io)io.observe(c);else c.classList.add('in')})}
show(0);})();
