/* Burger standard 2026-12-23: far right placement, open/close fallbacks. */
(function(){
  function burger(){
    var sels=['.cl-burger','#burger','.burger','#menuBtn','.menu-btn','.menu-button','.hamburger','.menuBtn'];
    for(var i=0;i<sels.length;i++){var e=document.querySelector(sels[i]);if(e)return e;}
    return null;
  }
  function panel(b){
    var id=b&&b.getAttribute('aria-controls');
    if(id&&document.getElementById(id))return document.getElementById(id);
    return document.querySelector('.cl-panel,#menu,#menu-panel,#mobile-menu,#siteMenu,#mobilemenu');
  }
  function isOpen(b,p){
    if(!p)return b&&b.getAttribute('aria-expanded')==='true';
    var r=p.getBoundingClientRect(),cs=getComputedStyle(p);
    var visible=r.width>40&&r.height>40&&r.right>0&&r.left<window.innerWidth&&cs.display!=='none'&&cs.visibility!=='hidden'&&!p.hidden;
    return visible && (b.getAttribute('aria-expanded')==='true'||p.classList.contains('open')||!p.hidden);
  }
  function init(){
    var b=burger(); if(!b||b.dataset.bsDone)return; b.dataset.bsDone='1';
    if(window.innerWidth<=900){
      var r=b.getBoundingClientRect();
      if(r.width>0 && (window.innerWidth-r.right)>24){
        var parent=b.parentElement;
        if(parent && parent.lastElementChild!==b) parent.appendChild(b);
        if(parent && !/^(HEADER|NAV)$/.test(parent.tagName)) parent.classList.add('bs-actions');
        var hdr=b.closest('header,nav');
        r=b.getBoundingClientRect();
        if(hdr && (window.innerWidth-r.right)>24) hdr.classList.add('bs-header-flex');
        if(parent && !/^(HEADER|NAV)$/.test(parent.tagName)) parent.classList.add('bs-actions');
      }
    }
    var forced=false;
    b.addEventListener('click',function(){
      setTimeout(function(){var p=panel(b);if(p)b.setAttribute('aria-expanded',isOpen(b,p)?'true':'false');},560);
      setTimeout(function(){
        var p=panel(b); if(!p)return;
        if(forced){ /* we forced it open last time, this click should close */
          p.classList.remove('open'); p.removeAttribute('style'); if(p.id==='menu'||p.classList.contains('menu-panel'))p.hidden=true;
          b.setAttribute('aria-expanded','false'); forced=false; return;
        }
        if(!isOpen(b,p)){
          p.hidden=false; p.classList.add('open'); p.setAttribute('aria-hidden','false');
          b.setAttribute('aria-expanded','true'); forced=true;
          setTimeout(function(){
            if(!isOpen(b,p)){
              p.style.cssText='display:block!important;visibility:visible!important;opacity:1!important;transform:none!important;position:fixed!important;top:64px!important;right:12px!important;left:auto!important;width:min(88vw,340px)!important;min-width:50vw!important;max-height:calc(100dvh - 80px)!important;overflow-y:auto!important;z-index:999!important;background:#fff;color:#111;border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.3);padding:16px';
            }
          },380);
        }
      },60);
    });
    document.addEventListener('keydown',function(ev){
      if(ev.key!=='Escape')return;
      setTimeout(function(){
        var p=panel(b);
        if(isOpen(b,p)){
          if(p){p.classList.remove('open');p.removeAttribute('style'); if(p.classList.contains('menu-panel')||p.id==='mobile-menu')p.hidden=true;}
          b.setAttribute('aria-expanded','false'); forced=false;
          document.body.classList.remove('menu-open','menuOpen','cl-open','nav-open');
        }
      },60);
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
  else init();
  /* Chainlink burger is injected by script, retry briefly */
  var tries=0,iv=setInterval(function(){tries++;var b=burger();if(b&&!b.dataset.bsDone)init();if(tries>20)clearInterval(iv);},250);
})();
