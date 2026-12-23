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
    /* Stellar amounts are integer stroops: 1 XLM is 10,000,000 stroops.
       Reject a finer amount instead of silently rounding it at the ledger
       boundary. The small epsilon only absorbs binary float noise. */
    if (Math.abs(amount * 10000000 - Math.round(amount * 10000000)) > 0.000001)
      return { ok: false, error: "Amount can have at most 7 decimal places, one stroop is the smallest unit." };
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
      noteMode: input.noteMode === "ecdh" ? "ecdh" : "link",
      receiverEcdhKey: String(input.receiverEcdhKey || "").trim(),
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
  /* Exact ledger boundary semantics. Stellar evaluates a before absolute
     time predicate against ledger close time, not the clock on this page.
     Receiver: NOT(before release) AND before expiry, so the first claimable
     ledger second is release itself and the last is expiry minus 1.
     Sender: NOT(before expiry), so reclaim starts at expiry itself. At the
     expiry second the receiver window is already closed. A release of 0
     means the receiver window is open from creation. */
  function ledgerBoundary(nowSeconds, releaseSeconds, expirySeconds) {
    var now = Math.floor(nowSeconds), release = Math.floor(releaseSeconds || 0), expiry = Math.floor(expirySeconds);
    var receiverCanClaim = (!release || now >= release) && now < expiry;
    var senderCanReclaim = now >= expiry;
    return {
      nowSeconds: now, releaseSeconds: release, expirySeconds: expiry,
      state: orbitState(now, expiry, false, release),
      receiverCanClaim: receiverCanClaim, senderCanReclaim: senderCanReclaim,
      secondsToRelease: release ? Math.max(0, release - now) : 0,
      secondsToExpiry: Math.max(0, expiry - now),
      boundary: now === release && release ? "release second" : now === expiry ? "expiry second" : now === expiry - 1 ? "last claim second" : release && now === release - 1 ? "last sealed second" : "inside window",
      clockSource: "Stellar ledger close time decides. This page clock is only a guide, so a claim sent in the boundary second can still be rejected if the ledger has not crossed it."
    };
  }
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
  /* Crypto specification, stated once here so the page, tests and README
     cannot drift apart. No additional authenticated data is used: binding
     to the receiver comes from the SHA-256 commitment, which the claim page
     rechecks after decryption. The note key is not derived from a password
     and there is no key escrow or reset. */
  var CRYPTO_SPEC = {
    version: 1, algorithm: "AES-GCM", keyBits: 256, keyBytes: 32,
    ivBytes: 12, tagBits: 128, tagBytes: 16, saltBytes: 16,
    plaintext: "JSON object with note and salt",
    commitment: "SHA-256(note|salt|receiver public key), hex, stored as memo hash",
    ciphertextLocation: "enc field of the claim payload, safe to store as metadata",
    keyLocation: "k parameter in the URL fragment only, after the # sign",
    additionalAuthenticatedData: "none",
    keyStorage: "never stored, logged, or sent to a server by this app",
    failureMode: "missing or wrong key, or tampered IV or ciphertext, fails AES-GCM authentication and shows a locked note. The money claim does not depend on the note key."
  };
  function sha256Hex(text) {
    var c = subtleCrypto();
    return c.subtle.digest("SHA-256", new TextEncoder().encode(String(text || "")))
      .then(function (digest) {
        return Array.from(new Uint8Array(digest)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      });
  }
  function verifyNoteCommitment(note, salt, receiverKey, expectedHex) {
    if (!expectedHex) return Promise.resolve(false);
    return sha256Hex(commitmentInput(note, salt, receiverKey)).then(function (hex) { return hex === String(expectedHex).toLowerCase(); });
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
  /* Recovery threat model. Each scenario is a demo row on the page and a
     test fixture here, so the copy a judge reads is the copy that is
     checked. The hard truth stays in every row: there is no OrbitSend
     server, no password reset, and no one who can reissue a lost link. */
  var RECOVERY_THREATS = [
    {
      id: "lost-link", title: "Claim link lost before expiry",
      trigger: "Receiver deletes the message or loses the phone holding the only copy.",
      whoCanAct: "Sender only, and only after expiry.",
      money: "Receiver cannot claim. At expiry the sender reclaims the full amount, then can send a fresh orbit.",
      note: "Note stays locked with the lost link. Nobody can read or reset it.",
      recovery: "Use the recovery kit to find the balance id and expiry, wait for expiry, reclaim, resend.",
      prevention: "Download the recovery kit at creation and keep the full link in two private places."
    },
    {
      id: "leaked-link", title: "Claim link leaked or forwarded",
      trigger: "Anyone else gets the full link, including a screenshot of its QR code.",
      whoCanAct: "Whoever holds the link first, once the orbit opens and before expiry. That includes the sender.",
      money: "First valid claim wins. The claimable balance is deleted, so a second claim finds nothing.",
      note: "The holder can also decrypt the private note if the k= part is included.",
      recovery: "No clawback before expiry, by design. If it has not opened yet, the sender still cannot pull it back early.",
      prevention: "Send privately, never post the link or QR publicly, and treat both like cash."
    },
    {
      id: "truncated-link", title: "Link copied without the fragment",
      trigger: "A chat app or copy action drops everything after the # sign, or only part of it.",
      whoCanAct: "Nobody with the truncated copy. The original full link still works.",
      money: "No claim from a damaged copy. Money stays in orbit until a full link claims or the sender reclaims after expiry.",
      note: "Missing k= means a locked note even if the claim part survived. The money claim can still work then.",
      recovery: "Ask the sender to resend the complete link and compare its length before opening.",
      prevention: "Copy in full, keep the recovery kit, and test that the claim page loads the right amount and expiry."
    },
    {
      id: "site-down", title: "OrbitSend site is down",
      trigger: "Static host outage, domain problem, or this page will not load.",
      whoCanAct: "Receiver or sender with any Stellar wallet or SDK, using the recovery kit instructions.",
      money: "Money is on Stellar testnet, not on the site. Claim or reclaim submits claimClaimableBalance directly.",
      note: "Decrypt locally with the fragment key. No server is needed and none ever had the key.",
      recovery: "Verify the balance id on Horizon, decode the claim token offline on your own device, submit on testnet.",
      prevention: "Keep the printed or downloaded recovery kit with balance id, dates and Horizon link."
    },
    {
      id: "sender-wallet-lost", title: "Sender wallet lost",
      trigger: "Sender loses the demo wallet session or the Freighter account that created the orbit.",
      whoCanAct: "Receiver can still claim with the link. Nobody can reclaim as the sender without that wallet.",
      money: "If the receiver claims, all is well. If nobody claims and the sender wallet is gone, the balance can stay unclaimed after expiry.",
      note: "Note is unaffected. It opens with the link key.",
      recovery: "Restore the sender wallet from its own backup. OrbitSend cannot restore it and never held it.",
      prevention: "Use a backed up wallet for anything that matters. The demo wallet is for testnet judging only."
    },
    {
      id: "receiver-device-lost-after-claim", title: "Receiver device lost after claiming",
      trigger: "Claim succeeded and the link key was retired, then the fresh device key was not saved.",
      whoCanAct: "Only whoever saved the fresh secret shown at claim time.",
      money: "Claimed XLM sits in the receiver account. The old link key has weight 0 and cannot move it.",
      note: "Note was already decrypted on that device. It is not stored by OrbitSend.",
      recovery: "Restore the fresh secret from the receiver backup. There is no OrbitSend reset.",
      prevention: "At claim time, save the fresh secret offline before closing the page, or claim straight to an address already backed up."
    },
    {
      id: "clock-boundary", title: "Claim sent in the boundary second",
      trigger: "Page clock says open, but the ledger close time has not crossed release or expiry yet.",
      whoCanAct: "The network decides. Early claim and early reclaim return op_cannot_claim.",
      money: "No money moves on a rejected attempt. Retry after the boundary and the same claim can succeed.",
      note: "Note decryption is local and unaffected by ledger time.",
      recovery: "Wait a few seconds, check Track on Horizon, then retry. A rejection at the boundary is the lock working.",
      prevention: "Do not race the exact second for rent or fees. Leave a margin after release and before expiry."
    }
  ];
  function recoveryThreat(id) {
    return RECOVERY_THREATS.filter(function (t) { return t.id === id; })[0] || RECOVERY_THREATS[0];
  }
  /* Unlock notification, prepared locally. This build has no server and no
     push service, so nothing is sent and no email or phone number is
     collected. The prepared artefact is a calendar file plus copyable text.
     It deliberately excludes the claim link and every secret: a calendar
     invite is often synced or shared, a bearer link must not ride along. */
  function icsEscape(text) {
    return String(text || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  }
  function icsDate(seconds) {
    return new Date(seconds * 1000).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  }
  function unlockReminder(meta, options) {
    meta = meta || {}; options = options || {};
    var release = Math.floor(meta.r || 0), expiry = Math.floor(meta.e || 0);
    var at = release || Math.floor(options.nowSeconds || Date.now() / 1000);
    var role = options.role === "sender" ? "sender" : "receiver";
    var title = "OrbitSend unlock: " + (meta.a || "?") + " XLM for " + (meta.n || "receiver");
    var body = (release ? "This orbit opens now on Stellar testnet. " : "This orbit is already open on Stellar testnet. ") +
      "Open your private claim link to claim before expiry" + (expiry ? " (" + new Date(expiry * 1000).toISOString() + ")" : "") +
      ". The claim link is not in this reminder on purpose. Keep it private, like cash. " +
      (role === "sender" ? "If nobody claims, you can reclaim after expiry." : "If you lost the link, ask the sender to reclaim after expiry and resend.");
    var uid = "orbitsend-" + String(meta.b || "orbit").replace(/[^A-Za-z0-9]/g, "").slice(0, 40) + "-" + at + "@orbitsend.local";
    var lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//OrbitSend//Unlock reminder//EN",
      "BEGIN:VEVENT", "UID:" + uid,
      "DTSTAMP:" + icsDate(Math.floor(options.nowSeconds || Date.now() / 1000)),
      "DTSTART:" + icsDate(at), "DTEND:" + icsDate(at + 900),
      "SUMMARY:" + icsEscape(title), "DESCRIPTION:" + icsEscape(body),
      "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", "DESCRIPTION:" + icsEscape(title), "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"
    ];
    return {
      prepared: true, sent: false, channel: "calendar file plus copyable text, prepared on this device",
      title: title, body: body, at: at, expiryAt: expiry,
      text: title + "\n" + body + "\nOpens: " + new Date(at * 1000).toISOString() + (expiry ? "\nExpires: " + new Date(expiry * 1000).toISOString() : ""),
      ics: lines.join("\r\n") + "\r\n",
      containsClaimLink: false, containsSecret: false
    };
  }
  /* SAC proof scope, stated honestly. A Stellar Asset Contract is the
     Soroban contract interface for a classic Stellar asset. This build
     does not deploy or call one. It uses a classic claimable balance of
     native XLM on testnet, proved by Horizon records and transaction
     hashes. There is no SAC contract id, no Soroban contract, no USDC and
     no mainnet deployment to point at, and the page must not imply one. */
  var PROOF_SCOPE = {
    network: "Stellar testnet", asset: "native XLM",
    primitive: "classic claimable balance with claim predicates",
    sacImplemented: false, sacContractId: null,
    sorobanContractImplemented: false, sorobanContractId: null,
    usdcImplemented: false, mainnetImplemented: false,
    proof: "Horizon claimable_balances record plus create, claim and reclaim transaction hashes on stellar.expert testnet",
    sacNote: "SAC is the Soroban wrapper interface for classic assets. OrbitSend v1 needs no contract call, so no SAC is deployed or invoked. A future Soroban version would publish its contract id and invocation hashes before claiming SAC proof."
  };
  function proofScope() { return Object.assign({}, PROOF_SCOPE); }

  /* Dual predicate proof, documented from the verified testnet runs.
     One claimable balance, two claimants, two predicates. The receiver
     branch and the sender reclaim branch are each proved by a landed
     transaction hash, and each early attempt is proved by a network
     rejection. A rejected transaction is not included in a ledger, so
     there is no hash for it and none is invented here. Judge mode and
     npm run demo:testnet repeat both rejections live. */
  var DUAL_PREDICATE_PROOF = {
    network: "Stellar testnet",
    receiverPredicate: "AND(NOT(before release), before expiry)",
    senderPredicate: "NOT(before expiry)",
    plainEnglish: "Receiver can claim at or after release and before expiry. Sender can reclaim only at or after expiry. Before those moments the network itself rejects the claim, OrbitSend cannot override it.",
    rows: [
      { moment: "Before release", receiver: "rejected, op_cannot_claim", sender: "rejected, op_cannot_claim", hash: null,
        proof: "Sealed judge run: early claim and early reclaim both rejected by the network. No hash exists for a rejected transaction." },
      { moment: "At or after release, before expiry", receiver: "allowed", sender: "rejected, op_cannot_claim",
        hash: "c06d63272752ec0eff21a13942b82e9fc973c88e872b96bff1a88394618aaf08",
        proof: "Receiver claimed after opening and the link key was retired in the same transaction. Receiver balance 26.99997 XLM." },
      { moment: "At or after expiry, nobody claimed", receiver: "closed", sender: "allowed, reclaim",
        hash: "dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123",
        proof: "Sender reclaim branch landed: second orbit, 5 XLM, returned to the sender by the NOT(before expiry) predicate." },
      { moment: "At or after expiry, second run", receiver: "closed", sender: "allowed, reclaim",
        hash: "f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2",
        proof: "Arena review proof run repeated the sender reclaim after expiry, so the branch is proved twice on testnet." }
    ],
    hashes: {
      sealedCreate: "48e66e00bf51e952163a8778415b414fb71ada7bd6e5f5df9df4b66bc30c775d",
      claimAfterRelease: "c06d63272752ec0eff21a13942b82e9fc973c88e872b96bff1a88394618aaf08",
      senderReclaimAfterExpiry: "dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123",
      arenaCreate: "40161636e629bea4be8b01a02569fa6c835718b651507fc6ccb8ac764cf89e4b",
      arenaClaimAfterRelease: "3556ff34c9572793e20d04740a49c0f915a6a4ffffbf0b24dd38e949a2003572",
      arenaSenderReclaimAfterExpiry: "f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2",
      firstCreate: "48f62195eb15b4e3f6c5cedc6158d1b40f079b2081685b4b7cbf5b1bd444c2d9",
      firstClaim: "ea612cff4a38e3f338f3d5ce03f0475b036a800e5792333740ce73a11163d15a"
    },
    rejected: {
      earlyClaim: "op_cannot_claim", earlyReclaim: "op_cannot_claim", hash: null,
      whyNoHash: "Stellar does not include a rejected transaction in a ledger, so there is no transaction hash to link. The rejection is repeatable live in Judge mode."
    },
    repeat: "npm run demo:testnet, or press Judge mode on the page. Both create a sealed orbit, attempt early claim and early reclaim, claim at opening, then reclaim an unclaimed orbit after expiry."
  };
  function dualPredicateProof() { return JSON.parse(JSON.stringify(DUAL_PREDICATE_PROOF)); }

  /* ECDH note option, implemented as an alternative to the link key.
     The receiver first makes a P-256 key pair on their own device and
     shares only the public key. The sender makes a fresh ephemeral
     P-256 pair per note, runs ECDH, feeds the shared secret through
     HKDF-SHA256, and AES-GCM encrypts the same JSON note plus salt.
     The link then carries ciphertext plus the ephemeral public key,
     and no note key in the fragment at all. Honest limits: this is
     P-256 through WebCrypto, not X25519. It does not reuse the Stellar
     ed25519 secret, that conversion is not implemented. The sender
     still knows the note they wrote. A leaked link alone no longer
     reveals the note, but the link is still a bearer link for the
     money. A lost receiver private key locks the note forever. The
     money claim never depends on the note. */
  var ECDH_SPEC = {
    version: 2, implemented: true, isDefault: false,
    algorithm: "ECDH-P256+HKDF-SHA256+AES-GCM",
    curve: "P-256", x25519Implemented: false, stellarEd25519Reuse: false,
    publicKeyBytes: 65, publicKeyFormat: "uncompressed P-256 point, base64url, shared by the receiver before sending",
    privateKeyFormat: "JWK JSON, kept by the receiver offline, pasted at claim time, never stored or sent by this app",
    ephemeralPerNote: true, hkdf: "HKDF-SHA256, 16 byte random salt stored in the payload, info OrbitSend ECDH note v2",
    ivBytes: 12, tagBits: 128,
    noteKeyInFragment: false,
    linkLeakRevealsNote: false, linkLeakRevealsMoney: true,
    senderKnowsNote: true,
    lostPrivateKey: "note stays locked forever, there is no reset. The money claim still works.",
    compromiseNote: "Ephemeral sender keys protect past notes if a sender device leaks later. If the receiver private key leaks, every note sent to that public key can be opened."
  };
  function isEcdhNote(enc) { return !!(enc && enc.alg === ECDH_SPEC.algorithm && enc.epk && enc.salt && enc.iv && enc.ct); }
  function generateEcdhNoteKeyPair() {
    var c = subtleCrypto();
    return c.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])
      .then(function (pair) {
        return Promise.all([
          c.subtle.exportKey("raw", pair.publicKey),
          c.subtle.exportKey("jwk", pair.privateKey)
        ]).then(function (parts) {
          return {
            publicKey: bytesToB64url(new Uint8Array(parts[0])),
            privateKeyJwk: JSON.stringify(parts[1]),
            curve: "P-256"
          };
        });
      });
  }
  function importEcdhPublic(publicKeyB64url) {
    var c = subtleCrypto();
    var raw;
    try { raw = b64urlToBytes(String(publicKeyB64url || "").trim()); }
    catch (e) { return Promise.reject(new Error("That ECDH public key is damaged.")); }
    if (raw.length !== 65 || raw[0] !== 4)
      return Promise.reject(new Error("That is not a P-256 ECDH public key. Ask the receiver to share the public key from OrbitSend, in full."));
    return c.subtle.importKey("raw", raw, { name: "ECDH", namedCurve: "P-256" }, false, []);
  }
  function ecdhAesKey(sharedBits, saltBytes) {
    var c = subtleCrypto();
    return c.subtle.importKey("raw", sharedBits, "HKDF", false, ["deriveKey"])
      .then(function (hkdfKey) {
        return c.subtle.deriveKey(
          { name: "HKDF", hash: "SHA-256", salt: saltBytes, info: new TextEncoder().encode("OrbitSend ECDH note v2") },
          hkdfKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      });
  }
  function encryptNoteEcdh(note, salt, receiverPublicKeyB64url) {
    var c = subtleCrypto();
    var iv = c.getRandomValues(new Uint8Array(12));
    var hkdfSalt = c.getRandomValues(new Uint8Array(16));
    var plain = new TextEncoder().encode(JSON.stringify({ note: String(note || ""), salt: String(salt || "") }));
    return Promise.all([
      importEcdhPublic(receiverPublicKeyB64url),
      c.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])
    ]).then(function (parts) {
      var receiverPublic = parts[0], ephemeral = parts[1];
      return c.subtle.deriveBits({ name: "ECDH", public: receiverPublic }, ephemeral.privateKey, 256)
        .then(function (shared) { return ecdhAesKey(shared, hkdfSalt); })
        .then(function (aesKey) { return c.subtle.encrypt({ name: "AES-GCM", iv: iv }, aesKey, plain); })
        .then(function (ct) {
          return c.subtle.exportKey("raw", ephemeral.publicKey).then(function (epkRaw) {
            return { enc: {
              v: 2, alg: ECDH_SPEC.algorithm,
              epk: bytesToB64url(new Uint8Array(epkRaw)),
              salt: bytesToB64url(hkdfSalt), iv: bytesToB64url(iv),
              ct: bytesToB64url(new Uint8Array(ct))
            } };
          });
        });
    });
  }
  function decryptNoteEcdh(enc, privateKeyJwk) {
    if (!isEcdhNote(enc)) return Promise.reject(new Error("No ECDH encrypted note in this link."));
    if (!privateKeyJwk) return Promise.reject(new Error("Paste your ECDH private key to open this note. It stays on this device."));
    var c;
    try { c = subtleCrypto(); } catch (e) { return Promise.reject(e); }
    var jwk = privateKeyJwk;
    if (typeof jwk === "string") {
      try { jwk = JSON.parse(jwk.trim()); }
      catch (e) { return Promise.reject(new Error("That ECDH private key is damaged. Paste the full JWK text you saved.")); }
    }
    return c.subtle.importKey("jwk", jwk, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"])
      .then(function (privateKey) {
        return importEcdhPublic(enc.epk).then(function (ephemeralPublic) {
          return c.subtle.deriveBits({ name: "ECDH", public: ephemeralPublic }, privateKey, 256);
        });
      })
      .then(function (shared) { return ecdhAesKey(shared, b64urlToBytes(enc.salt)); })
      .then(function (aesKey) {
        return c.subtle.decrypt({ name: "AES-GCM", iv: b64urlToBytes(enc.iv) }, aesKey, b64urlToBytes(enc.ct));
      })
      .then(function (plain) {
        var parsed = JSON.parse(new TextDecoder().decode(plain));
        if (!parsed || typeof parsed.note !== "string") throw new Error("Decrypted note is damaged.");
        return { note: parsed.note, salt: String(parsed.salt || "") };
      });
  }

  /* Sponsored reserves, explanation and proof standard. This build does
     not submit sponsored operations, so there is no sponsored
     transaction hash and none is claimed. What exists today is the
     exact reserve maths in costBreakdown. What sponsored reserves
     would change, and what proof a judge should demand before anyone
     claims it, is stated here once so page, tests and README agree. */
  function sponsoredReservesProof(amountNumber, receiverMode) {
    var cost = costBreakdown(amountNumber, receiverMode);
    var sponsorLocks = receiverMode === "address" ? ENTRY_RESERVE : 2 * BASE_RESERVE + ENTRY_RESERVE;
    var sponsoredOps = receiverMode === "address" ? 3 : 4;
    return {
      implemented: false, network: "Stellar testnet", sponsoredTxHash: null,
      current: {
        receiverGiftFunding: cost.receiverFunding,
        accountMinimumLocked: cost.accountMinimum,
        entryReserveLockedFromSender: cost.entryReserveLocked,
        totalDebitNow: cost.totalDebit,
        claimFeeEstimate: cost.claimFeeEstimate,
        claimFeePayer: cost.claimFeePayer,
        claimIsGasless: false
      },
      sponsoredPath: {
        operations: ["beginSponsoringFutureReserves", receiverMode === "address" ? "createClaimableBalance, sponsored" : "createAccount plus createClaimableBalance, sponsored", "endSponsoringFutureReserves"],
        sponsorLocksXlm: sponsorLocks,
        receiverGiftFunding: 0,
        senderDebitEstimate: amountNumber + sponsoredOps * FEE_PER_OP,
        reservesReleased: "Account and entry reserves return to the sponsor when the balance is claimed or reclaimed and the sponsored entries close.",
        claimFeeNote: "Sponsored reserves cover reserves, not network fees. A gasless claim would also need a fee bump transaction from a sponsor, which is separate and also not implemented here."
      },
      proofRequired: [
        "A testnet transaction hash whose operations include beginSponsoringFutureReserves and endSponsoringFutureReserves around the sponsored creation.",
        "A Horizon account record for the receiver showing the sponsored reserves, with no 2 XLM gift funding payment.",
        "A claim or reclaim hash after which the sponsor reserve liability is released.",
        "Until those hashes exist and can be opened, sponsored reserves stay a documented mainnet path, not a feature."
      ],
      risks: [
        "The sponsor locks real XLM for every orbit until claim or reclaim, so a sponsor needs a reserve budget and abuse limits.",
        "Sponsorship can be revoked by the sponsor under Stellar rules, which can leave an account below its minimum if it holds nothing else.",
        "On mainnet a sponsor is a business with costs. OrbitSend would need a flat fee after claim completion is validated, stated before sending."
      ],
      explanation: feeExplanation(receiverMode)
    };
  }

  /* Blinded notification, prepared locally, no secrets and no details.
     The plain unlock reminder names the amount and receiver, which is
     handy on a private calendar and too revealing on a shared or synced
     one. The blinded version carries only a generic title, the opening
     and expiry times, and a one way tag derived from the balance id.
     No amount, no name, no balance id, no addresses, no category, no
     note, no claim link, no secret. Still prepared on this device and
     sent by nobody: there is no server and no push service here. The
     calendar provider can still see the generic text and the times,
     and anyone who already knows the balance id could match the tag,
     so blinded means detail free, not anonymous. */
  function blindedNotification(meta, options) {
    meta = meta || {}; options = options || {};
    var release = Math.floor(meta.r || 0), expiry = Math.floor(meta.e || 0);
    var at = release || Math.floor(options.nowSeconds || Date.now() / 1000);
    var role = options.role === "sender" ? "sender" : "receiver";
    return sha256Hex("orbitsend-blinded|" + String(meta.b || "")).then(function (digest) {
      var tag = digest.slice(0, 12);
      var title = "OrbitSend reminder";
      var body = "A scheduled transfer you are expecting reaches its opening time on Stellar testnet. " +
        "Open your private claim link, kept separately, and claim before the expiry time in this reminder. " +
        "This reminder is blinded on purpose: no amount, no name, no balance id and no claim link inside. " +
        (role === "sender" ? "If nobody claims, the sender can reclaim after expiry." : "If you lost the link, ask the sender to reclaim after expiry and resend.");
      var lines = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//OrbitSend//Blinded reminder//EN",
        "BEGIN:VEVENT", "UID:orbitsend-blinded-" + tag + "-" + at + "@orbitsend.local",
        "DTSTAMP:" + icsDate(Math.floor(options.nowSeconds || Date.now() / 1000)),
        "DTSTART:" + icsDate(at), "DTEND:" + icsDate(at + 900),
        "SUMMARY:" + icsEscape(title), "DESCRIPTION:" + icsEscape(body),
        "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", "DESCRIPTION:" + icsEscape(title), "END:VALARM",
        "END:VEVENT", "END:VCALENDAR"
      ];
      return {
        prepared: true, sent: false, blinded: true,
        channel: "blinded calendar file plus copyable text, prepared on this device",
        tag: tag, title: title, body: body, at: at, expiryAt: expiry,
        text: title + "\n" + body + "\nOpens: " + new Date(at * 1000).toISOString() +
          (expiry ? "\nExpires: " + new Date(expiry * 1000).toISOString() : "") + "\nTag: " + tag,
        ics: lines.join("\r\n") + "\r\n",
        containsAmount: false, containsName: false, containsBalanceId: false,
        containsClaimLink: false, containsSecret: false, containsNote: false,
        tagNote: "Tag is the first 12 hex characters of SHA-256(orbitsend-blinded|balance id). It cannot be reversed to the balance id, but someone who already knows the balance id could match it.",
        providerSees: "Generic title, generic body, opening and expiry times, and the tag. Nothing else."
      };
    });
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
    lines.push("Unlock reminder: prepare the calendar file from OrbitSend before you close");
    lines.push("the tab. It is made on your device, nothing is sent, and it deliberately");
    lines.push("does not contain the claim link or any secret. The blinded reminder goes");
    lines.push("further: no amount, no name and no balance id, for shared calendars.");
    if (meta.enc && meta.enc.alg && meta.enc.alg.indexOf("ECDH") === 0) {
      lines.push("This note uses the ECDH option. It opens only with the receiver ECDH");
      lines.push("private key, kept offline by the receiver. This kit does not contain it.");
      lines.push("Lose that private key and the note stays locked. The money claim works.");
    }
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
    ledgerBoundary: ledgerBoundary,
    countdown: countdown, commitmentInput: commitmentInput,
    CRYPTO_SPEC: CRYPTO_SPEC, sha256Hex: sha256Hex,
    verifyNoteCommitment: verifyNoteCommitment,
    encryptNote: encryptNote, decryptNote: decryptNote,
    buildClaimLink: buildClaimLink, parseClaimFragment: parseClaimFragment,
    RECOVERY_THREATS: RECOVERY_THREATS, recoveryThreat: recoveryThreat,
    unlockReminder: unlockReminder, PROOF_SCOPE: PROOF_SCOPE, proofScope: proofScope,
    DUAL_PREDICATE_PROOF: DUAL_PREDICATE_PROOF, dualPredicateProof: dualPredicateProof,
    ECDH_SPEC: ECDH_SPEC, isEcdhNote: isEcdhNote,
    generateEcdhNoteKeyPair: generateEcdhNoteKeyPair,
    encryptNoteEcdh: encryptNoteEcdh, decryptNoteEcdh: decryptNoteEcdh,
    sponsoredReservesProof: sponsoredReservesProof,
    blindedNotification: blindedNotification,
    recoveryKitText: recoveryKitText,
    encodeClaim: encodeClaim, decodeClaim: decodeClaim,
    filterOrbits: filterOrbits, totalInOrbit: totalInOrbit,
    shortKey: shortKey, explorerTx: explorerTx,
    explorerAccount: explorerAccount, horizonBalance: horizonBalance
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.OrbitCore = api;
})(typeof window !== "undefined" ? window : globalThis);
