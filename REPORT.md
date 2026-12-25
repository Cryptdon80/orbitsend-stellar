# OrbitSend own pages 2026-12-25

DoN: Orbit nav icons should have its own pages. Normal nav preserved.

- Normal sticky top bar kept: brand left, desk links, Stellar testnet pill, theme switch, burger on mobile. No sidebar, no dual row, no two row header.
- Modern SVG icon added to every desk and menu nav item.
- Own pages, one at a time: Home (hero plus judge), Send, My Orbits, Claim, Proof (proof, audit, proof of functionality), How it works, Security (security, fees, threat model), Tools (planner, reclaim radar), Docs.
- Routes #/home #/send #/orbits #/claim #/proof #/how #/security #/tools #/docs, sub anchors like #/proof/refund-proof. Legacy #send style anchors route to the page and replace the hash. Back button works.
- Claim safety: a hash carrying claim= opens the Claim page and is never rewritten, so claim links and PIN links keep working.
- Single active nav item with aria-current, menu closes on tap, scroll resets to top per page, sub anchor lands below the bar.
- Hero, orbit 3D canvas, dashboard, colours, Other purpose box, clean copy and all features preserved. Built on sweep build.

Verified locally:
- npm test: core 65, super 6, proof 5, cycle 4, pages 4, all pass.
- Headless Chromium mobile 390x844 screenshots home and send visually checked, desktop 1440x950 nav icons one row, 3D orbit present.
- Dump DOM #/proof: data-orbit-page proof, send hidden, proof visible, one aria-current.

Files: orbitsend-pages.zip flat root index.html at root, supersedes orbitsend-sweep20261225.zip.
Parent deploy: Cryptdon80/orbitsend-stellar extract workflow, verify live https://cryptdon80.github.io/orbitsend-stellar/ mobile each nav icon opens only its page, burger menu closes, claim link still opens Claim, update DoraHacks writeup, email stillj046@gmail.com.
