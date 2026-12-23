const assert = require("assert");
const fs = require("fs");
const path = require("path");
const S = require("../super.js");
let n = 0; function ok(name, fn) { fn(); n++; console.log("ok " + name); }
ok("reclaim radar sorts urgency and totals by state", () => {
  const r = S.reclaimRadar([
    { name: "Sealed", amount: 80, opensAt: "2027-01-10", expiresAt: "2027-02-10" },
    { name: "Expired", amount: 40, opensAt: "2026-12-01", expiresAt: "2026-12-20" },
    { name: "Soon", amount: 15, opensAt: "2026-12-20", expiresAt: "2026-12-25" },
    { name: "Done", amount: 10, opensAt: "2026-11-01", expiresAt: "2026-12-01", claimed: true },
  ], "2026-12-23T12:00:00Z");
  assert.equal(r.orbits[0].state, "expired-reclaimable");
  assert.equal(r.orbits[1].state, "expiring-soon");
  assert.equal(r.totalsByState["expired-reclaimable"], 40);
  assert.equal(r.needsHumanNow, 2);
  assert.match(r.note, /signs nothing|Nothing here signs/);
});
ok("reclaim radar flags broken rows first", () => {
  const r = S.reclaimRadar([{ name: "Bad", amount: -1, opensAt: "x", expiresAt: "y" }], "2026-12-23T12:00:00Z");
  assert.equal(r.orbits[0].state, "broken-row");
});
ok("reserve fee plan states full lock and stroop floor", () => {
  const r = S.reserveFeePlan({ count: 25, amountEach: 20, claimantsPerEntry: 2 });
  assert.equal(r.ok, true); assert.equal(r.totalSentXlm, 500);
  assert.equal(r.reserveLockedXlm, 25); assert.equal(r.baseFeeFloorStroops, 5000);
  assert.equal(S.reserveFeePlan({ count: 0, amountEach: 20 }).ok, false);
});
ok("cycle surfaces wired, menu arrow, testnet honest, no em dash", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.match(html, /id="cycle-tools"/); assert.match(html, /Reclaim radar/);
  assert.match(html, /href="#cycle-tools"/); assert.match(html, /testnet/);
  assert.doesNotMatch(html, /\u2014/);
});
console.log(n + "/" + n + " cycle tests pass");
