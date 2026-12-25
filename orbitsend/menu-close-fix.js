/* Menu close hardening 2026-12-24.
   DoN: tapping a menu item must close the panel, and scrolling back
   to the top must not find it still sitting there. Some builds only
   closed on some paths (Escape, close button, or not at all), so
   this closes every known menu pattern on link tap, data-goto tap,
   close-button tap, Escape and hash change, without touching the
   design or the original toggle logic. */
(function () {
  "use strict";
  var PANEL_SEL = "#menu,#siteMenu,#menu-panel,#mobile-menu,#mobilemenu,#boldOverlay," +
    ".menu,.siteMenu,.menu-panel,.mobile-menu,.mobilemenu,.cl-panel,.bold-overlay,.menuDrawer,.drawer";
  var BURGER_SEL = "#burger,#menuBtn,#menu-btn,#menu-button,#boldMenuBtn,.burger,.menuBtn,.menu-btn,.menu-button,.hamburger,.bold-menu-cell,.cl-burger";

  function panels() {
    return Array.prototype.slice.call(document.querySelectorAll(PANEL_SEL));
  }
  // Remember which panels use the hidden attribute, so we only
  // re-hide those. Class/transform panels are closed by class only,
  // otherwise their own toggle could never reopen them.
  function markHiddenPanels() {
    panels().forEach(function (p) {
      if (p.hidden) p.setAttribute("data-menu-uses-hidden", "1");
    });
  }

  function closeAll() {
    panels().forEach(function (p) {
      p.classList.remove("open", "active", "show", "visible", "is-open");
      if (p.getAttribute("data-menu-uses-hidden") === "1") p.hidden = true;
      if (p.id === "siteMenu") p.setAttribute("aria-hidden", "true");
    });
    document.body.classList.remove("menuOpen", "menu-open", "cl-open", "nav-open", "menu-is-open");
    document.documentElement.classList.remove("menuOpen", "menu-open", "nav-open");
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";
    var bd = document.getElementById("menuBackdrop");
    if (bd) bd.hidden = true;
    document.querySelectorAll(BURGER_SEL).forEach(function (b) {
      b.classList.remove("open", "active", "is-open");
      if (b.hasAttribute("aria-expanded")) b.setAttribute("aria-expanded", "false");
      var label = b.getAttribute("aria-label") || "";
      if (/close/i.test(label)) {
        b.setAttribute("aria-label", /navigation/i.test(label) ? "Open navigation" : "Open menu");
      }
    });
  }

  function syncBurgerLabel() {
    document.querySelectorAll(BURGER_SEL).forEach(function (b) {
      var label = b.getAttribute("aria-label") || "";
      if (!/menu|navigation/i.test(label)) return;
      var open = b.getAttribute("aria-expanded") === "true";
      var noun = /navigation/i.test(label) ? "navigation" : "menu";
      b.setAttribute("aria-label", (open ? "Close " : "Open ") + noun);
    });
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    // Menu item tap: anchor or data-goto button inside a panel.
    var item = t.closest("a[href],button[data-goto],[data-goto]");
    if (item && item.closest(PANEL_SEL)) {
      // Let the build's own handler run too; just make sure the
      // panel is closed before the jump and stays closed.
      closeAll();
      setTimeout(closeAll, 60);
      return;
    }
    // Explicit close button inside a panel.
    var closer = t.closest("button,[role='button']");
    if (closer && closer.closest(PANEL_SEL) &&
        /close/i.test((closer.getAttribute("aria-label") || "") + " " + (closer.className || ""))) {
      closeAll();
      setTimeout(closeAll, 60);
      return;
    }
    // Burger tap: after the build toggles, sync the label.
    if (t.closest(BURGER_SEL)) setTimeout(syncBurgerLabel, 60);
  }, true);

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { closeAll(); setTimeout(closeAll, 60); }
  }, true);

  window.addEventListener("hashchange", function () {
    // A hash jump from a menu tap must never leave the panel open.
    setTimeout(closeAll, 30);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", markHiddenPanels);
  } else {
    markHiddenPanels();
  }
})();
