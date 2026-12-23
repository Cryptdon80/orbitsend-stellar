/* OrbitSend pure core. No chain calls here, so every rule is unit tested.
   Master prompt rules: XLM claimable balances only, receiver predicate
   at-or-after release AND before expiry, sender predicate at-or-after
   expiry, network rejects early claim and early reclaim. */
(function (root) {
  "use strict";
  var MIN_XLM = 1, MAX_XLM = 1000;
  /* Stellar reserves: base reserve 0.5 XLM. A new account needs 2 base
     reserves (1 XLM) minimum. A claimable balance entry locks 1 base
     reserve (0.5 XLM) from the sponsor until claimed. We fund a fresh
     receiver account with 2 XLM so it can pay claim fees and still sit
     above its minimum after claiming. */
  var BASE_RESERVE = 0.5, RECEIVER_FUNDING = 2, ENTRY_RESERVE = 0.5;
  var FEE_PER_OP = 0.00001;
  var WINDOWS = [
    { id: "judge", label: "5 minutes, judge mode", seconds: 300 },
    { id: "demo", label: "10 minutes, demo reclaim", seconds: 600 },
    { id: "day", label: "1 day", seconds: 86400 },
    { id: "week", label: "7 days", seconds: 604800 },
    { id: "month", label: "30 days", seconds: 2592000 }
  ];
  var RELEASES = [
    { id: "now", label: "Opens now", seconds: 0 },
    { id: "judge", label: "Opens in 2 minutes, judge lock", seconds: 120 },
    { id: "demo", label: "Opens in 2 minutes, demo lock", seconds: 120 },
    { id: "tomorrow", label: "Opens tomorrow", seconds: 86400 },
    { id: "week", label: "Opens in 7 days", seconds: 604800 }
  ];
  var PRESETS = [
    { id: "birthday", label: "Birthday", releaseId: "tomorrow", windowId: "week", note: "Happy birthday. Open this on your day." },
    { id: "rent", label: "Rent", releaseId: "week", windowId: "month", note: "Rent for the new month." },
    { id: "school", label: "School fees", releaseId: "week", windowId: "month", note: "School fees for the new term." },
    { id: "creator", label: "Creator payout", releaseId: "tomorrow", windowId: "week", note: "Payout for the agreed delivery date." },
    { id: "support", label: "Family support", releaseId: "now", windowId: "week", note: "With love, claim when you are ready." }
  ];
  function isStellarAddress(v) {
    return typeof v === "string" && /^G[A-Z2-7]{55}$/.test(v.trim());
  }
  function validateSend(input) {
    input = input || {};
    var name = String(input.name || "").trim();
    var amount = Number(input.amount);
    var win = WINDOWS.filter(function (w) { return w.id === input.windowId; })[0];
    var rel = RELEASES.filter(function (r) { return r.id === (input.releaseId || "now"); })[0];
    var mode = input.receiverMode === "address" ? "address" : "link";
    var address = String(input.receiverAddress || "").trim();
    var now = Math.floor(input.nowSeconds || Date.now() / 1000);
    if (name.length < 2) return { ok: false, error: "Add the receiver name, at least 2 letters." };
    if (name.length > 40) return { ok: false, error: "Receiver name is too long." };
    if (!isFinite(amount) || amount < MIN_XLM) return { ok: false, error: "Send at least " + MIN_XLM + " XLM on testnet." };
    if (amount > MAX_XLM) return { ok: false, error: "Testnet demo cap is " + MAX_XLM + " XLM per orbit." };
    if (mode === "address" && !isStellarAddress(address)) return { ok: false, error: "That receiver address is not a valid Stellar public key (starts with G, 56 characters)." };
    /* Custom dates override the preset selects when supplied. */
    var releaseAt = input.releaseAt ? Math.floor(input.releaseAt) : null;
    var expiryAt = input.expiryAt ? Math.floor(input.expiryAt) : null;
    if (releaseAt !== null && (!isFinite(releaseAt) || releaseAt < now - 60)) return { ok: false, error: "Opening time must be in the future." };
    if (expiryAt !== null && (!isFinite(expiryAt) || expiryAt <= now + 60)) return { ok: false, error: "Expiry must be at least a minute from now." };
    if (!win && !expiryAt) return { ok: false, error: "Pick a claim window." };
    if (!rel && !releaseAt) return { ok: false, error: "Pick when it opens." };
    var expiry = expiryAt || now + win.seconds;
    var release = releaseAt || (rel && rel.seconds ? now + rel.seconds : 0);
    if (release && release >= expiry) return { ok: false, error: "It must open before the claim window closes. Pick a later expiry." };
    var note = String(input.note || "").trim();
    if (note.length > 80) return { ok: false, error: "Sealed note is too long, 80 letters max." };
    var category = String(input.category || "support");
    return {
      ok: true, name: name,
      amount: amount.toFixed(7).replace(/0+$/, "").replace(/\.$/, ".0"),
      amountNumber: amount, window: win || null, release: rel || null,
      releaseAt: release, expiryAt: expiry, note: note,
      receiverMode: mode, receiverAddress: mode === "address" ? address : "",
      category: category
    };
  }
  /* Full sender cost, shown before signing. Nothing hidden. */
  function costBreakdown(amountNumber, receiverMode) {
    var funding = receiverMode === "address" ? 0 : RECEIVER_FUNDING;
    var ops = receiverMode === "address" ? 1 : 2;
    var fees = ops * FEE_PER_OP;
    return {
      amount: amountNumber, receiverFunding: funding,
      entryReserveLocked: ENTRY_RESERVE, estimatedFees: fees,
      totalDebit: amountNumber + funding + ENTRY_RESERVE + fees,
      receiverGets: amountNumber + funding
    };
  }
  function expiryFrom(nowSeconds, win) { return Math.floor(nowSeconds) + win.seconds; }
  function orbitState(nowSeconds, expirySeconds, claimed, releaseSeconds) {
    if (claimed) return "landed";
    if (nowSeconds >= expirySeconds) return "reclaimable";
    if (releaseSeconds && nowSeconds < releaseSeconds) return "sealed";
    return "orbiting";
  }
  var STATE_LABELS = {
    sealed: "Sealed", orbiting: "Open to claim", reclaimable: "Expired, sender can reclaim",
    landed: "Landed", claimed: "Claimed", reclaimed: "Reclaimed", unknown: "Check chain"
  };
  function stateLabel(state) { return STATE_LABELS[state] || state; }
  function predicatePlan(releaseSeconds, expirySeconds) {
    return {
      receiver: releaseSeconds ? "AND(NOT(before release), before expiry)" : "before expiry",
      sender: "NOT(before expiry)",
      releaseSeconds: releaseSeconds || 0, expirySeconds: expirySeconds
    };
  }
  function countdown(nowSeconds, targetSeconds) {
    var left = Math.max(0, Math.floor(targetSeconds - nowSeconds));
    var d = Math.floor(left / 86400), h = Math.floor(left % 86400 / 3600),
        m = Math.floor(left % 3600 / 60), s = left % 60;
    if (d) return d + "d " + h + "h left to claim";
    if (h) return h + "h " + m + "m left to claim";
    if (m) return m + "m " + s + "s left to claim";
    return s + "s left to claim";
  }
  /* Note commitment: only SHA-256(note|salt|receiver) goes on chain as the
     memo hash. Note and salt stay in the private claim link fragment. */
  function commitmentInput(note, salt, receiverKey) {
    return String(note || "") + "|" + String(salt || "") + "|" + String(receiverKey || "");
  }
  function encodeClaim(payload) {
    var json = JSON.stringify(payload);
    var b64 = (typeof Buffer !== "undefined")
      ? Buffer.from(json, "utf8").toString("base64")
      : btoa(unescape(encodeURIComponent(json)));
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decodeClaim(token) {
    try {
      var b64 = String(token || "").replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      var json = (typeof Buffer !== "undefined")
        ? Buffer.from(b64, "base64").toString("utf8")
        : decodeURIComponent(escape(atob(b64)));
      var p = JSON.parse(json);
      if (!p || !p.b || !p.e) return null;
      if (!p.s && !p.to) return null; /* link mode secret, or address mode target */
      return p;
    } catch (e) { return null; }
  }
  /* My Orbits: metadata only, never the claim secret. */
  function filterOrbits(orbits, query, stateFilter, nowSeconds) {
    var q = String(query || "").toLowerCase();
    return (orbits || []).filter(function (o) {
      var state = o.finalState || orbitState(nowSeconds, o.e, false, o.r || 0);
      if (stateFilter && stateFilter !== "all" && state !== stateFilter) return false;
      if (!q) return true;
      return [o.n, o.category, o.b, o.createTx, o.from].join(" ").toLowerCase().indexOf(q) !== -1;
    });
  }
  function totalInOrbit(orbits, nowSeconds) {
    return (orbits || []).reduce(function (sum, o) {
      var state = o.finalState || orbitState(nowSeconds, o.e, false, o.r || 0);
      return (state === "sealed" || state === "orbiting") ? sum + Number(o.a || 0) : sum;
    }, 0);
  }
  function shortKey(key) {
    key = String(key || "");
    return key.length > 14 ? key.slice(0, 6) + "..." + key.slice(-6) : key;
  }
  function explorerTx(hash) { return "https://stellar.expert/explorer/testnet/tx/" + hash; }
  function explorerAccount(key) { return "https://stellar.expert/explorer/testnet/account/" + key; }
  function horizonBalance(id) { return "https://horizon-testnet.stellar.org/claimable_balances/" + id; }
  var api = {
    MIN_XLM: MIN_XLM, MAX_XLM: MAX_XLM, BASE_RESERVE: BASE_RESERVE,
    RECEIVER_FUNDING: RECEIVER_FUNDING, ENTRY_RESERVE: ENTRY_RESERVE,
    WINDOWS: WINDOWS, RELEASES: RELEASES, PRESETS: PRESETS,
    isStellarAddress: isStellarAddress, costBreakdown: costBreakdown,
    predicatePlan: predicatePlan, validateSend: validateSend,
    expiryFrom: expiryFrom, orbitState: orbitState, stateLabel: stateLabel,
    countdown: countdown, commitmentInput: commitmentInput,
    encodeClaim: encodeClaim, decodeClaim: decodeClaim,
    filterOrbits: filterOrbits, totalInOrbit: totalInOrbit,
    shortKey: shortKey, explorerTx: explorerTx,
    explorerAccount: explorerAccount, horizonBalance: horizonBalance
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.OrbitCore = api;
})(typeof window !== "undefined" ? window : globalThis);
