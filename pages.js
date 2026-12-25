/* OrbitSend own pages 2026-12-25.
   DoN: nav icons should have their own pages, preserve the normal nav.
   The normal sticky top bar, brand, desk links, theme switch and burger
   menu stay exactly as approved. Each nav item now opens only its page
   instead of one straight scroll. Claim links keep their secret fragment
   untouched: a hash carrying claim= always opens the Claim page and is
   never rewritten. */
(function () {
  "use strict";
  var PAGES = {
    home: ["hero", "judge"],
    send: ["send"],
    orbits: ["orbits"],
    claim: ["claim"],
    proof: ["proof", "audit", "proof-of-functionality"],
    how: ["how"],
    security: ["security", "fees", "threat-model"],
    tools: ["super-tools", "cycle-tools"],
    docs: ["docs"]
  };
  var ANCHOR_PAGE = {
    top: "home", hero: "home", judge: "home",
    send: "send", orbits: "orbits", claim: "claim",
    proof: "proof", "refund-proof": "proof", audit: "proof",
    "proof-of-functionality": "proof",
    how: "how", security: "security", fees: "security",
    "threat-model": "security",
    "super-tools": "tools", "cycle-tools": "tools", docs: "docs"
  };
  var ICONS = {
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    orbits: '<circle cx="12" cy="12" r="3"/><path d="M12 2a15 15 0 1 0 0 20 15 15 0 0 0 0-20Z" opacity=".45"/><circle cx="19" cy="5" r="1.6"/>',
    claim: '<path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z"/><path d="M13 5v2M13 11v2M13 17v2"/>',
    proof: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    "refund-proof": '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    how: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    security: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    "threat-model": '<path d="M12 3 2 20h20Z"/><path d="M12 10v4M12 17h.01"/>',
    fees: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    audit: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    "cycle-tools": '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    "super-tools": '<path d="M14.7 6.3a4 4 0 0 0-5.4 5L3 17.6V21h3.4l6.3-6.3a4 4 0 0 0 5-5.4l-2.8 2.8-2.1-.7-.7-2.1Z"/>',
    docs: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5Z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>'
  };
  function icon(anchor) {
    var p = ICONS[anchor];
    if (!p) return "";
    return '<svg class="nav-ic" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>";
  }
  function sections() {
    return Array.prototype.slice.call(document.querySelectorAll("main > section"));
  }
  function sectionKey(sec) {
    if (sec.id) return sec.id;
    return sec.classList.contains("hero") ? "hero" : "";
  }
  function closeMenu() {
    var menu = document.getElementById("menu");
    var burger = document.getElementById("burger");
    if (menu) menu.hidden = true;
    if (burger) {
      burger.setAttribute("aria-expanded", "false");
      burger.setAttribute("aria-label", "Open menu");
    }
  }
  var current = "";
  function show(page, anchor, push) {
    if (!PAGES[page]) page = "home";
    current = page;
    var keep = {};
    PAGES[page].forEach(function (k) { keep[k] = true; });
    sections().forEach(function (sec) {
      var key = sectionKey(sec);
      sec.classList.toggle("page-hidden", !keep[key]);
      sec.setAttribute("data-page", ANCHOR_PAGE[key] || "");
    });
    document.body.setAttribute("data-orbit-page", page);
    /* Single active nav item: exact anchor wins, else first link for page. */
    var links = Array.prototype.slice.call(
      document.querySelectorAll("nav.desk a[href^='#'], .menu a[href^='#']"));
    var chosen = null;
    links.forEach(function (a) {
      a.classList.remove("active");
      a.removeAttribute("aria-current");
      var id = a.getAttribute("href").slice(1);
      if (anchor && id === anchor && !chosen) chosen = a;
    });
    if (!chosen) {
      for (var i = 0; i < links.length; i++) {
        if (ANCHOR_PAGE[links[i].getAttribute("href").slice(1)] === page) { chosen = links[i]; break; }
      }
    }
    if (chosen) {
      chosen.classList.add("active");
      chosen.setAttribute("aria-current", "page");
    }
    if (push) {
      var target = "#/" + page + (anchor && anchor !== page && PAGES[page][0] !== anchor ? "/" + anchor : "");
      if (location.hash !== target) history.pushState(null, "", target);
    }
    closeMenu();
    if (anchor && anchor !== page && anchor !== "top") {
      var el = document.getElementById(anchor);
      if (el && !el.classList.contains("page-hidden")) {
        var y = el.getBoundingClientRect().top + window.scrollY - 76;
        window.scrollTo({ top: Math.max(0, y), behavior: "auto" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }
  function route(push) {
    var hash = location.hash || "";
    /* Claim secret fragment: never rewrite, always Claim page. */
    if (/claim=/.test(hash)) { show("claim", "claim", false); return; }
    var m = hash.match(/^#\/([a-z-]+)(?:\/([a-z-]+))?/);
    if (m && PAGES[m[1]]) { show(m[1], m[2] || m[1], false); return; }
    var legacy = hash.replace(/^#/, "");
    if (legacy && ANCHOR_PAGE[legacy]) {
      show(ANCHOR_PAGE[legacy], legacy, false);
      var target = "#/" + ANCHOR_PAGE[legacy] +
        (legacy !== ANCHOR_PAGE[legacy] && PAGES[ANCHOR_PAGE[legacy]][0] !== legacy ? "/" + legacy : "");
      history.replaceState(null, "", target);
      return;
    }
    show("home", "top", false);
  }
  function decorate() {
    document.querySelectorAll("nav.desk a[href^='#'], .menu a[href^='#']").forEach(function (a) {
      var id = a.getAttribute("href").slice(1);
      if (!ICONS[id] || a.querySelector(".nav-ic")) return;
      a.insertAdjacentHTML("afterbegin", icon(id));
    });
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest("a[href^='#']") : null;
    if (a) {
      var href = a.getAttribute("href");
      if (/claim=/.test(href)) return;
      var id = href.slice(1);
      if (ANCHOR_PAGE[id]) {
        ev.preventDefault();
        show(ANCHOR_PAGE[id], id, true);
        return;
      }
    }
    var judge = ev.target && ev.target.closest ? ev.target.closest("#judgeBtn") : null;
    if (judge && current !== "home") show("home", "top", true);
  });
  window.addEventListener("hashchange", function () { route(false); });
  window.addEventListener("popstate", function () { route(false); });
  decorate();
  route(false);
  window.OrbitPages = { show: show, pages: Object.keys(PAGES), current: function () { return current; } };
})();
