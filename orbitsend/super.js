/* OrbitSend super build tools, 2026-12-23.
   Three planning tools beside the PIN claim flow. They plan only.
   Nothing here sends, claims or moves money. Testnet labels stay. */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.OrbitSuper = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var STROOPS = 10000000; /* 1 XLM in stroops. Amounts stay exact. */
  var ENTRY_RESERVE = 0.5; /* XLM locked per claimable balance entry. */

  function num(v) { var n = Number(v); return isFinite(n) ? n : NaN; }
  function fmtStroops(s) {
    var whole = Math.floor(s / STROOPS), frac = String(s % STROOPS).padStart(7, "0").replace(/0+$/, "");
    return frac ? whole + "." + frac : String(whole);
  }
  function parseDate(v) {
    var t = typeof v === "number" ? v : Date.parse(String(v || ""));
    return isFinite(t) ? t : NaN;
  }

  /* 1. Tranche splitter.
     One amount becomes a vesting style schedule of separate orbits.
     Each tranche is its own claimable balance with its own open and
     expiry, so a missed tranche never blocks the rest. Stroop exact:
     the remainder lands on the last tranche, never vanishes. Reserve
     lock is stated per tranche, because splitting is not free. */
  function tranchePlan(input) {
    input = input || {};
    var total = num(input.total), count = Math.floor(num(input.count));
    var firstOpen = parseDate(input.firstOpen), intervalDays = num(input.intervalDays);
    var claimWindowDays = num(input.claimWindowDays);
    var errors = [];
    if (!isFinite(total) || total <= 0) errors.push("Total must be a positive XLM amount.");
    if (!isFinite(count) || count < 1 || count > 52) errors.push("Tranche count must be 1 to 52.");
    if (!isFinite(firstOpen)) errors.push("First open date is missing or unreadable.");
    if (!isFinite(intervalDays) || intervalDays < 0) errors.push("Interval days must be zero or more.");
    if (!isFinite(claimWindowDays) || claimWindowDays < 1) errors.push("Claim window must be at least 1 day per tranche.");
    if (errors.length) return { ok: false, errors: errors, tranches: [] };
    var totalStroops = Math.round(total * STROOPS);
    var base = Math.floor(totalStroops / count);
    if (base < 1) return { ok: false, errors: ["Total is too small to split into that many tranches."], tranches: [] };
    var tranches = [];
    for (var i = 0; i < count; i++) {
      var stroops = i === count - 1 ? totalStroops - base * (count - 1) : base;
      var open = firstOpen + i * intervalDays * 86400000;
      tranches.push({
        index: i + 1,
        amountXlm: fmtStroops(stroops),
        opensAt: new Date(open).toISOString(),
        expiresAt: new Date(open + claimWindowDays * 86400000).toISOString(),
        entryReserveXlm: ENTRY_RESERVE
      });
    }
    return {
      ok: true, errors: [], tranches: tranches,
      totalXlm: fmtStroops(totalStroops),
      reserveLockedXlm: (ENTRY_RESERVE * count).toFixed(1),
      note: "Plan only. Each tranche would be a separate testnet claimable balance with its own PIN protected claim link. Splitting locks " +
        (ENTRY_RESERVE * count).toFixed(1) + " XLM of entry reserves in total, returned as each tranche is claimed or reclaimed."
    };
  }

  /* 2. Batch orbit planner.
     Paste rows for prizes, payroll or school fees. Every row is
     checked before anything is sent: amount, date order, duplicate
     name plus amount plus date, and the demo cap. Bad rows are named
     by line. The output is a plan, never a send button in disguise. */
  function batchPlan(csv, options) {
    options = options || {};
    var cap = isFinite(num(options.capPerOrbit)) ? num(options.capPerOrbit) : 1000;
    var lines = String(csv || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var rows = [], seen = {}, totalStroops = 0;
    lines.forEach(function (line, idx) {
      if (/^name\s*,/i.test(line)) return; /* header */
      var p = line.split(",").map(function (x) { return x.trim(); });
      var name = p[0] || "", amount = num(p[1]), open = parseDate(p[2]), expiry = parseDate(p[3]);
      var errors = [];
      if (name.length < 2) errors.push("name too short");
      if (!isFinite(amount) || amount < 1) errors.push("amount must be at least 1 XLM on testnet");
      else if (amount > cap) errors.push("amount above the " + cap + " XLM demo cap");
      if (!isFinite(open)) errors.push("open date unreadable");
      if (!isFinite(expiry)) errors.push("expiry date unreadable");
      if (isFinite(open) && isFinite(expiry) && expiry <= open) errors.push("expiry must be after open");
      var key = name.toLowerCase() + "|" + amount + "|" + p[2];
      if (seen[key]) errors.push("duplicate of an earlier row");
      seen[key] = true;
      var ok = errors.length === 0;
      if (ok) totalStroops += Math.round(amount * STROOPS);
      rows.push({ line: idx + 1, name: name, amountXlm: isFinite(amount) ? fmtStroops(Math.round(amount * STROOPS)) : null,
        opensAt: isFinite(open) ? new Date(open).toISOString() : null,
        expiresAt: isFinite(expiry) ? new Date(expiry).toISOString() : null, ok: ok, errors: errors });
    });
    var valid = rows.filter(function (r) { return r.ok; });
    return {
      ok: rows.length > 0 && valid.length === rows.length,
      rows: rows, validCount: valid.length, invalidCount: rows.length - valid.length,
      totalXlm: fmtStroops(totalStroops),
      reserveLockedXlm: (ENTRY_RESERVE * valid.length).toFixed(1),
      note: "Plan only, nothing sent. Each valid row would need its own PIN protected claim link, PIN sent separately, never with the link."
    };
  }

  /* 3. Receiver readiness card.
     The receiver side is where claims fail: wrong day, lost PIN, no
     plan for expiry. Given the orbit times and protection mode, this
     states the phase, the next action and what to have ready, in the
     receiver timezone when one is supplied. It never asks for the
     claim link or the PIN. */
  function readinessCard(input) {
    input = input || {};
    var now = parseDate(input.now), open = parseDate(input.opensAt), expiry = parseDate(input.expiresAt);
    var mode = String(input.mode || "pin").toLowerCase();
    if (!isFinite(now) || !isFinite(open) || !isFinite(expiry) || expiry <= open) {
      return { ok: false, phase: "unknown", errors: ["Open and expiry times are needed, with expiry after open."] };
    }
    var phase = now < open ? "sealed" : now < expiry ? "open" : "expired";
    var tz = String(input.timeZone || "UTC");
    function local(t) {
      try { return new Intl.DateTimeFormat("en-GB", { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(new Date(t)); }
      catch (e) { return new Date(t).toISOString(); }
    }
    var ready = mode === "address"
      ? ["The wallet that owns the receiving address", "A small XLM balance for the claim fee, claim is not gasless"]
      : mode === "link"
        ? ["The claim link, kept private, anyone holding it can claim", "A small XLM balance for the claim fee, claim is not gasless"]
        : ["The claim link from one message", "The PIN from a separate message, never stored with the link", "A small XLM balance for the claim fee, claim is not gasless"];
    var next = phase === "sealed"
      ? "Wait. Claiming early is rejected by the network, not by this page. Opens " + local(open) + " (" + tz + ")."
      : phase === "open"
        ? "Claim now, before expiry " + local(expiry) + " (" + tz + "). First valid claim wins."
        : "Expired " + local(expiry) + " (" + tz + "). The receiver can no longer claim. Only the sender can reclaim.";
    return {
      ok: true, phase: phase, mode: mode, nextAction: next, haveReady: ready,
      opensLocal: local(open), expiresLocal: local(expiry), timeZone: tz,
      warning: mode === "pin"
        ? "Link plus PIN together can claim. Keep them in separate places. Lost PIN has no reset."
        : mode === "link"
          ? "Plain link mode is bearer cash. Anyone holding the link can claim once it opens."
          : "Address mode locks the orbit to one wallet. No shared secret to leak."
    };
  }

  
  /* 4. Reclaim radar.
     Claim links from other tools expire quietly. An orbit should
     never be forgotten: this sorts every orbit by what needs a human
     next, totals the XLM in each state, and names the sender action
     for expired orbits. It reads sample rows only and signs nothing.
     Reclaim still needs the sender signature after expiry, and the
     exact claimant predicates on chain decide who may claim when. */
  function reclaimRadar(rows, nowInput) {
    var now = isFinite(parseDate(nowInput)) ? parseDate(nowInput) : Date.now();
    var list = (Array.isArray(rows) ? rows : []).map(function (r, i) {
      r = r || {};
      var amount = num(r.amount), open = parseDate(r.opensAt), expiry = parseDate(r.expiresAt);
      var state, action, urgency;
      if (r.claimed) { state = "claimed"; action = "Done. The entry is deleted on chain after a claim."; urgency = 5; }
      else if (!isFinite(amount) || amount <= 0 || !isFinite(open) || !isFinite(expiry) || expiry <= open) {
        state = "broken-row"; action = "Fix this row before trusting it. Amount or dates do not read cleanly."; urgency = 1;
      } else if (now < open) { state = "sealed"; action = "Wait. Send the PIN separately before it opens, never with the link."; urgency = 4; }
      else if (now >= expiry) { state = "expired-reclaimable"; action = "Sender signs the reclaim. Until then the XLM stays in the claimable balance."; urgency = 1; }
      else if (expiry - now <= 48 * 3600000) { state = "expiring-soon"; action = "Nudge the receiver today. Under 48 hours left to claim."; urgency = 2; }
      else { state = "claimable-now"; action = "Receiver can claim now with the link and the separate PIN."; urgency = 3; }
      return { index: i + 1, name: String(r.name || ("Orbit " + (i + 1))), amountXlm: isFinite(amount) ? amount : null,
        state: state, action: action, urgency: urgency,
        hoursLeft: isFinite(expiry) ? Math.round((expiry - now) / 360000) / 10 : null };
    });
    list.sort(function (a, b) { return a.urgency - b.urgency || (a.hoursLeft || 0) - (b.hoursLeft || 0); });
    var totals = {};
    list.forEach(function (r) { if (r.amountXlm) totals[r.state] = Math.round(((totals[r.state] || 0) + r.amountXlm) * 10000000) / 10000000; });
    return { ok: true, now: new Date(now).toISOString(), orbits: list, totalsByState: totals,
      needsHumanNow: list.filter(function (r) { return r.urgency <= 2; }).length,
      note: "Sample rows, plan only. Nothing here signs, claims or reclaims. Testnet labels stay on every real orbit in this build." };
  }

  /* 5. Reserve and fee planner.
     Splitting one payment into many orbits locks one base reserve
     per claimable balance entry. This states the full lock and the
     base fee floor in stroops before a sender commits, so a batch
     of prizes never surprises the funding account. Network fees can
     rise above the base fee when the ledger is busy. */
  function reserveFeePlan(input) {
    input = input || {};
    var count = Math.floor(num(input.count)), amountEach = num(input.amountEach);
    var claimantsPerEntry = Math.max(1, Math.min(10, Math.floor(num(input.claimantsPerEntry) || 2)));
    if (!isFinite(count) || count < 1 || count > 500) return { ok: false, errors: ["Orbit count must be 1 to 500."] };
    if (!isFinite(amountEach) || amountEach <= 0) return { ok: false, errors: ["Amount per orbit must be positive."] };
    var reservePerEntry = ENTRY_RESERVE * claimantsPerEntry;
    var ops = count * 2; /* one create plus one claim or reclaim per orbit */
    var baseFeeStroops = ops * 100;
    return { ok: true, count: count, amountEachXlm: amountEach,
      totalSentXlm: Math.round(count * amountEach * STROOPS) / STROOPS,
      reservePerEntryXlm: reservePerEntry,
      reserveLockedXlm: Math.round(count * reservePerEntry * 10) / 10,
      baseFeeFloorStroops: baseFeeStroops,
      baseFeeFloorXlm: fmtStroops(baseFeeStroops),
      note: "Plan only, testnet maths. Reserves return as each orbit is claimed or reclaimed. The fee floor uses 100 stroops per operation and can rise on a busy ledger." };
  }

  return { reclaimRadar: reclaimRadar, reserveFeePlan: reserveFeePlan, tranchePlan: tranchePlan, batchPlan: batchPlan, readinessCard: readinessCard };
});

/* Browser wiring. Guarded so Node tests can load this file. */
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", function () {
    var S = window.OrbitSuper; if (!S) return;
    function el(id) { return document.getElementById(id); }
    function show(id, lines) { var n = el(id); if (n) n.textContent = lines.join("\n"); }

    var tBtn = el("super-tranche-run");
    if (tBtn) tBtn.addEventListener("click", function () {
      var r = S.tranchePlan({ total: Number(el("super-tranche-total").value), count: Number(el("super-tranche-count").value),
        firstOpen: el("super-tranche-open").value, intervalDays: Number(el("super-tranche-interval").value),
        claimWindowDays: Number(el("super-tranche-window").value) });
      if (!r.ok) return show("super-tranche-out", r.errors);
      show("super-tranche-out", r.tranches.map(function (t) {
        return "Tranche " + t.index + ": " + t.amountXlm + " XLM, opens " + t.opensAt.slice(0, 10) + ", expires " + t.expiresAt.slice(0, 10);
      }).concat(["Total " + r.totalXlm + " XLM. " + r.note]));
    });

    var bBtn = el("super-batch-run");
    if (bBtn) bBtn.addEventListener("click", function () {
      var r = S.batchPlan(el("super-batch-csv").value);
      var lines = r.rows.map(function (row) {
        return "Line " + row.line + " " + row.name + ": " + (row.ok ? row.amountXlm + " XLM, opens " + row.opensAt.slice(0, 10) : "blocked, " + row.errors.join("; "));
      });
      lines.push("Valid " + r.validCount + ", blocked " + r.invalidCount + ", total " + r.totalXlm + " XLM, reserves locked " + r.reserveLockedXlm + " XLM.");
      lines.push(r.note);
      show("super-batch-out", lines);
    });

    var rBtn = el("super-ready-run");
    if (rBtn) rBtn.addEventListener("click", function () {
      var tz = "UTC";
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) {}
      var r = S.readinessCard({ now: Date.now(), opensAt: el("super-ready-open").value,
        expiresAt: el("super-ready-expiry").value, mode: el("super-ready-mode").value, timeZone: tz });
      if (!r.ok) return show("super-ready-out", r.errors);
      show("super-ready-out", ["Phase: " + r.phase.toUpperCase(), r.nextAction, "Have ready:"]
        .concat(r.haveReady.map(function (x) { return "- " + x; })).concat([r.warning]));
    });
  });
}
