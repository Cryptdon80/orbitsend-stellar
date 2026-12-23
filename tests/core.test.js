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
t("presets cover birthday rent school creator", () => {
  const ids = C.PRESETS.map(p => p.id);
  ["birthday","rent","school","creator","support"].forEach(id => assert.ok(ids.includes(id), id));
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
console.log(n + "/" + n + " core tests pass");
