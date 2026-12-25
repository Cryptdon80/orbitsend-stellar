const assert = require("assert");
const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
const start = html.indexOf('id="proof-of-functionality"');
const section = html.slice(start, html.indexOf('id="docs"', start));
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok", name); };

t("proof of functionality section visible with three states in order", () => {
  assert.ok(start > -1, "section exists");
  assert.match(section, /<h2 id="proof-functionality-heading">Proof of Functionality<\/h2>/);
  const real = section.indexOf("Actually implemented and tested");
  const sample = section.indexOf("In this build");
  const notYet = section.indexOf("Roadmap");
  assert.ok(real > -1 && sample > real && notYet > sample, "three states in order");
  assert.equal((section.match(/pf-state pf-state-/g) || []).length, 3);
  assert.ok(!section.includes("hidden"), "section is not hidden");
  assert.match(css, /\.pf-state-grid/);
});

t("proof section states testnet lifecycle, PIN, encrypted note, manual reclaim", () => {
  assert.match(section, /Real Stellar testnet claimable balance lifecycle/);
  assert.match(section, /early claim rejected by the network, early reclaim rejected/);
  assert.match(section, /PIN protected claim is the default in link mode/);
  assert.match(section, /private note is encrypted on the sender device with AES-GCM/);
  assert.match(section, /Reclaim is manual\. After expiry the sender must sign the reclaim/);
});

t("proof section states sample and not yet honestly, no em dash", () => {
  assert.match(section, /testnet play money/);
  assert.match(section, /plan only\. Nothing in them sends, claims or moves money/);
  assert.match(section, /Native XLM on Stellar testnet/);
  assert.match(section, /Gasless claim, hosted relayer and fee bump path are the mainnet roadmap/);
  assert.match(section, /Gasless claim, hosted relayer and fee bump path are the mainnet roadmap/);
  assert.match(section, /No automatic reclaim/);
  assert.ok(!section.includes("\u2014"), "no em dash in proof copy");
});

t("menu stays words with arrows", () => {
  const menu = html.slice(html.indexOf('class="menu"'), html.indexOf("</div>", html.indexOf('class="menu"')));
  assert.ok((menu.match(/menu-arrow/g) || []).length >= 10, "menu arrows present");
  assert.match(menu, /<span>Proof<\/span>/);
});

t("menu button shows X when open and hamburger when closed", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.match(html, /id="burger" aria-label="Open menu" aria-expanded="false" aria-controls="menu"/);
  assert.match(html, /class="burger-icon-open"/);
  assert.match(html, /class="burger-icon-close"[^>]*><path d="M18 6 6 18M6 6l12 12"\/>/);
  assert.match(css, /\.burger\[aria-expanded="true"\] \.burger-icon-open\{display:none\}/);
  assert.match(css, /\.burger\[aria-expanded="true"\] \.burger-icon-close\{display:block\}/);
  assert.match(app, /aria-label", open \? "Close menu" : "Open menu"/);
  assert.match(app, /event\.key === "Escape" && menuIsOpen\(\)/);
  assert.match(app, /\$\("menu"\)\.addEventListener\("click", \(event\) => \{[\s\S]*?setMenu\(false\);/);
});

console.log(n + "/" + n + " proof tests pass");
