const assert=require('assert');const fs=require('fs');
const html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('reviewfix-late.css','utf8'),js=fs.readFileSync('app.js','utf8');
assert.match(html,/class="judge-link" id="judgeBtn"/);assert.doesNotMatch(html,/btn ghost" id="judgeBtn"/);
assert.match(html,/id="dashCopy" type="button" disabled/);assert.match(html,/No claim link yet/);
assert.match(js,/syncDashCopy/);assert.match(css,/qr-pending/);
assert.match(html,/explorer\/testnet\/tx\//);console.log('orbitsend reviewfix ok');
