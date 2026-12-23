const assert = require("assert");
const fs = require("fs");
const path = require("path");
const S = require("../super.js");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok", name); };

t("tranche plan splits stroop exact with remainder on last", () => {
  const r = S.tranchePlan({ total: 100, count: 3, firstOpen: "2027-01-15", intervalDays: 30, claimWindowDays: 14 });
  assert.equal(r.ok, true);
  assert.deepEqual(r.tranches.map((x) => x.amountXlm), ["33.3333333", "33.3333333", "33.3333334"]);
  assert.equal(r.totalXlm, "100");
  assert.equal(r.reserveLockedXlm, "1.5");
  assert.ok(r.tranches[1].opensAt > r.tranches[0].opensAt);
  assert.ok(r.tranches[0].expiresAt > r.tranches[0].opensAt);
  assert.match(r.note, /Plan only/);
});

t("tranche plan rejects bad inputs", () => {
  assert.equal(S.tranchePlan({ total: 0, count: 4, firstOpen: "2027-01-15", intervalDays: 30, claimWindowDays: 14 }).ok, false);
  assert.equal(S.tranchePlan({ total: 100, count: 99, firstOpen: "2027-01-15", intervalDays: 30, claimWindowDays: 14 }).ok, false);
  assert.equal(S.tranchePlan({ total: 100, count: 4, firstOpen: "nope", intervalDays: 30, claimWindowDays: 14 }).ok, false);
});

t("batch plan validates rows, duplicates and totals", () => {
  const r = S.batchPlan([
    "name, amount, opens, expires",
    "Mama in Ibadan, 25, 2027-01-10, 2027-02-10",
    "Tunde school fees, 40, 2027-01-12, 2027-02-12",
    "Mama in Ibadan, 25, 2027-01-10, 2027-02-10",
    "Prize winner, 15, 2027-01-10, 2027-01-01",
    "Big spender, 5000, 2027-01-10, 2027-02-10"
  ].join("\n"));
  assert.equal(r.validCount, 2);
  assert.equal(r.invalidCount, 3);
  assert.equal(r.totalXlm, "65");
  assert.equal(r.reserveLockedXlm, "1.0");
  assert.match(r.rows[2].errors.join(" "), /duplicate/);
  assert.match(r.rows[3].errors.join(" "), /expiry must be after open/);
  assert.match(r.note, /PIN sent separately/);
});

t("readiness card phases and PIN guidance, no secrets asked", () => {
  const base = { opensAt: "2027-01-10T09:00:00Z", expiresAt: "2027-02-10T09:00:00Z", mode: "pin", timeZone: "Africa/Lagos" };
  const sealed = S.readinessCard({ ...base, now: "2027-01-01T09:00:00Z" });
  assert.equal(sealed.phase, "sealed");
  assert.match(sealed.nextAction, /rejected by the network/);
  assert.match(sealed.haveReady.join(" "), /separate message/);
  assert.match(sealed.warning, /Lost PIN has no reset/);
  const open = S.readinessCard({ ...base, now: "2027-01-20T09:00:00Z" });
  assert.equal(open.phase, "open");
  const expired = S.readinessCard({ ...base, now: "2027-03-01T09:00:00Z" });
  assert.equal(expired.phase, "expired");
  assert.match(expired.nextAction, /Only the sender can reclaim/);
});

t("readiness card bearer warning for plain link, address mode safest", () => {
  const base = { now: "2027-01-20T09:00:00Z", opensAt: "2027-01-10T09:00:00Z", expiresAt: "2027-02-10T09:00:00Z" };
  assert.match(S.readinessCard({ ...base, mode: "link" }).warning, /bearer cash/);
  assert.match(S.readinessCard({ ...base, mode: "address" }).warning, /No shared secret/);
  assert.equal(S.readinessCard({ now: 1, opensAt: "x", expiresAt: "y" }).ok, false);
});

t("super tools wired in page and menu, honest labels, no em dash", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(__dirname, "..", "super.js"), "utf8");
  assert.match(html, /id="super-tools"/);
  assert.match(html, /href="#super-tools"><span>Planner tools<\/span>/);
  assert.match(html, /src="super\.js(\?[^"]*)?"/);
  assert.match(html, /They plan only\. Nothing here sends/);
  assert.match(html, /PIN protected claim remains the default/);
  assert.match(html, /screenshots\/mobile-390-pin-claim\.png/);
  assert.ok(!html.includes("\u2014"), "index has no em dash");
  assert.ok(!js.includes("\u2014"), "super.js has no em dash");
});

console.log(n + "/" + n + " super tests pass");
