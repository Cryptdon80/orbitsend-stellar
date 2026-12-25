const fs = require("fs");
const path = require("path");
const assert = require("assert");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const js = fs.readFileSync(path.join(root, "pages.js"), "utf8");
const css = fs.readFileSync(path.join(root, "pages.css"), "utf8");
let n = 0;
function t(name, fn) { fn(); n++; console.log("ok " + name); }

t("pages assets wired, normal nav preserved", () => {
  assert.match(html, /pages\.css\?v=pages1225/);
  assert.match(html, /pages\.js\?v=pages1225/);
  assert.match(html, /<header class="top">/);
  assert.match(html, /<nav class="desk" aria-label="Main">/);
  assert.match(html, /id="burger"/);
  assert.doesNotMatch(html, /nav15|sidebar/i);
});
t("every nav destination has its own page", () => {
  for (const p of ["home","send","orbits","claim","proof","how","security","tools","docs"])
    assert.ok(js.includes(p + ":"), p);
  for (const a of ["refund-proof","threat-model","fees","audit","cycle-tools","super-tools"])
    assert.ok(js.includes('"' + a + '"') || js.includes(a + ":"), a);
});
t("claim secret fragment never rewritten, opens claim page", () => {
  assert.match(js, /claim=\/\.test\(hash\)/);
  assert.match(js, /show\("claim", "claim", false\)/);
});
t("single active nav and page hiding", () => {
  assert.match(js, /aria-current/);
  assert.match(css, /\.page-hidden\{display:none!important\}/);
  assert.match(js, /scrollTo\(\{ top: 0/);
});
console.log(n + "/" + n + " pages tests pass");
