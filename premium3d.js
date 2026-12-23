
/* Premium 3D motion layer. Additive only. Ref accent: Chainlink */
(function(){
"use strict";
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var fine=window.matchMedia("(pointer: fine)").matches;
var CHIPS=[["Claim link ready", "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"], ["Orbit active", "M12 12h.01M20.2 6.8a9 9 0 1 0 0 10.4M3.8 17.2a9 9 0 1 0 0-10.4"], ["XLM in orbit", "M12 3v18M5 8l7-5 7 5M5 16l7 5 7-5"]];
function hero(){return document.querySelector(".hero,#view-home,#screen-home,main section,main");}
var h=hero();
if(h&&!h.querySelector(".p3d-chips")){
  h.classList.add("p3d-hero");
  var amb=document.createElement("div");amb.className="p3d-ambient";amb.setAttribute("aria-hidden","true");
  amb.innerHTML="<i></i><i></i><i></i><span class='p3d-orbit'></span>";
  h.insertBefore(amb,h.firstChild);
  var wrap=document.createElement("div");wrap.className="p3d-chips";wrap.setAttribute("aria-hidden","true");
  CHIPS.forEach(function(c){
    var s=document.createElement("span");s.className="p3d-chip";
    s.innerHTML="<svg viewBox='0 0 24 24' aria-hidden='true'><path d='"+c[1]+"'/></svg>"+c[0];
    wrap.appendChild(s);
  });
  h.appendChild(wrap);
  if(fine&&!reduced){
    var raf=0;
    h.addEventListener("pointermove",function(e){
      if(raf)return;raf=requestAnimationFrame(function(){raf=0;
        var r=h.getBoundingClientRect();
        h.style.setProperty("--p3d-px",(((e.clientX-r.left)/r.width)-.5).toFixed(3));
        h.style.setProperty("--p3d-py",(((e.clientY-r.top)/r.height)-.5).toFixed(3));
      });
    },{passive:true});
    h.addEventListener("pointerleave",function(){h.style.setProperty("--p3d-px",0);h.style.setProperty("--p3d-py",0);});
  }
}
/* 3D tilt spotlight cards (desktop pointer only) */
if(fine&&!reduced){
  var sel="article,[class*='card'],[class*='Card'],.tile,.stat,.panel";
  var cards=[].slice.call(document.querySelectorAll(sel)).filter(function(el){
    if(el.closest("header,nav,.p3d-chips"))return false;
    var r=el.getBoundingClientRect();
    return r.width>140&&r.width<760&&r.height>70&&r.height<640;
  }).slice(0,28);
  cards.forEach(function(el){
    el.classList.add("p3d-tilt");
    el.addEventListener("pointermove",function(e){
      var r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
      el.classList.add("p3d-live");
      el.style.transform="perspective(900px) rotateX("+((.5-y)*6).toFixed(2)+"deg) rotateY("+((x-.5)*7).toFixed(2)+"deg) translateY(-3px)";
    },{passive:true});
    el.addEventListener("pointerleave",function(){el.classList.remove("p3d-live");el.style.transform="";});
  });
}
/* Scroll reveal */
if(!reduced&&"IntersectionObserver" in window){
  var targets=[].slice.call(document.querySelectorAll("main section,main article")).filter(function(el){return el!==h&&!el.closest("header");}).slice(0,30);
  var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add("p3d-in");io.unobserve(en.target);}});},{threshold:.08,rootMargin:"0px 0px -4% 0px"});
  targets.forEach(function(el){el.classList.add("p3d-reveal");io.observe(el);});
  setTimeout(function(){targets.forEach(function(el){el.classList.add("p3d-in");});},2600);
}
/* Menu: Escape and in-panel link close via the existing burger toggle */
function burger(){return document.querySelector("header button.cl-burger,header button.burger,header button.menu-btn,header button.menuBtn,header button.menu-button,header button.hamburger,header #boldMenuBtn");}
function closeIfOpen(){var b=burger();if(b&&b.getAttribute("aria-expanded")==="true")b.click();}
document.addEventListener("keydown",function(e){if(e.key==="Escape")setTimeout(closeIfOpen,60);});
document.addEventListener("click",function(e){
  var a=e.target.closest("a[href^='#'],button.menu-row");
  if(!a)return;
  var panel=a.closest("#menu,#menu-panel,#mobile-menu,#mobilemenu,#siteMenu,#boldOverlay,#cl-panel,.cl-panel,.menu-panel,.mobile-menu,.mobilemenu,.siteMenu,.bold-overlay");
  if(panel)setTimeout(closeIfOpen,60);
},true);
})();
