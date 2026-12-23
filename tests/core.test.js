const assert = require("assert");
const fs = require("fs");
const path = require("path");
const C = require("../core.js");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok", name); };

t("valid send normalises amount", () => {
  const v = C.validateSend({ name: "Mama", amount: "25.5000000", windowId: "week" });
  assert.equal(v.ok, true); assert.equal(v.amount, "25.5"); assert.equal(v.window.seconds, 604800);
});
t("rejects short name", () => assert.equal(C.validateSend({ name: "M", amount: 5, windowId: "day" }).ok, false));
t("rejects below minimum", () => assert.equal(C.validateSend({ name: "Mama", amount: 0.5, windowId: "day" }).ok, false));
t("rejects above demo cap", () => assert.equal(C.validateSend({ name: "Mama", amount: 1001, windowId: "day" }).ok, false));
t("rejects unknown window", () => assert.equal(C.validateSend({ name: "Mama", amount: 5, windowId: "year" }).ok, false));
t("expiry adds window", () => assert.equal(C.expiryFrom(1000.9, C.WINDOWS.find(w=>w.id==="demo")), 1600));
t("orbit states", () => {
  assert.equal(C.orbitState(10, 20, false), "orbiting");
  assert.equal(C.orbitState(20, 20, false), "reclaimable");
  assert.equal(C.orbitState(30, 20, true), "landed");
});
t("countdown formats", () => {
  assert.match(C.countdown(0, 90061), /1d 1h/);
  assert.match(C.countdown(0, 125), /2m 5s/);
  assert.equal(C.countdown(100, 50), "0s left to claim");
});
t("claim link round trip with unicode name", () => {
  const p = { b: "abc", s: "SSECRET", n: "Mama Ìbàdàn", a: "25.0", e: 123 };
  assert.deepEqual(C.decodeClaim(C.encodeClaim(p)), p);
});
t("damaged claim link returns null", () => {
  assert.equal(C.decodeClaim("not-a-link!!!"), null);
  assert.equal(C.decodeClaim(C.encodeClaim({ x: 1 })), null);
});
t("short key and explorer links", () => {
  assert.equal(C.shortKey("GABCDEFGHIJKLMNOP"), "GABCDE...KLMNOP");
  assert.match(C.explorerTx("deadbeef"), /stellar\.expert\/explorer\/testnet\/tx\/deadbeef/);
});
t("header keeps small hamburger far right and bare theme icon", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.match(css, /\.top-right\{[^}]*margin-left:auto/);
  assert.match(css, /\.burger\{display:grid;place-items:center;width:36px;height:36px/);
  assert.match(css, /\.theme-btn\{background:none;border:none/);
  assert.ok(html.indexOf('id="themeBtn"') < html.indexOf('id="burger"'), "hamburger sits after theme toggle, far right");
  assert.match(html, /Real scannable QR code/); assert.match(html, /vendor\/qrcode\.js/);
  assert.match(html, /48f62195eb15b4e3f6c5cedc6158d1b40f079b2081685b4b7cbf5b1bd444c2d9/);
  assert.match(html, /ea612cff4a38e3f338f3d5ce03f0475b036a800e5792333740ce73a11163d15a/);
});
t("dark orbit identity, no green", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.match(html, /data-theme="dark"/);
  assert.match(css, /--bg:#05050a/);
  assert.doesNotMatch(css + html + app, /#0a7a44|#2fbf71|#073b27/i);
  assert.match(html, /id="typingPhrase"/);
});
t("time capsule must open before expiry", () => {
  assert.equal(C.validateSend({name:"Mama",amount:5,windowId:"demo",releaseId:"tomorrow"}).ok,false);
  const v=C.validateSend({name:"Mama",amount:5,windowId:"week",releaseId:"tomorrow",note:"Happy birthday"});
  assert.equal(v.ok,true); assert.equal(v.release.seconds,86400); assert.equal(v.note,"Happy birthday");
});
t("sealed state and predicate plan", () => {
  assert.equal(C.orbitState(10,100,false,50),"sealed");
  assert.equal(C.orbitState(60,100,false,50),"orbiting");
  assert.match(C.predicatePlan(50,100).receiver,/AND\(NOT/);
});
t("time capsule UI wired", () => {
  const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
  const app=fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8");
  assert.match(html,/id="releaseId"/); assert.match(html,/id="sealedNote"/);
  assert.match(app,/predicateAnd/); assert.match(app,/Memo\.hash/);
});
t("presets cover vesting savings milestone birthday rent school", () => {
  const ids = C.PRESETS.map(p => p.id);
  ["vesting","savings","milestone","birthday","rent","school","support"].forEach(id => assert.ok(ids.includes(id), id));
  const labels = C.PRESETS.map(p => p.label).join(" ");
  assert.match(labels, /Micro vesting/); assert.match(labels, /Savings lock/); assert.match(labels, /Milestone payout/);
});
t("cost breakdown shows full debit", () => {
  const c = C.costBreakdown(25, "link");
  assert.equal(c.receiverFunding, 2); assert.equal(c.entryReserveLocked, 0.5);
  assert.ok(Math.abs(c.totalDebit - 27.50002) < 1e-9);
  assert.equal(C.costBreakdown(25, "address").receiverFunding, 0);
});
t("address mode validation", () => {
  const addr = "G" + "A".repeat(55);
  assert.equal(C.isStellarAddress(addr), true);
  assert.equal(C.validateSend({name:"Mama",amount:5,windowId:"week",receiverMode:"address",receiverAddress:addr}).ok, true);
  assert.equal(C.validateSend({name:"Mama",amount:5,windowId:"week",receiverMode:"address",receiverAddress:"nope"}).ok, false);
});
t("custom release and expiry dates", () => {
  const now = 1000000;
  const v = C.validateSend({name:"Mama",amount:5,releaseAt:now+3600,expiryAt:now+86400,nowSeconds:now});
  assert.equal(v.ok, true); assert.equal(v.releaseAt, now+3600); assert.equal(v.expiryAt, now+86400);
  assert.equal(C.validateSend({name:"Mama",amount:5,releaseAt:now+90000,expiryAt:now+86400,nowSeconds:now}).ok, false);
  assert.equal(C.validateSend({name:"Mama",amount:5,expiryAt:now+30,nowSeconds:now}).ok, false);
});
t("judge window and lock", () => {
  const v = C.validateSend({name:"Judge",amount:25,windowId:"judge",releaseId:"judge"});
  assert.equal(v.ok, true); assert.equal(v.window.seconds, 300); assert.equal(v.release.seconds, 120);
});
t("commitment input binds note salt receiver", () => {
  assert.equal(C.commitmentInput("hi","salt","GABC"), "hi|salt|GABC");
});
t("address mode claim payload round trip", () => {
  const p = { b: "abc", to: "G" + "B".repeat(55), e: 123, a: "5.0" };
  assert.deepEqual(C.decodeClaim(C.encodeClaim(p)), p);
  assert.equal(C.decodeClaim(C.encodeClaim({ b: "x", e: 1 })), null);
});
t("my orbits filter and total", () => {
  const orbits = [
    {n:"Mama",category:"birthday",b:"1",a:"25",e:2000,r:1500,createTx:"h1"},
    {n:"Landlord",category:"rent",b:"2",a:"100",e:900,r:0,createTx:"h2"},
    {n:"Done",category:"support",b:"3",a:"10",e:3000,r:0,createTx:"h3",finalState:"landed"}
  ];
  assert.equal(C.filterOrbits(orbits,"mama","all",1000).length, 1);
  assert.equal(C.filterOrbits(orbits,"","sealed",1000).length, 1);
  assert.equal(C.filterOrbits(orbits,"","reclaimable",1000).length, 1);
  assert.equal(C.totalInOrbit(orbits,1000), 25);
});
t("master prompt UI wired", () => {
  const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
  const app=fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8");
  ["judgeBtn","orbitList","trackBtn","presets","reviewBox","ackRisk","freighterBtn","whatsLink","claimDest","newKeyBox"].forEach(id =>
    assert.ok(html.includes('id="'+id+'"'), id));
  assert.match(app, /createAccount/);
  assert.match(app, /masterWeight: 0/);
  assert.match(app, /signTransaction/);
  assert.match(html, /Send now\. <span class="hl">Arrive when it matters\.<\/span>/);
  assert.doesNotMatch(html, /not a scannable QR/);
});
t("fee breakdown is honest about claim fee and sponsored reserves", () => {
  const link = C.costBreakdown(25, "link");
  assert.equal(link.accountMinimum, 1);
  assert.ok(Math.abs(link.claimFeeEstimate - 0.00002) < 1e-12);
  assert.match(link.claimFeePayer, /receiver account/);
  assert.ok(Math.abs(link.receiverNetAfterClaimFee - 26.99998) < 1e-9);
  assert.equal(link.sponsoredReservesImplemented, false);
  const addr = C.costBreakdown(25, "address");
  assert.ok(Math.abs(addr.claimFeeEstimate - 0.00001) < 1e-12);
  const text = C.feeExplanation("link").join(" ");
  assert.match(text, /not gasless/); assert.match(text, /Sponsored reserves/);
  assert.match(text, /Not implemented/); assert.match(text, /0\.5 XLM/);
  assert.match(C.feeExplanation("address").join(" "), /not gasless/);
});
t("positioning copy is scheduled irrevocable transfer, no estate claims", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.match(html, /scheduled irrevocable transfer/i);
  assert.match(html, /Micro vesting/); assert.match(html, /savings locks/i); assert.match(html, /milestone payouts/i);
  assert.match(html, /not a will, inheritance or estate tool/i);
  assert.match(html, /cannot verify delivery of work/i);
  assert.doesNotMatch(html, /inheritance plan|estate planning|pass on your wealth/i);
});
t("recovery kit contents and no secret by default", () => {
  const meta = { n: "Mama", a: "25", b: "0000abc", e: 1893456000, r: 1893370000, category: "vesting", from: "GSENDER", createTx: "deadbeef" };
  const kit = C.recoveryKitText(meta, { role: "sender", claimLink: "https://example.test/#claim=tok&k=key" });
  assert.match(kit, /0000abc/); assert.match(kit, /bearer link/);
  assert.match(kit, /stellar\.expert\/explorer\/testnet\/tx\/deadbeef/);
  assert.match(kit, /horizon-testnet\.stellar\.org\/claimable_balances\/0000abc/);
  assert.match(kit, /If the link is lost/); assert.match(kit, /sender reclaims/);
  assert.match(kit, /If the OrbitSend site is down/); assert.match(kit, /claimClaimableBalance/);
  assert.match(kit, /No raw private key is printed/);
  assert.doesNotMatch(kit, /SSECRETKEY/);
  const withSecret = C.recoveryKitText(meta, { role: "receiver", claimLink: "https://example.test/#claim=tok", includeSecret: true, secret: "SSECRETKEY" });
  assert.match(withSecret, /WARNING: you chose to include a raw private key/);
  assert.match(withSecret, /SSECRETKEY/);
  const noLink = C.recoveryKitText(meta, { role: "sender" });
  assert.match(noLink, /No claim link in this kit/);
});
t("note key only in fragment, no analytics, kit UI wired", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.doesNotMatch(html + app, /gtag|googletagmanager|plausible|mixpanel|segment\.io|analytics\.js/i);
  assert.match(app, /encryptNote/); assert.match(app, /decryptNote/);
  assert.match(app, /buildClaimLink/); assert.match(app, /parseClaimFragment/);
  assert.doesNotMatch(app, /localStorage\.setItem\([^)]*(noteKey|sealed\.key)/);
  assert.doesNotMatch(app, /console\.(log|info|warn|error)\([^)]*(noteKey|sealed\.key|currentNoteKey)/);
  assert.doesNotMatch(app, /note: v\.note, salt/);
  ["claimNote","senderKitBtn","senderKitPrint","receiverKitBtn","receiverKitPrint","kitIncludeSecret","claimKitIncludeSecret"].forEach(id =>
    assert.ok(html.includes('id="' + id + '"'), id));
  assert.match(html, /not gasless/); assert.match(html, /Sponsored reserves are the mainnet path/);
  assert.match(html, /Private note is locked|locked note|note stays locked/);
});
t("claim link fragment carries ciphertext payload plus separate key", () => {
  const payload = { b: "abc", s: "SSECRET", a: "25", e: 123, enc: { v: 1, alg: "AES-GCM", iv: "iviv", ct: "ctct" }, hash: "ff" };
  const link = C.buildClaimLink("https://example.test/", payload, "NOTEKEY123");
  assert.match(link, /#claim=[A-Za-z0-9_-]+&k=NOTEKEY123$/);
  const parsed = C.parseClaimFragment(link.slice(link.indexOf("#")));
  assert.equal(parsed.noteKey, "NOTEKEY123");
  assert.deepEqual(parsed.payload, payload);
  assert.equal(C.parseClaimFragment("#claim=" + C.encodeClaim(payload)).noteKey, "");
  assert.equal(C.parseClaimFragment("#send"), null);
});

t("ledger boundary exact release and expiry seconds", () => {
  const at = s => C.ledgerBoundary(s, 100, 200);
  assert.deepEqual([at(99).receiverCanClaim, at(99).senderCanReclaim, at(99).state], [false, false, "sealed"]);
  assert.deepEqual([at(100).receiverCanClaim, at(100).senderCanReclaim, at(100).boundary], [true, false, "release second"]);
  assert.deepEqual([at(199).receiverCanClaim, at(199).senderCanReclaim, at(199).boundary], [true, false, "last claim second"]);
  assert.deepEqual([at(200).receiverCanClaim, at(200).senderCanReclaim, at(200).state], [false, true, "reclaimable"]);
  assert.equal(at(201).receiverCanClaim, false);
  assert.match(at(100).clockSource, /ledger close time/);
  const open = C.ledgerBoundary(50, 0, 200);
  assert.equal(open.receiverCanClaim, true); assert.equal(open.secondsToRelease, 0);
});
t("ledger boundary rejects release at or after expiry and bad expiry", () => {
  const now = 1000000;
  assert.equal(C.validateSend({name:"Mama",amount:5,releaseAt:now+3600,expiryAt:now+3600,nowSeconds:now}).ok, false);
  assert.equal(C.validateSend({name:"Mama",amount:5,releaseAt:now+3600,expiryAt:now+3601,nowSeconds:now}).ok, true);
  assert.equal(C.validateSend({name:"Mama",amount:5,expiryAt:now+60,nowSeconds:now}).ok, false);
  assert.equal(C.validateSend({name:"Mama",amount:5,expiryAt:now+61,nowSeconds:now}).ok, true);
});
t("amount stroop boundary is exact, never silently rounded", () => {
  assert.equal(C.validateSend({name:"Mama",amount:"1.0000001",windowId:"day"}).ok, true);
  assert.equal(C.validateSend({name:"Mama",amount:"1.00000001",windowId:"day"}).ok, false);
  assert.equal(C.validateSend({name:"Mama",amount:1,windowId:"day"}).amount, "1.0");
  assert.equal(C.validateSend({name:"Mama",amount:1000,windowId:"day"}).ok, true);
  assert.equal(C.validateSend({name:"Mama",amount:"1000.0000001",windowId:"day"}).ok, false);
  assert.equal(C.validateSend({name:"Mama",amount:"0.9999999",windowId:"day"}).ok, false);
});
t("recovery threat model covers the failure modes honestly", () => {
  const ids = C.RECOVERY_THREATS.map(x => x.id);
  ["lost-link","leaked-link","truncated-link","site-down","sender-wallet-lost","receiver-device-lost-after-claim","clock-boundary"]
    .forEach(id => assert.ok(ids.includes(id), id));
  C.RECOVERY_THREATS.forEach(x => {
    ["title","trigger","whoCanAct","money","note","recovery","prevention"].forEach(k =>
      assert.ok(x[k] && x[k].length > (k === "title" ? 10 : 20), x.id + " " + k));
    assert.doesNotMatch(JSON.stringify(x), /—/);
  });
  assert.match(C.recoveryThreat("lost-link").money, /sender reclaims/);
  assert.match(C.recoveryThreat("leaked-link").money, /First valid claim wins/);
  assert.match(C.recoveryThreat("site-down").recovery, /Horizon/);
  assert.equal(C.recoveryThreat("nope").id, "lost-link");
});
t("unlock reminder is prepared, not sent, and carries no secret", () => {
  const meta = { n: "Mama, Ibadan", a: "25", b: "0000abc;drop", r: 1893370000, e: 1893456000 };
  const r = C.unlockReminder(meta, { role: "receiver", nowSeconds: 1893000000 });
  assert.equal(r.prepared, true); assert.equal(r.sent, false);
  assert.equal(r.containsClaimLink, false); assert.equal(r.containsSecret, false);
  assert.equal(r.at, 1893370000); assert.equal(r.expiryAt, 1893456000);
  assert.match(r.ics, /BEGIN:VCALENDAR/); assert.match(r.ics, /BEGIN:VALARM/);
  assert.match(r.ics, /TRIGGER:-PT15M/);
  assert.match(r.ics, /DTSTART:20291231T000640Z/);
  assert.match(r.ics, /Mama\\, Ibadan/);
  assert.doesNotMatch(r.ics + r.text, /#claim=|k=|SSECRET|0000abc;drop/);
  assert.match(r.text, /not in this reminder/);
  const sender = C.unlockReminder(meta, { role: "sender", nowSeconds: 1893000000 });
  assert.match(sender.body, /reclaim after expiry/);
  const openNow = C.unlockReminder({n:"Mama",a:"5",b:"x",r:0,e:1893456000}, { nowSeconds: 1893000000 });
  assert.equal(openNow.at, 1893000000); assert.match(openNow.body, /already open/);
});
t("SAC proof scope claims nothing that is not deployed", () => {
  const s = C.proofScope();
  assert.equal(s.network, "Stellar testnet"); assert.equal(s.asset, "native XLM");
  assert.match(s.primitive, /classic claimable balance/);
  assert.equal(s.sacImplemented, false); assert.equal(s.sacContractId, null);
  assert.equal(s.sorobanContractImplemented, false); assert.equal(s.sorobanContractId, null);
  assert.equal(s.usdcImplemented, false); assert.equal(s.mainnetImplemented, false);
  assert.match(s.proof, /Horizon claimable_balances/);
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.match(html, /SAC proof, honestly/); assert.match(html, /No SAC deployed/);
  assert.match(html, /no SAC contract id/); assert.match(html, /No SAC, no Soroban contract, no USDC, no mainnet/);
  assert.doesNotMatch(html, /(?<!No )SAC (is )?(deployed|live|verified)/i);
  assert.doesNotMatch(html, /SAC contract id: [A-Z0-9]{20,}/i);
});
t("second arena UI wired, dark orbit, no em dash", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
  ["recoveryDemo","threatBtns","threatOut","cryptoProof","cryptoProofBtn","cryptoProofOut",
   "boundaryDemo","boundaryBtns","boundaryOut","unlockNotice","sacProof",
   "senderReminderBtn","senderReminderCopy","receiverReminderBtn","receiverReminderCopy"]
    .forEach(id => assert.ok(html.includes('id="' + id + '"'), id));
  assert.match(app, /RECOVERY_THREATS/); assert.match(app, /ledgerBoundary/);
  assert.match(app, /unlockReminder/); assert.match(app, /orbitsend-unlock-reminder\.ics/);
  assert.match(html, /prepared not sent/); assert.match(html, /nothing is sent/);
  assert.match(css, /--bg:#05050a/);
  const core = fs.readFileSync(path.join(__dirname, "..", "core.js"), "utf8");
  assert.doesNotMatch(html + app + core, /—/);
});

(async () => {
  const sealed = await C.encryptNote("Vesting tranche 3 of 6, Mama Ìbàdàn", "salt-123");
  n++; console.log("ok note encrypts to AES-GCM ciphertext without plaintext");
  assert.equal(sealed.enc.alg, "AES-GCM");
  assert.ok(!sealed.enc.ct.includes("Vesting"));
  assert.equal(sealed.key.length, 43);
  const opened = await C.decryptNote(sealed.enc, sealed.key);
  assert.equal(opened.note, "Vesting tranche 3 of 6, Mama Ìbàdàn");
  assert.equal(opened.salt, "salt-123");
  n++; console.log("ok note decrypts with fragment key");
  const rejects = async (enc, key) => {
    try { await C.decryptNote(enc, key); return false; } catch (e) { return true; }
  };
  assert.equal(await rejects(sealed.enc, ""), true, "missing key");
  assert.equal(await rejects(sealed.enc, "A".repeat(43)), true, "wrong key");
  assert.equal(await rejects(sealed.enc, "short"), true, "damaged key");
  n++; console.log("ok missing wrong and damaged note keys rejected");
  const tamperedCt = { ...sealed.enc, ct: sealed.enc.ct.slice(0, -2) + "AA" };
  const tamperedIv = { ...sealed.enc, iv: sealed.enc.iv.slice(0, -2) + "AA" };
  assert.equal(await rejects(tamperedCt, sealed.key), true, "tampered ciphertext");
  assert.equal(await rejects(tamperedIv, sealed.key), true, "tampered iv");
  n++; console.log("ok tampered note ciphertext and iv rejected");
  const again = await C.encryptNote("Vesting tranche 3 of 6, Mama Ìbàdàn", "salt-123");
  assert.notEqual(again.key, sealed.key);
  assert.notEqual(again.enc.ct, sealed.enc.ct);
  n++; console.log("ok each note gets a fresh random key and iv");
  const spec = C.CRYPTO_SPEC;
  assert.deepEqual([spec.algorithm, spec.keyBits, spec.keyBytes, spec.ivBytes, spec.tagBits, spec.tagBytes, spec.saltBytes],
    ["AES-GCM", 256, 32, 12, 128, 16, 16]);
  assert.equal(spec.additionalAuthenticatedData, "none");
  assert.match(spec.keyLocation, /fragment only/);
  assert.match(spec.commitment, /SHA-256\(note\|salt\|receiver/);
  const ivBytes = Buffer.from(sealed.enc.iv.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  const ctBytes = Buffer.from(sealed.enc.ct.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  const plainBytes = Buffer.byteLength(JSON.stringify({ note: "Vesting tranche 3 of 6, Mama Ìbàdàn", salt: "salt-123" }), "utf8");
  assert.equal(ivBytes.length, spec.ivBytes);
  assert.equal(ctBytes.length, plainBytes + spec.tagBytes, "ciphertext is plaintext plus 16 byte GCM tag");
  n++; console.log("ok crypto spec sizes match the actual ciphertext");
  const receiver = "G" + "A".repeat(55);
  const commitment = await C.sha256Hex(C.commitmentInput(opened.note, opened.salt, receiver));
  assert.match(commitment, /^[0-9a-f]{64}$/);
  assert.equal(await C.verifyNoteCommitment(opened.note, opened.salt, receiver, commitment), true);
  assert.equal(await C.verifyNoteCommitment(opened.note, opened.salt, "G" + "B".repeat(55), commitment), false);
  assert.equal(await C.verifyNoteCommitment(opened.note + "x", opened.salt, receiver, commitment), false);
  assert.equal(await C.verifyNoteCommitment(opened.note, opened.salt, receiver, ""), false);
  n++; console.log("ok note commitment binds note salt and receiver");
  console.log(n + "/" + n + " core tests pass");
})().catch(e => { console.error(e); process.exit(1); });
