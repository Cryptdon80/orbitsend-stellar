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
  /* Positioning: a scheduled irrevocable transfer. The sender cannot pull
     it back before expiry and the receiver cannot claim before release.
     It is not a will or estate tool, and a time lock cannot verify that
     work was delivered, only that a date arrived. */
  var PRESETS = [
    { id: "vesting", label: "Micro vesting", releaseId: "week", windowId: "month", note: "Vesting tranche. Opens on the agreed date." },
    { id: "savings", label: "Savings lock", releaseId: "week", windowId: "month", note: "Savings lock. Opens when the goal date arrives." },
    { id: "milestone", label: "Milestone payout", releaseId: "tomorrow", windowId: "week", note: "Milestone payout for the agreed date. The lock checks the date, not the delivery." },
    { id: "birthday", label: "Birthday", releaseId: "tomorrow", windowId: "week", note: "Happy birthday. Open this on your day." },
    { id: "rent", label: "Rent", releaseId: "week", windowId: "month", note: "Rent for the new month." },
    { id: "school", label: "School fees", releaseId: "week", windowId: "month", note: "School fees for the new term." },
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
  /* Full sender cost, shown before signing. Nothing hidden.
     Link mode, one creation transaction with 2 operations:
       amount            the claimable balance itself
       receiverFunding   2 XLM into a fresh receiver account. 1 XLM is the
                         account minimum (2 base reserves of 0.5 XLM) and
                         stays locked while the account exists. The rest
                         is a buffer the receiver spends on the claim fee.
       entryReserve      0.5 XLM (1 base reserve) locked from the sender
                         while the claimable balance entry exists. The
                         network releases it back to the sender when the
                         balance is claimed or reclaimed.
       fees              base fee, about 0.00001 XLM per operation.
     The claim is not gasless. In link mode the receiver account pays the
     claim fee from the 2 XLM funding the sender already sent, so the
     receiver nets amount + 2 XLM minus about 0.00002 XLM (claim plus key
     rotation). In address mode the receiver pays the claim fee from their
     own account. The sender pays the reclaim fee if reclaiming.
     Sponsored reserves are the mainnet path: a sponsor covers the receiver
     account and entry reserves so no 2 XLM gift funding is needed. That is
     NOT implemented in this testnet build and the UI must say so. */
  function costBreakdown(amountNumber, receiverMode) {
    var funding = receiverMode === "address" ? 0 : RECEIVER_FUNDING;
    var ops = receiverMode === "address" ? 1 : 2;
    var fees = ops * FEE_PER_OP;
    var claimOps = receiverMode === "address" ? 1 : 2;
    return {
      amount: amountNumber, receiverFunding: funding,
      accountMinimum: receiverMode === "address" ? 0 : 2 * BASE_RESERVE,
      entryReserveLocked: ENTRY_RESERVE, estimatedFees: fees,
      claimFeeEstimate: claimOps * FEE_PER_OP,
      claimFeePayer: receiverMode === "address"
        ? "receiver, from their own account"
        : "receiver account, from the 2 XLM funding the sender sent",
      reclaimFeeEstimate: FEE_PER_OP,
      totalDebit: amountNumber + funding + ENTRY_RESERVE + fees,
      receiverGets: amountNumber + funding,
      receiverNetAfterClaimFee: amountNumber + funding - claimOps * FEE_PER_OP,
      sponsoredReservesImplemented: false
    };
  }
  function feeExplanation(receiverMode) {
    if (receiverMode === "address") return [
      "No account funding: the receiver already has a Stellar account.",
      "Entry reserve: 0.5 XLM locked from you while the orbit exists, released back to you when it is claimed or reclaimed.",
      "Network fee: about 0.00001 XLM for the creation transaction, paid by you.",
      "Claim fee: about 0.00001 XLM, paid by the receiver from their own account. The claim is not gasless.",
      "Reclaim fee: about 0.00001 XLM, paid by you if you reclaim after expiry.",
      "Sponsored reserves are the mainnet path so a sponsor can cover reserves instead. Not implemented in this testnet build."
    ];
    return [
      "Receiver account funding: 2 XLM into a fresh account. 1 XLM is the account minimum (2 base reserves of 0.5 XLM) and stays locked while that account exists. The other 1 XLM is a buffer.",
      "Entry reserve: 0.5 XLM (1 base reserve) locked from you while the claimable balance exists, released back to you when it is claimed or reclaimed.",
      "Network fees: about 0.00001 XLM per operation, 2 operations to create, paid by you.",
      "Claim fee: about 0.00002 XLM (claim plus key rotation), paid by the receiver account out of the 2 XLM funding above. The claim is not gasless, you pre funded it.",
      "Reclaim fee: about 0.00001 XLM, paid by you if you reclaim after expiry.",
      "Sponsored reserves are the mainnet path so a sponsor can cover the receiver account and entry reserves instead of gift funding. Not implemented in this testnet build."
    ];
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
     memo hash. The note itself is encrypted in the sender browser with
     AES-GCM (WebCrypto) under a fresh random 256 bit key. The ciphertext
     travels in the claim payload, which can be stored as metadata. The key
     travels only as the k parameter of the URL fragment, after the #.
     Browsers never send fragments to a server, this app never logs the key,
     never stores it, and the claim page loads no analytics. Without the
     key, or with a wrong or tampered key or ciphertext, decryption fails
     and the claim page shows an honest locked note. The money claim does
     not depend on the note key. */
  function commitmentInput(note, salt, receiverKey) {
    return String(note || "") + "|" + String(salt || "") + "|" + String(receiverKey || "");
  }
  function bytesToB64url(bytes) {
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    var b64 = (typeof Buffer !== "undefined") ? Buffer.from(bytes).toString("base64") : btoa(bin);
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlToBytes(text) {
    var b64 = String(text || "").replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(b64, "base64"));
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function subtleCrypto() {
    var c = (typeof globalThis !== "undefined" && globalThis.crypto) || null;
    if (!c || !c.subtle) throw new Error("WebCrypto is not available in this browser, so the note cannot be encrypted here.");
    return c;
  }
  /* Returns { enc: {v, alg, iv, ct}, key } where key is base64url and must
     only ever be placed in the URL fragment. Plaintext is JSON {note, salt}
     so the salt is encrypted too and the memo hash can be rechecked after
     decryption on the claim page. */
  function encryptNote(note, salt) {
    var c = subtleCrypto();
    var rawKey = c.getRandomValues(new Uint8Array(32));
    var iv = c.getRandomValues(new Uint8Array(12));
    var plain = new TextEncoder().encode(JSON.stringify({ note: String(note || ""), salt: String(salt || "") }));
    return c.subtle.importKey("raw", rawKey, { name: "AES-GCM" }, false, ["encrypt"])
      .then(function (key) { return c.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, plain); })
      .then(function (ct) {
        return {
          enc: { v: 1, alg: "AES-GCM", iv: bytesToB64url(iv), ct: bytesToB64url(new Uint8Array(ct)) },
          key: bytesToB64url(rawKey)
        };
      });
  }
  /* Resolves {note, salt}. Rejects on missing key, wrong key, or any
     tampering with iv or ciphertext, because AES-GCM authenticates. */
  function decryptNote(enc, keyB64url) {
    if (!enc || enc.alg !== "AES-GCM" || !enc.iv || !enc.ct)
      return Promise.reject(new Error("No encrypted note in this link."));
    if (!keyB64url)
      return Promise.reject(new Error("Note key missing from the link fragment."));
    var c;
    try { c = subtleCrypto(); } catch (e) { return Promise.reject(e); }
    var rawKey;
    try { rawKey = b64urlToBytes(keyB64url); } catch (e) { return Promise.reject(new Error("Note key is damaged.")); }
    if (rawKey.length !== 32) return Promise.reject(new Error("Note key is damaged."));
    return c.subtle.importKey("raw", rawKey, { name: "AES-GCM" }, false, ["decrypt"])
      .then(function (key) {
        return c.subtle.decrypt({ name: "AES-GCM", iv: b64urlToBytes(enc.iv) }, key, b64urlToBytes(enc.ct));
      })
      .then(function (plain) {
        var parsed = JSON.parse(new TextDecoder().decode(plain));
        if (!parsed || typeof parsed.note !== "string") throw new Error("Decrypted note is damaged.");
        return { note: parsed.note, salt: String(parsed.salt || "") };
      });
  }
  /* Claim link shape: #claim=<payload token>&k=<note key>. The payload
     token holds ciphertext, never plaintext note and never the note key.
     The k value exists only inside the fragment. */
  function buildClaimLink(baseUrl, payload, noteKey) {
    var link = String(baseUrl) + "#claim=" + encodeClaim(payload);
    if (noteKey) link += "&k=" + noteKey;
    return link;
  }
  function parseClaimFragment(hash) {
    var m = String(hash || "").match(/claim=([A-Za-z0-9_-]+)/);
    if (!m) return null;
    var k = String(hash || "").match(/[&#]k=([A-Za-z0-9_-]+)/);
    return { token: m[1], payload: decodeClaim(m[1]), noteKey: k ? k[1] : "" };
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
  /* Recovery kit: plain text the sender or receiver can print or save.
     It never contains a raw private key unless the user explicitly asks
     to include one, and then it carries a warning at the top and beside
     the key. The claim link itself is a bearer link and is labelled so. */
  function recoveryKitText(meta, options) {
    meta = meta || {}; options = options || {};
    var role = options.role === "receiver" ? "receiver" : "sender";
    var lines = [];
    lines.push("OrbitSend recovery kit (" + role + ")");
    lines.push("Scheduled irrevocable transfer on Stellar testnet. Testnet XLM only, play money.");
    lines.push("");
    if (options.includeSecret && options.secret) {
      lines.push("WARNING: you chose to include a raw private key in this file.");
      lines.push("Anyone who reads it controls the money. Store it offline, never send it by chat or email.");
      lines.push("");
    }
    lines.push("Receiver name: " + (meta.n || "not recorded"));
    lines.push("Amount: " + (meta.a || "?") + " XLM");
    lines.push("Purpose: " + (meta.category || "support"));
    lines.push("Claimable balance id: " + (meta.b || "not recorded"));
    lines.push("Opens (release): " + (meta.r ? new Date(meta.r * 1000).toISOString() + " (" + new Date(meta.r * 1000).toLocaleString() + " local)" : "immediately"));
    lines.push("Expires: " + (meta.e ? new Date(meta.e * 1000).toISOString() + " (" + new Date(meta.e * 1000).toLocaleString() + " local)" : "not recorded"));
    if (meta.from) lines.push("Sender address: " + meta.from);
    if (meta.to) lines.push("Receiver address: " + meta.to);
    if (meta.createTx) lines.push("Create transaction: " + explorerTx(meta.createTx));
    if (meta.b) lines.push("Verify balance on Horizon: " + horizonBalance(meta.b));
    lines.push("");
    if (options.claimLink) {
      lines.push("Claim link (bearer link, treat like cash):");
      lines.push(options.claimLink);
      lines.push("Anyone holding the full link can claim once it opens, until expiry. Keep it private.");
      lines.push("Copy the whole link including everything after the # sign. A shortened or");
      lines.push("truncated link loses the claim secret and the private note key.");
    } else {
      lines.push("No claim link in this kit. This copy was made from saved metadata, which");
      lines.push("never stores claim secrets. The original claim link is the only copy.");
    }
    lines.push("");
    lines.push("If the link is lost:");
    lines.push("The receiver cannot claim without it. Nobody can recover it, there is no");
    lines.push("OrbitSend server and no password reset. After expiry the sender reclaims");
    lines.push("the full amount with the sender wallet, then can send a fresh orbit.");
    lines.push("Back up the full link in two places before expiry, for example a printed");
    lines.push("copy of this kit plus a private note on your phone. Do not post it publicly.");
    lines.push("The private note key lives only in the link fragment (the k= part after #).");
    lines.push("If that part is lost, the note stays locked forever. The money claim itself");
    lines.push("still works with the claim part of the link.");
    lines.push("");
    lines.push("If the OrbitSend site is down:");
    lines.push("The money is on Stellar, not on the site. Check the balance at the Horizon");
    lines.push("link above or on stellar.expert. To claim without the site, decode the");
    lines.push("claim= token from the link (base64url JSON) on your own device, offline if");
    lines.push("you can, because it contains the receiver secret. Then submit a");
    lines.push("claimClaimableBalance operation for the balance id above, signed by that");
    lines.push("receiver key, with any Stellar wallet or SDK on testnet. To reclaim, the");
    lines.push("sender submits the same operation signed by the sender wallet, at or after");
    lines.push("expiry. Early claim and early reclaim are rejected by the network.");
    lines.push("A time lock cannot verify work delivery, identity, or anything off chain.");
    lines.push("It only enforces the dates above. This is not a will or estate tool.");
    if (options.includeSecret && options.secret) {
      lines.push("");
      lines.push("Raw private key (you explicitly asked to include it, keep offline):");
      lines.push(options.secret);
    } else {
      lines.push("");
      lines.push("No raw private key is printed in this kit by default.");
    }
    return lines.join("\n") + "\n";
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
    feeExplanation: feeExplanation,
    predicatePlan: predicatePlan, validateSend: validateSend,
    expiryFrom: expiryFrom, orbitState: orbitState, stateLabel: stateLabel,
    countdown: countdown, commitmentInput: commitmentInput,
    encryptNote: encryptNote, decryptNote: decryptNote,
    buildClaimLink: buildClaimLink, parseClaimFragment: parseClaimFragment,
    recoveryKitText: recoveryKitText,
    encodeClaim: encodeClaim, decodeClaim: decodeClaim,
    filterOrbits: filterOrbits, totalInOrbit: totalInOrbit,
    shortKey: shortKey, explorerTx: explorerTx,
    explorerAccount: explorerAccount, horizonBalance: horizonBalance
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.OrbitCore = api;
})(typeof window !== "undefined" ? window : globalThis);
