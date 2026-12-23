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
  /* Fifth Arena safeguard: a 1 second claim window is now rejected, 61 seconds passes. */
  assert.equal(C.validateSend({name:"Mama",amount:5,releaseAt:now+3600,expiryAt:now+3601,nowSeconds:now}).code, "window-too-short");
  assert.equal(C.validateSend({name:"Mama",amount:5,releaseAt:now+3600,expiryAt:now+3661,nowSeconds:now}).ok, true);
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

t("dual predicate proof documents both branches with sender reclaim hashes", () => {
  const proof = C.dualPredicateProof();
  assert.equal(proof.network, "Stellar testnet");
  assert.equal(proof.receiverPredicate, "AND(NOT(before release), before expiry)");
  assert.equal(proof.senderPredicate, "NOT(before expiry)");
  assert.equal(proof.rows.length, 4);
  assert.equal(proof.rows[0].hash, null);
  assert.match(proof.rows[0].receiver, /op_cannot_claim/);
  assert.match(proof.rows[0].sender, /op_cannot_claim/);
  assert.equal(proof.rejected.hash, null);
  assert.match(proof.rejected.whyNoHash, /no transaction hash/);
  Object.values(proof.hashes).forEach(h => assert.match(h, /^[0-9a-f]{64}$/));
  assert.equal(proof.hashes.senderReclaimAfterExpiry, "dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123");
  assert.equal(proof.hashes.arenaSenderReclaimAfterExpiry, "f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2");
  assert.match(proof.rows[2].proof, /Sender reclaim/);
  assert.match(proof.rows[3].proof, /sender reclaim/);
  /* Truth table agrees with the exact ledger boundary logic. */
  assert.deepEqual([C.ledgerBoundary(99, 100, 200).receiverCanClaim, C.ledgerBoundary(99, 100, 200).senderCanReclaim], [false, false]);
  assert.deepEqual([C.ledgerBoundary(150, 100, 200).receiverCanClaim, C.ledgerBoundary(150, 100, 200).senderCanReclaim], [true, false]);
  assert.deepEqual([C.ledgerBoundary(200, 100, 200).receiverCanClaim, C.ledgerBoundary(200, 100, 200).senderCanReclaim], [false, true]);
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.ok(html.includes('id="dualPredicateProof"'));
  assert.match(html, /Dual predicate proof, both branches/);
  assert.match(html, /dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123/);
  assert.match(html, /f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2/);
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.match(app, /dualPredicateProof/);
  assert.doesNotMatch(JSON.stringify(proof), /—/);
});
t("sponsored reserves explanation proof claims nothing unbuilt", () => {
  const s = C.sponsoredReservesProof(25, "link");
  assert.equal(s.implemented, false);
  assert.equal(s.sponsoredTxHash, null);
  assert.equal(s.current.receiverGiftFunding, 2);
  assert.equal(s.current.entryReserveLockedFromSender, 0.5);
  assert.ok(Math.abs(s.current.totalDebitNow - 27.50002) < 1e-9);
  assert.equal(s.current.claimIsGasless, false);
  assert.equal(s.sponsoredPath.sponsorLocksXlm, 1.5);
  assert.equal(s.sponsoredPath.receiverGiftFunding, 0);
  assert.ok(Math.abs(s.sponsoredPath.senderDebitEstimate - 25.00004) < 1e-9);
  assert.match(s.sponsoredPath.operations.join(" "), /beginSponsoringFutureReserves/);
  assert.match(s.sponsoredPath.operations.join(" "), /endSponsoringFutureReserves/);
  assert.match(s.sponsoredPath.claimFeeNote, /fee bump/);
  assert.match(s.proofRequired.join(" "), /testnet transaction hash/);
  assert.match(s.proofRequired.join(" "), /not a feature/);
  assert.match(s.risks.join(" "), /revoked/);
  const addr = C.sponsoredReservesProof(25, "address");
  assert.equal(addr.sponsoredPath.sponsorLocksXlm, 0.5);
  assert.equal(addr.current.receiverGiftFunding, 0);
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.ok(html.includes('id="sponsoredProof"'));
  assert.match(html, /Sponsored reserves, explanation and proof standard/);
  assert.match(html, /No such hash exists in this build/);
  assert.match(app, /sponsoredReservesProof/);
  assert.doesNotMatch(html, /sponsored reserves (are|is) (live|implemented|enabled)/i);
});
t("third arena UI wired, dark orbit preserved, no em dash", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const core = fs.readFileSync(path.join(__dirname, "..", "core.js"), "utf8");
  const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
  ["noteMode", "ecdhWrap", "receiverEcdhKey", "ecdhNote", "claimEcdhWrap", "claimEcdhKey", "claimEcdhBtn",
   "dualPredicateProof", "dualPredicateOut", "ecdhProof", "ecdhGenBtn", "ecdhPublicOut", "ecdhPrivateOut",
   "ecdhProofBtn", "ecdhProofOut", "sponsoredProof", "sponsoredOut",
   "senderBlindedBtn", "senderBlindedCopy", "receiverBlindedBtn", "receiverBlindedCopy"]
    .forEach(id => assert.ok(html.includes('id="' + id + '"'), id));
  assert.match(app, /encryptNoteEcdh/); assert.match(app, /decryptNoteEcdh/);
  assert.match(app, /generateEcdhNoteKeyPair/); assert.match(app, /blindedNotification/);
  assert.match(app, /orbitsend-blinded-reminder\.ics/);
  assert.match(html, /ECDH note option, implemented/);
  assert.match(html, /Blinded reminder/);
  assert.match(html, /detail free, not anonymous/);
  assert.doesNotMatch(app, /localStorage\.setItem\([^)]*(ecdh|privateKeyJwk|claimEcdh)/i);
  assert.doesNotMatch(app, /console\.(log|info|warn|error)\([^)]*(privateKeyJwk|claimEcdh|receiverEcdhKey)/);
  assert.match(css, /--bg:#05050a/);
  assert.doesNotMatch(html + app + core, /—/);
  const v = C.validateSend({ name: "Mama", amount: 5, windowId: "week", note: "hi", noteMode: "ecdh", receiverEcdhKey: " PUBKEY " });
  assert.equal(v.ok, true); assert.equal(v.noteMode, "ecdh"); assert.equal(v.receiverEcdhKey, "PUBKEY");
  assert.equal(C.validateSend({ name: "Mama", amount: 5, windowId: "week" }).noteMode, "link");
});

t("refund lifecycle proof covers every transition with existing hashes only", () => {
  const proof = C.refundLifecycleProof();
  const dual = C.dualPredicateProof();
  assert.equal(proof.network, "Stellar testnet"); assert.equal(proof.asset, "native XLM");
  assert.equal(proof.automaticRefund, false);
  assert.match(proof.senderActionRequired, /must submit claimClaimableBalance/);
  assert.match(proof.ifSenderDoesNothing, /remains on chain/);
  assert.match(proof.separateOrbitsNote, /separate verified testnet orbits/);
  assert.match(proof.separateOrbitsNote, /first successful claim deletes/);
  assert.deepEqual(proof.steps.map(s => s.id),
    ["create-seal", "early-claim", "early-reclaim", "claim-branch", "expiry", "reclaim", "terminal"]);
  proof.steps.forEach(s => {
    ["state", "actor", "rule", "outcome"].forEach(k => assert.ok(s[k] && s[k].length > (k === "actor" ? 3 : 10), s.id + " " + k));
    if (s.hash) assert.match(s.hash, /^[0-9a-f]{64}$/);
    if (s.secondHash) assert.match(s.secondHash, /^[0-9a-f]{64}$/);
  });
  const byId = Object.fromEntries(proof.steps.map(s => [s.id, s]));
  assert.equal(byId["early-claim"].hash, null); assert.equal(byId["early-claim"].rejection, "op_cannot_claim");
  assert.equal(byId["early-reclaim"].hash, null); assert.equal(byId["early-reclaim"].rejection, "op_cannot_claim");
  assert.equal(byId.expiry.hash, null);
  assert.equal(byId.reclaim.hash, "dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123");
  assert.equal(byId.reclaim.secondHash, "f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2");
  /* No invented hashes: every lifecycle hash is one of the already
     verified dual predicate proof hashes, and they agree exactly. */
  assert.deepEqual(proof.hashes, dual.hashes);
  const known = new Set(Object.values(dual.hashes));
  proof.steps.forEach(s => { if (s.hash) assert.ok(known.has(s.hash), s.id); if (s.secondHash) assert.ok(known.has(s.secondHash), s.id); });
  assert.doesNotMatch(JSON.stringify(proof), /—/);
});
t("refund economics show funding is not returned in link mode", () => {
  const link = C.refundEconomics(25, "link");
  assert.ok(Math.abs(link.totalDebitAtCreate - 27.50002) < 1e-9);
  assert.equal(link.orbitAmountReturned, 25); assert.equal(link.entryReserveReleased, 0.5);
  assert.equal(link.receiverFundingReturned, 0); assert.equal(link.receiverFundingKeptByReceiverAccount, 2);
  assert.ok(Math.abs(link.netReturnedAfterReclaimFee - 25.49999) < 1e-9);
  assert.ok(Math.abs(link.netSenderCostAfterRefund - 2.00003) < 1e-9);
  assert.equal(link.automatic, false);
  const addr = C.refundEconomics(25, "address");
  assert.ok(Math.abs(addr.totalDebitAtCreate - 25.50001) < 1e-9);
  assert.ok(Math.abs(addr.netSenderCostAfterRefund - 0.00002) < 1e-9);
  assert.match(link.note, /does not/); assert.match(addr.note, /full orbit amount/);
});
t("relayer fallback disclosure claims no hosted relayer, fee bump or sponsor", () => {
  const r = C.relayerFallbackDisclosure();
  assert.equal(r.hostedRelayerImplemented, false);
  assert.equal(r.feeBumpImplemented, false);
  assert.equal(r.sponsoredReservesImplemented, false);
  assert.equal(r.sponsoredTxHash, null); assert.equal(r.relayerTxHash, null);
  assert.match(r.selfSubmitToday, /any Stellar wallet, any SDK, or any Horizon/);
  assert.match(r.howARelayerWouldWork.join(" "), /signs the claim or reclaim transaction/);
  assert.match(r.howARelayerWouldWork.join(" "), /fee bump/);
  assert.match(r.relayerCannot.join(" "), /Redirect the money/);
  assert.match(r.relayerCannot.join(" "), /op_cannot_claim|claim early/);
  assert.match(r.relayerCan.join(" "), /censor/);
  assert.match(r.relayerCan.join(" "), /until expiry/);
  assert.match(r.neverHandOver, /Never give a relayer/);
  assert.match(r.neverHandOver, /claim link/);
  assert.match(r.sponsoredReserveDisclosure, /1\.5 XLM/);
  assert.match(r.sponsoredReserveDisclosure, /beginSponsoringFutureReserves/);
  assert.match(r.sponsoredReserveDisclosure, /revocation/);
  assert.match(r.proofRequired.join(" "), /fee bump hash/);
  assert.match(r.proofRequired.join(" "), /not a feature/);
  assert.doesNotMatch(JSON.stringify(r), /—/);
});
t("formal threat model names assets actors invariants and residual risk", () => {
  const m = C.formalThreatModel();
  assert.match(m.scope, /testnet only/); assert.match(m.scope, /No server, no database, no custody/);
  assert.ok(m.assets.length >= 5); assert.ok(m.actors.length >= 5); assert.ok(m.trustBoundaries.length >= 5);
  assert.deepEqual(m.invariants.map(i => i.id), ["I1", "I2", "I3", "I4", "I5", "I6"]);
  assert.match(m.invariants[0].rule, /No early claim/);
  assert.match(m.invariants[1].rule, /No early reclaim/);
  assert.match(m.invariants[3].rule, /No automatic refund/);
  assert.equal(m.threats.length, 11);
  m.threats.forEach((x, i) => {
    assert.equal(x.id, "T" + (i + 1));
    ["threat", "actor", "impact", "mitigation", "residual"].forEach(k =>
      assert.ok(x[k] && x[k].length > (k === "actor" ? 3 : 15), x.id + " " + k));
  });
  const text = JSON.stringify(m);
  assert.match(text, /first valid claim wins/);
  assert.match(text, /sender who kept the bearer link|Sender keeps the link/);
  assert.match(text, /fake site|Phishing/);
  assert.match(text, /censors, delays or revokes/);
  assert.match(text, /No reset exists/);
  assert.match(text, /time locked, not hidden/);
  assert.ok(m.nonGoals.length >= 5);
  assert.doesNotMatch(text, /—/);
});
t("fourth arena UI wired, menu arrows kept, no bottom duplicate nav", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const core = fs.readFileSync(path.join(__dirname, "..", "core.js"), "utf8");
  const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
  ["refund-proof", "refundLifecycleOut", "relayerFallback", "relayerOut",
   "threat-model", "threatModelOut", "threatTable"]
    .forEach(id => assert.ok(html.includes('id="' + id + '"'), id));
  assert.match(html, /Unclaimed refund lifecycle proof/);
  assert.match(html, /refund is not automatic/);
  assert.match(html, /Permissionless relayer fallback, sponsored reserves disclosed/);
  assert.match(html, /No hosted relayer/);
  assert.match(html, /Formal threat model/);
  assert.match(html, /Residual risk stated/);
  ["dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123",
   "f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2",
   "48e66e00bf51e952163a8778415b414fb71ada7bd6e5f5df9df4b66bc30c775d",
   "c06d63272752ec0eff21a13942b82e9fc973c88e872b96bff1a88394618aaf08"]
    .forEach(h => assert.ok(html.includes(h), h));
  assert.match(app, /refundLifecycleProof/); assert.match(app, /relayerFallbackDisclosure/);
  assert.match(app, /formalThreatModel/);
  assert.match(css, /\.lifecycle li::before/); assert.match(css, /\.threat-row/);
  assert.match(css, /--bg:#05050a/);
  /* Hamburger menu: every entry keeps its modern SVG arrow. */
  const menu = html.slice(html.indexOf('id="menu"'), html.indexOf("</div>", html.indexOf('id="menu"')));
  const menuLinks = menu.match(/<a href="#[^"]+">/g) || [];
  const menuArrows = menu.match(/class="menu-arrow"/g) || [];
  assert.equal(menuLinks.length, 13); /* plus Planner tools and Reclaim radar, super feature cycle */
  assert.equal(menuArrows.length, menuLinks.length);
  assert.match(menu, /href="#refund-proof"><span>Refund proof<\/span>/);
  assert.match(menu, /href="#threat-model"><span>Threat model<\/span>/);
  /* No bottom duplicate navigation anywhere. */
  assert.doesNotMatch(html + css, /bottom-nav|bottomNav|tab-bar|tabbar|mobile-nav/i);
  assert.doesNotMatch(html, /<nav[^>]*class="[^"]*bottom/i);
  assert.doesNotMatch(html + app + core, /—/);
});

t("fee economics: base fee, reserve maths, cost table, testnet labelled", () => {
  const f = C.feeEconomics(25, "link");
  assert.equal(f.network, "Stellar testnet"); assert.equal(f.testnetFigures, true);
  assert.equal(f.mainnetClaim, false);
  assert.match(f.label, /No mainnet price is claimed/);
  assert.equal(f.baseFee.stroopsPerOperation, 100);
  assert.equal(f.baseFee.xlmPerOperation, 0.00001);
  assert.equal(f.baseFee.stroopsPerXlm, 10000000);
  assert.match(f.baseFee.rule, /surge pricing/);
  assert.match(f.baseFee.gasNote, /does not meter/);
  const entry = f.reserveMaths.find(r => /Claimable balance entry/.test(r.entry));
  assert.equal(entry.baseReserves, 1); assert.equal(entry.xlm, 0.5);
  assert.match(f.reserveMaths.find(r => /Each extra orbit/.test(r.entry)).rule, /Ten live orbits lock ten entry reserves, 5 XLM/);
  const acct = f.reserveMaths.find(r => /Receiver account, link/.test(r.entry));
  assert.equal(acct.baseReserves, 2); assert.equal(acct.xlm, 1);
  assert.deepEqual(f.costTable.map(r => r.action), ["Create orbit", "Claim", "Reclaim after expiry"]);
  assert.equal(f.costTable[0].operations, 2);
  assert.ok(Math.abs(f.costTable[0].feeXlm - 0.00002) < 1e-12);
  assert.equal(f.costTable[0].lockedXlm, 2.5);
  assert.match(f.costTable[0].detail, /27\.50002/);
  assert.match(f.costTable[1].feePayer, /2 XLM funding/);
  assert.equal(f.costTable[1].releasedXlm, 0.5);
  assert.match(f.costTable[2].detail, /not returned/);
  assert.match(f.costTable[2].detail, /2\.00003/);
  const addr = C.feeEconomics(25, "address");
  assert.equal(addr.costTable[0].operations, 1);
  assert.equal(addr.costTable[0].lockedXlm, 0.5);
  assert.match(addr.costTable[0].detail, /25\.50001/);
  assert.equal(f.examples.length, 4);
  assert.ok(Math.abs(f.examples[0].overheadRatio - 2.5) < 1e-12);
  assert.ok(Math.abs(f.examples[3].overheadRatio - 0.0025) < 1e-12);
  assert.doesNotMatch(JSON.stringify(f), /—/);
});
t("fee economics: sponsored reserve capital model claims nothing built", () => {
  const f = C.feeEconomics(25, "link");
  const m = f.sponsoredReserveModel;
  assert.equal(m.implemented, false); assert.equal(m.sponsoredTxHash, null);
  assert.equal(m.sponsorLocksPerOrbit, 1.5); assert.equal(m.receiverGiftFunding, 0);
  assert.deepEqual(m.capitalTable.map(c => c.sponsorCapitalLocked), [15, 150, 1500]);
  assert.match(m.costModel, /locked capital for the lock duration/);
  assert.match(m.costModel, /no sponsor price is quoted/);
  assert.match(m.feeBumpNote, /not gasless/);
  assert.match(f.honestLimits.join(" "), /no market value/);
  assert.match(f.honestLimits.join(" "), /validator vote/);
  assert.equal(C.feeEconomics(25, "address").sponsoredReserveModel.sponsorLocksPerOrbit, 0.5);
});
t("anti-drain caps reject above cap, long lock, short window, below minimum", () => {
  const now = 1893000000;
  const over = C.validateSend({ name: "Mama", amount: 1000.5, windowId: "week", nowSeconds: now });
  assert.equal(over.ok, false); assert.equal(over.code, "above-cap");
  assert.match(over.error, /Anti-drain cap/);
  assert.equal(C.validateSend({ name: "Mama", amount: 1000, windowId: "week", nowSeconds: now }).ok, true);
  const longLock = C.validateSend({ name: "Mama", amount: 25, nowSeconds: now,
    releaseAt: now + 86400, expiryAt: now + 366 * 86400 });
  assert.equal(longLock.ok, false); assert.equal(longLock.code, "lock-too-long");
  assert.match(longLock.error, /365 days/);
  assert.equal(C.validateSend({ name: "Mama", amount: 25, nowSeconds: now,
    releaseAt: now + 86400, expiryAt: now + 365 * 86400 }).ok, true);
  const shortWindow = C.validateSend({ name: "Mama", amount: 25, nowSeconds: now,
    releaseAt: now + 3600, expiryAt: now + 3630 });
  assert.equal(shortWindow.ok, false); assert.equal(shortWindow.code, "window-too-short");
  const below = C.validateSend({ name: "Mama", amount: 0.5, windowId: "week", nowSeconds: now });
  assert.equal(below.ok, false); assert.match(below.error, /entry reserve/);
  assert.equal(C.SAFEGUARDS.maxAmountPerOrbit, 1000);
  assert.equal(C.SAFEGUARDS.clientSideOnly, true);
  assert.match(C.SAFEGUARDS.bypassNote, /bypasses them/);
});
t("anti-drain duplicate and idempotency guard rejects a repeat send", () => {
  const now = 1893000000;
  const first = C.validateSend({ name: "Mama", amount: 25, windowId: "week", category: "rent", nowSeconds: now });
  assert.equal(first.ok, true); assert.match(first.idempotencyKey, /^orbit-[0-9a-f]{16}$/);
  const again = C.validateSend({ name: "Mama", amount: 25, windowId: "week", category: "rent", nowSeconds: now + 60 });
  assert.equal(again.idempotencyKey, C.idempotencyKey({ name: "Mama", amountNumber: 25,
    receiverMode: "link", releaseAt: 0, expiryAt: again.expiryAt, category: "rent" }));
  const recent = [{ n: "Mama", a: "25.0", category: "rent", at: now * 1000, idem: first.idempotencyKey }];
  const dup = C.validateSend({ name: "Mama", amount: 25, windowId: "week", category: "rent",
    nowSeconds: now + 120, recentOrbits: recent });
  assert.equal(dup.ok, false); assert.equal(dup.code, "duplicate");
  assert.match(dup.error, /Duplicate guard/); assert.match(dup.error, /double submit/);
  /* Fuzzy match catches a preset repeat whose expiry moved by seconds. */
  const fuzzy = C.validateSend({ name: "mama", amount: 25, windowId: "month", category: "rent",
    nowSeconds: now + 180, recentOrbits: [{ n: "Mama", a: 25, category: "rent", at: now * 1000 }] });
  assert.equal(fuzzy.ok, false); assert.equal(fuzzy.code, "duplicate");
  /* Outside the window, or a different amount, is a deliberate tranche. */
  assert.equal(C.validateSend({ name: "Mama", amount: 25, windowId: "week", category: "rent",
    nowSeconds: now + 601, recentOrbits: recent }).ok, true);
  assert.equal(C.validateSend({ name: "Mama", amount: 26, windowId: "week", category: "rent",
    nowSeconds: now + 120, recentOrbits: recent }).ok, true);
});
t("anti-drain rate caps reject count and amount over the hour", () => {
  const now = 1893000000;
  const ten = Array.from({ length: 10 }, (_, i) =>
    ({ n: "Person " + i, a: 10, category: "support", at: (now - 600 - i) * 1000 }));
  const byCount = C.validateSend({ name: "Mama", amount: 25, windowId: "week",
    nowSeconds: now, recentOrbits: ten });
  assert.equal(byCount.ok, false); assert.equal(byCount.code, "rate-count");
  assert.match(byCount.error, /10 orbits/);
  const big = [{ n: "A", a: 1000, category: "support", at: (now - 3000) * 1000 },
               { n: "B", a: 900, category: "support", at: (now - 2000) * 1000 }];
  const byAmount = C.validateSend({ name: "Mama", amount: 200, windowId: "week",
    nowSeconds: now, recentOrbits: big });
  assert.equal(byAmount.ok, false); assert.equal(byAmount.code, "rate-amount");
  assert.match(byAmount.error, /2,000|2000 XLM per hour/);
  assert.equal(C.validateSend({ name: "Mama", amount: 100, windowId: "week",
    nowSeconds: now, recentOrbits: big }).ok, true);
  /* Last hour only: old orbits do not count against the sender. */
  const old = ten.map(o => ({ ...o, at: (now - 7200) * 1000 }));
  assert.equal(C.validateSend({ name: "Mama", amount: 25, windowId: "week",
    nowSeconds: now, recentOrbits: old }).ok, true);
});
t("anti-drain warning thresholds fire without blocking", () => {
  const now = 1893000000;
  const large = C.validateSend({ name: "Mama", amount: 250, windowId: "week", nowSeconds: now });
  assert.equal(large.ok, true);
  assert.ok(large.warnings.some(w => /^Large orbit/.test(w)));
  const small = C.validateSend({ name: "Mama", amount: 5, windowId: "week", nowSeconds: now });
  assert.ok(small.warnings.some(w => /^Small orbit overhead/.test(w)));
  const longLock = C.validateSend({ name: "Mama", amount: 25, nowSeconds: now,
    releaseAt: now + 86400, expiryAt: now + 120 * 86400 });
  assert.ok(longLock.warnings.some(w => /^Long lock/.test(w)));
  const shortWindow = C.validateSend({ name: "Mama", amount: 25, nowSeconds: now,
    releaseAt: now + 3600, expiryAt: now + 7200 });
  assert.ok(shortWindow.warnings.some(w => /^Short claim window/.test(w)));
  const plain = C.validateSend({ name: "Mama", amount: 25, windowId: "week", nowSeconds: now });
  assert.deepEqual(plain.warnings, []);
});
t("audit readiness is honest: not audited, checklist, limits, placeholder contact", () => {
  const a = C.auditReadiness();
  assert.equal(a.audited, false); assert.equal(a.mainnetReady, false);
  assert.match(a.auditStatus, /Not audited/);
  assert.match(a.scope.join(" "), /Out of scope/);
  assert.match(a.scope.join(" "), /none of which exists|None of that exists|no.*exists/i);
  assert.equal(a.checklist.length, 12);
  const statuses = a.checklist.map(c => c.status);
  assert.ok(statuses.includes("done") && statuses.includes("partial") && statuses.includes("not done"));
  a.checklist.forEach(c => { assert.ok(c.id && c.item.length > 20 && c.evidence.length > 10, c.id); });
  assert.equal(a.invariants.length, 7);
  assert.match(a.invariants[0], /I1 No early claim/);
  assert.match(a.invariants[6], /Bypassable outside this page/);
  assert.match(a.knownLimits.join(" "), /Bearer claim link/);
  assert.match(a.knownLimits.join(" "), /not gasless/);
  assert.equal(a.threatModel.page, "#threat-model");
  assert.equal(a.threatModel.document, "SECURITY.md");
  assert.equal(a.disclosure.contact, null); assert.equal(a.disclosure.placeholder, true);
  assert.match(a.disclosure.status, /No monitored security disclosure contact exists yet/);
  assert.match(a.disclosure.status, /do not send secrets/i);
  assert.doesNotMatch(JSON.stringify(a), /—/);
  const sec = fs.readFileSync(path.join(__dirname, "..", "SECURITY.md"), "utf8");
  assert.match(sec, /# OrbitSend security and audit scope/);
  assert.match(sec, /not been audited/);
  assert.match(sec, /I7 Client side caps/);
  assert.match(sec, /#threat-model/);
  assert.match(sec, /No monitored security disclosure contact exists yet/);
  assert.doesNotMatch(sec, /—/);
});
t("fifth arena UI wired, menu arrows kept, no bottom duplicate nav", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const core = fs.readFileSync(path.join(__dirname, "..", "core.js"), "utf8");
  const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
  ["fees", "feeEconomics", "feeEconomicsOut", "safeguards", "audit", "auditReadiness", "auditOut"]
    .forEach(id => assert.ok(html.includes('id="' + id + '"'), id));
  assert.match(html, /What an orbit costs, line by line/);
  assert.match(html, /Testnet figures/);
  assert.match(html, /No mainnet price is claimed/);
  assert.match(html, /100 stroops per operation/);
  assert.match(html, /Anti-drain safeguards/);
  assert.match(html, /Ready to be audited is not audited/);
  assert.match(html, /Not audited/);
  assert.match(html, /SECURITY\.md/);
  assert.match(html, /href="#threat-model">Read the threat model/);
  assert.match(app, /feeEconomics\(25, "link"\)/);
  assert.match(app, /auditReadiness\(\)/);
  assert.match(app, /recentOrbits: loadOrbits\(\)/);
  assert.match(app, /creatingOrbit/);
  assert.match(app, /warn-list/);
  assert.match(css, /\.fee-row/); assert.match(css, /\.audit-status/);
  assert.match(css, /--bg:#05050a/);
  const menu = html.slice(html.indexOf('id="menu"'), html.indexOf("</div>", html.indexOf('id="menu"')));
  const menuLinks = menu.match(/<a href="#[^\"]+">/g) || [];
  const menuArrows = menu.match(/class="menu-arrow"/g) || [];
  assert.equal(menuLinks.length, 13); /* plus Planner tools and Reclaim radar, super feature cycle */
  assert.equal(menuArrows.length, menuLinks.length);
  assert.match(menu, /href="#fees"><span>Fees and safeguards<\/span>/);
  assert.match(menu, /href="#audit"><span>Audit readiness<\/span>/);
  assert.doesNotMatch(html + css, /bottom-nav|bottomNav|tab-bar|tabbar|mobile-nav/i);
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
  const ecdhSpec = C.ECDH_SPEC;
  assert.equal(ecdhSpec.implemented, true); assert.equal(ecdhSpec.isDefault, false);
  assert.equal(ecdhSpec.curve, "P-256"); assert.equal(ecdhSpec.x25519Implemented, false);
  assert.equal(ecdhSpec.stellarEd25519Reuse, false); assert.equal(ecdhSpec.noteKeyInFragment, false);
  assert.equal(ecdhSpec.linkLeakRevealsNote, false); assert.equal(ecdhSpec.linkLeakRevealsMoney, true);
  assert.equal(ecdhSpec.senderKnowsNote, true);
  const receiverPair = await C.generateEcdhNoteKeyPair();
  const pubBytes = Buffer.from(receiverPair.publicKey.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  assert.equal(pubBytes.length, 65); assert.equal(pubBytes[0], 4);
  assert.equal(JSON.parse(receiverPair.privateKeyJwk).crv, "P-256");
  const ecdhSealed = await C.encryptNoteEcdh("Vesting tranche 3 of 6", "salt-ecdh", receiverPair.publicKey);
  assert.equal(C.isEcdhNote(ecdhSealed.enc), true);
  assert.equal(ecdhSealed.enc.alg, "ECDH-P256+HKDF-SHA256+AES-GCM");
  assert.ok(!ecdhSealed.enc.ct.includes("Vesting"));
  assert.equal(ecdhSealed.key, undefined, "no note key exists to put in the fragment");
  const ecdhOpened = await C.decryptNoteEcdh(ecdhSealed.enc, receiverPair.privateKeyJwk);
  assert.deepEqual(ecdhOpened, { note: "Vesting tranche 3 of 6", salt: "salt-ecdh" });
  const ecdhLink = C.buildClaimLink("https://example.test/", { b: "abc", s: "SSECRET", a: "25", e: 123, enc: ecdhSealed.enc }, "");
  assert.doesNotMatch(ecdhLink, /&k=/);
  assert.equal(C.parseClaimFragment(ecdhLink.slice(ecdhLink.indexOf("#"))).noteKey, "");
  n++; console.log("ok ECDH note option encrypts to receiver public key, no fragment key");
  const wrongPair = await C.generateEcdhNoteKeyPair();
  const ecdhRejects = async (enc, key) => {
    try { await C.decryptNoteEcdh(enc, key); return false; } catch (e) { return true; }
  };
  assert.equal(await ecdhRejects(ecdhSealed.enc, wrongPair.privateKeyJwk), true, "wrong private key");
  assert.equal(await ecdhRejects(ecdhSealed.enc, ""), true, "missing private key");
  assert.equal(await ecdhRejects(ecdhSealed.enc, "not json"), true, "damaged private key");
  assert.equal(await ecdhRejects({ ...ecdhSealed.enc, ct: ecdhSealed.enc.ct.slice(0, -2) + "AA" }, receiverPair.privateKeyJwk), true, "tampered ciphertext");
  assert.equal(await ecdhRejects({ ...ecdhSealed.enc, epk: wrongPair.publicKey }, receiverPair.privateKeyJwk), true, "swapped ephemeral key");
  let badPubRejected = false;
  try { await C.encryptNoteEcdh("x", "y", "badkey"); } catch (e) { badPubRejected = /P-256/.test(e.message); }
  assert.equal(badPubRejected, true, "bad public key rejected before sending");
  const ecdhAgain = await C.encryptNoteEcdh("Vesting tranche 3 of 6", "salt-ecdh", receiverPair.publicKey);
  assert.notEqual(ecdhAgain.enc.epk, ecdhSealed.enc.epk, "fresh ephemeral key per note");
  assert.notEqual(ecdhAgain.enc.ct, ecdhSealed.enc.ct);
  n++; console.log("ok ECDH wrong key, tamper and bad public key rejected, ephemeral per note");
  const blindedMeta = { n: "Mama Secretname", a: "25.5", b: "0000abc123balanceid", category: "vesting", r: 1893370000, e: 1893456000, from: "GSENDERADDRESS", to: "GRECEIVERADDRESS" };
  const blinded = await C.blindedNotification(blindedMeta, { role: "receiver", nowSeconds: 1893000000 });
  assert.equal(blinded.prepared, true); assert.equal(blinded.sent, false); assert.equal(blinded.blinded, true);
  assert.equal(blinded.containsAmount, false); assert.equal(blinded.containsName, false);
  assert.equal(blinded.containsBalanceId, false); assert.equal(blinded.containsClaimLink, false);
  assert.equal(blinded.containsSecret, false); assert.equal(blinded.containsNote, false);
  assert.match(blinded.tag, /^[0-9a-f]{12}$/);
  assert.doesNotMatch(blinded.ics + blinded.text, /Mama|Secretname|25\.5|0000abc123|vesting|GSENDER|GRECEIVER|#claim=|k=|SSECRET/);
  assert.match(blinded.ics, /BEGIN:VALARM/); assert.match(blinded.ics, /TRIGGER:-PT15M/);
  assert.match(blinded.text, /no amount, no name, no balance id/);
  assert.match(blinded.providerSees, /Generic title/);
  const blindedAgain = await C.blindedNotification(blindedMeta, { role: "receiver", nowSeconds: 1893000000 });
  assert.equal(blindedAgain.tag, blinded.tag, "tag is deterministic for the same orbit");
  const blindedOther = await C.blindedNotification({ ...blindedMeta, b: "ffffotherbalance" }, { nowSeconds: 1893000000 });
  assert.notEqual(blindedOther.tag, blinded.tag);
  const blindedSender = await C.blindedNotification(blindedMeta, { role: "sender", nowSeconds: 1893000000 });
  assert.match(blindedSender.body, /reclaim after expiry/);
  n++; console.log("ok blinded notification prepared, no secrets or details inside");
  assert.match(C.BEARER_WARNING.title, /Anyone with this link can claim/);
  assert.match(C.BEARER_WARNING.points.join(" "), /like cash/);
  assert.match(C.BEARER_WARNING.points.join(" "), /Never post it publicly/);
  assert.match(C.BEARER_WARNING.points.join(" "), /sender also knows the link until/);
  assert.match(C.BEARER_WARNING.points.join(" "), /rotated on chain/);
  assert.equal(C.canShareClaimLink(true), true);
  assert.equal(C.canShareClaimLink(false), false);
  assert.equal(C.canShareClaimLink(undefined), false);
  const htmlSrc = require("node:fs").readFileSync(new URL("../index.html", "file://" + __filename), "utf8");
  assert.ok((htmlSrc.match(/bearer-banner/g) || []).length >= 4, "warning banners on dashboard, create, share and claim");
  assert.match(htmlSrc, /id="shareAck"/); assert.match(htmlSrc, /id="dashShareAck"/);
  assert.match(htmlSrc, /id="copyLink" disabled/);
  n++; console.log("ok bearer link warning everywhere, share gated on confirmation");

  /* PIN protected claim: link alone useless */
  assert.equal(C.PIN_CLAIM_SPEC.algorithm, "PBKDF2-HMAC-SHA256+AES-GCM");
  assert.equal(C.PIN_CLAIM_SPEC.iterations, 600000);
  assert.equal(C.PIN_CLAIM_SPEC.linkAloneCanClaim, false);
  assert.equal(C.PIN_CLAIM_SPEC.pinInLink, false);
  assert.match(C.PIN_CLAIM_SPEC.addressModeRecommended, /address mode is safest/);
  assert.match(C.PIN_CLAIM_SPEC.lostPin, /No reset/);
  assert.match(C.PIN_CLAIM_SPEC.bruteForceNote, /low entropy/);
  assert.equal(C.validateClaimPin("13572468", "13572468").ok, true);
  assert.equal(C.validateClaimPin("12345").ok, false);
  assert.equal(C.validateClaimPin("123456").ok, false, "sequence rejected");
  assert.equal(C.validateClaimPin("11111111").ok, false, "repeat rejected");
  assert.equal(C.validateClaimPin("13572468", "13572469").ok, false, "mismatch rejected");
  assert.equal(C.validateClaimPin("1357abcd").ok, false, "digits only");
  const pinSecret = "S" + "B".repeat(55);
  const pinLocked = await C.encryptClaimSecret(pinSecret, "13572468");
  assert.equal(pinLocked.pinEnc.alg, "PBKDF2-HMAC-SHA256+AES-GCM");
  assert.equal(pinLocked.pinEnc.iter, 600000);
  assert.ok(!JSON.stringify(pinLocked).includes(pinSecret), "secret not in pinEnc");
  assert.ok(!JSON.stringify(pinLocked).includes("13572468"), "PIN not in pinEnc");
  assert.equal(await C.decryptClaimSecret(pinLocked.pinEnc, "13572468"), pinSecret);
  await assert.rejects(() => C.decryptClaimSecret(pinLocked.pinEnc, "13572469"), /Wrong PIN/);
  await assert.rejects(() => C.decryptClaimSecret(pinLocked.pinEnc, ""), /Enter the PIN/);
  await assert.rejects(() => C.decryptClaimSecret({ ...pinLocked.pinEnc, ct: pinLocked.pinEnc.ct.slice(0, -2) + "AA" }, "13572468"), /Wrong PIN|tampered/);
  const pinLocked2 = await C.encryptClaimSecret(pinSecret, "13572468");
  assert.notEqual(pinLocked2.pinEnc.salt, pinLocked.pinEnc.salt, "fresh salt per orbit");
  assert.notEqual(pinLocked2.pinEnc.ct, pinLocked.pinEnc.ct);
  const pinPayload = { b: "0000pinbalance", n: "Mama", a: "25.0", e: 1893456000, r: 0, pinEnc: pinLocked.pinEnc, from: "GSENDER" };
  assert.equal(C.isPinProtectedClaim(pinPayload), true);
  assert.equal(C.isPinProtectedClaim({ ...pinPayload, s: pinSecret }), false);
  const pinLink = C.buildClaimLink("https://example.test/orbit", pinPayload, "");
  const pinParsed = C.parseClaimFragment(pinLink.slice(pinLink.indexOf("#")));
  assert.ok(pinParsed.payload.pinEnc, "pinEnc survives link round trip");
  assert.equal(pinParsed.payload.s, undefined, "no raw secret in PIN link");
  assert.ok(!pinLink.includes(pinSecret) && !pinLink.includes("13572468"), "link holds neither secret nor PIN");
  const pinSend = C.validateSend({ name: "Mama", amount: 25, windowId: "week", releaseId: "now", claimProtection: "pin", claimPin: "13572468", claimPinConfirm: "13572468", nowSeconds: 1893000000 });
  assert.equal(pinSend.ok, true); assert.equal(pinSend.claimProtection, "pin");
  assert.equal(C.validateSend({ name: "Mama", amount: 25, windowId: "week", releaseId: "now", claimProtection: "pin", nowSeconds: 1893000000 }).ok, false, "PIN mode without PIN blocked");
  const addrSend = C.validateSend({ name: "Mama", amount: 25, windowId: "week", releaseId: "now", receiverMode: "address", receiverAddress: "G" + "A".repeat(55), claimProtection: "pin", nowSeconds: 1893000000 });
  assert.equal(addrSend.claimProtection, "address", "address mode wins, recommended");
  assert.match(C.claimProtectionInfo("pin").headline, /Link alone is useless/);
  assert.match(C.claimProtectionInfo("pin").points.join(" "), /separate messages/);
  assert.match(C.claimProtectionInfo("address").headline, /Safest/);
  assert.match(C.claimProtectionInfo("link").headline, /Anyone with this link can claim/);
  const pinKit = C.recoveryKitText({ n: "Mama", a: "25.0", b: "0000pinbalance", e: 1893456000, pinProtected: true }, { role: "sender", claimLink: pinLink });
  assert.match(pinKit, /PIN protected, the link alone is useless/);
  assert.match(pinKit, /does not contain the PIN/);
  assert.match(pinKit, /separately, never in the same message/);
  assert.ok(!pinKit.includes("13572468"), "kit never contains PIN");
  assert.match(htmlSrc, /id="claimProtection"/); assert.match(htmlSrc, /id="claimPin"/);
  assert.match(htmlSrc, /id="claimPinWrap"/); assert.match(htmlSrc, /id="pinShareBox"/);
  assert.match(htmlSrc, /Send the PIN separately, never with the link/);
  assert.match(htmlSrc, /Has a wallet address, recommended/);
  const appSrc = require("node:fs").readFileSync(new URL("../app.js", "file://" + __filename), "utf8");
  assert.match(appSrc, /encryptClaimSecret\(receiver\.secret\(\), v\.claimPin\)/);
  assert.match(appSrc, /decryptClaimSecret\(currentClaim\.pinEnc/);
  assert.ok(!/whatsLink[\s\S]{0,600}claimPin/.test(appSrc), "PIN never in WhatsApp share");
  n++; console.log("ok PIN protected claim: link alone useless, wrong PIN and tamper rejected, PIN sent separately");
  console.log(n + "/" + n + " core tests pass");
})().catch(e => { console.error(e); process.exit(1); });
