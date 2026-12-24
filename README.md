# OrbitSend

Send now. Arrive when it matters. OrbitSend is a scheduled irrevocable
transfer: XLM sealed in a Stellar claimable balance until the date you
choose. Micro vesting tranches, savings locks, milestone payouts, birthday,
rent and school fees on the due date. The sender cannot pull it back before
expiry and the receiver cannot claim before release. The receiver claims
with one link, no wallet needed first. Nobody claims, the sender reclaims
after expiry. Stellar enforces every rule with claim predicates. There is
no OrbitSend server holding funds. A time lock enforces dates only: it
cannot verify work delivery or identity, and this is not a will, inheritance
or estate tool.

Built for Stellar Hacks: Full Orbit on DoraHacks, deadline 29 Dec 2026.

## Who it is for

Anyone paying on a schedule without a custodian: a founder vesting small
tranches to a contributor, a saver locking money away from themselves until
a goal date, a client releasing a milestone payout on the agreed date, or
family support where the receiver has no wallet and no seed phrase. Each
tranche or milestone is its own orbit with its own release and expiry.

## How it works

1. Sender creates a demo wallet in the browser, funded by Friendbot on testnet.
2. Sender names the receiver, picks an amount and a claim window.
3. One transaction creates a claimable balance with two claimants:
   - receiver, predicate: claim before expiry
   - sender, predicate: NOT before expiry, so reclaim only after expiry
4. Receiver opens the claim link. A wallet is created in their browser, funded
   for the demo, and the claim transaction moves the XLM.
5. Nobody claims: after expiry the sender reclaims. Before expiry the network
   itself rejects the reclaim.

## Verified on Stellar testnet, 2026-12-23

Real proof run, `npm run demo:testnet`:

- Create orbit, 25 XLM: https://stellar.expert/explorer/testnet/tx/48f62195eb15b4e3f6c5cedc6158d1b40f079b2081685b4b7cbf5b1bd444c2d9
- Early sender reclaim: rejected by the network, `op_cannot_claim`
- Receiver claim: https://stellar.expert/explorer/testnet/tx/ea612cff4a38e3f338f3d5ce03f0475b036a800e5792333740ce73a11163d15a
- Balance id: `0000000072497f3388d9a6b48a43c4816926a0e3bd288b1da9eb673c9c9601856bf1cf64`

## Run it

```bash
npm install
npm start          # serves http://localhost:4176
npm test           # 63 core tests
npm run demo:testnet   # sealed judge flow, about 2 minutes. Prints hashes
```

No environment variables. No API keys. The Stellar SDK browser bundle is
vendored in `vendor/` so the page works from a plain static host. Horizon
testnet and Friendbot are the only network services.

The page opens dark, a deep space orbit scene with a violet nebula glow, a
typing line under the headline, and a glass product panel beside it. The
bare sun and moon toggle switches to a pale lavender light theme. The dashboard shows
live orbit status, the expiry countdown, the claim link panel, and the
verified proof rows above. No sign in is needed to look around. Connect a
demo wallet only when ready to send. The claim link panel shows a real scannable QR code
(vendored qrcode-generator, MIT) plus copy and WhatsApp share. The QR
carries the claim secret, so it is shared privately like the link.

Judge path: press Judge mode. It funds a demo wallet, creates a sealed
25 XLM orbit opening in 2 minutes, proves early claim and early reclaim are
rejected by the network, claims at opening with link key rotation, then
reclaims a second unclaimed orbit after expiry. Every hash lands in Proof.

## Proof and roadmap

- Testnet only. Mainnet needs sponsored reserves or an anchor cash out partner
  so receivers never buy XLM first.
- XLM only. USDC needs a trustline on the receiver account before claiming.
- The claim link is a bearer link, like cash in an envelope. The receiver
  secret sits in the URL fragment, which browsers do not send to servers, but
  anyone holding the link can claim. The UI says this plainly. Production path:
  passkey smart account plus one time code.
- The claim is not gasless. Link mode pre funds the claim fee inside the
  2 XLM receiver account funding. Sponsored reserves are the mainnet path
  and are not implemented in this testnet build.
- Demo wallet secret lives in session storage for the tab only. Never paste a
  real secret key into any website, including this one. It never asks.

## Code map

- `core.js` pure rules, validation, countdown, claim link codec. Unit tested.
- `app.js` Horizon and Friendbot calls, wallet, create, claim, reclaim, proof
  ledger, orbit canvas scene.
- `scripts/demo-testnet.js` headless proof run judges can repeat.
- `RESEARCH.md` winners research, rubric, concept choice, limits.
- `DEMO.md` 90 second demo script.

## Licence

MIT. Stellar SDK bundle in `vendor/` keeps its own licence file beside it.

## Time capsule orbits
Choose when it opens. Stellar enforces release, expiry and sender reclaim with claim predicates in one transaction. Optional private note: AES-GCM encrypted in the sender browser under a fresh random key, ciphertext in the claim payload, key only in the URL fragment, only its SHA-256 hash commitment stored on chain as memo.


## Master prompt build, 2026-12-23

Shipped from both OrbitSend master prompts, static browser architecture,
no backend, no custody, Horizon testnet only:

- Judge mode: sealed 2 minute lock, early claim and reclaim rejected live,
  claim at opening, second orbit reclaimed after expiry.
- One creation transaction funds the receiver account (2 XLM) and creates
  the claimable balance. Review box shows amount, funding, 0.5 XLM entry
  reserve locked, fees and total debit before signing, with a bearer link
  acknowledgement.
- Presets: birthday, rent, school fees, creator payout, family support.
  Exact opening and expiry date time pickers in local time.
- Receiver modes: claim link for no wallet yet, or lock to an existing
  Stellar address. At claim, the link key is retired in the same
  transaction (master weight 0, fresh device signer), or funds move
  straight to the receiver own address.
- Private note with salt: SHA-256(note|salt|receiver) memo hash on chain,
  note AES-GCM encrypted client side, ciphertext in the link payload and
  saved metadata, key only in the link fragment (k= after #), claim page
  decrypts locally and verifies the hash. Wrong or missing key shows a
  locked note. The key is never logged, stored, or sent to a server, and
  the claim page loads no analytics.
- My Orbits dashboard with search, state filters, total in orbit and
  Horizon refresh. Metadata only, claim secrets never stored.
- Public Track verify for any balance id, predicates shown raw.
- Freighter connect for senders who have it, demo wallet for judges.
- Real QR code, WhatsApp share, toasts, security and docs sections,
  proof and roadmap on page.

Verified sealed judge flow on testnet, 2026-12-23, `npm run demo:testnet`:

- Sealed create, receiver funded same transaction: https://stellar.expert/explorer/testnet/tx/48e66e00bf51e952163a8778415b414fb71ada7bd6e5f5df9df4b66bc30c775d
- Early claim: rejected, `op_cannot_claim`. Early reclaim: rejected, `op_cannot_claim`
- Claim after release, link key retired: https://stellar.expert/explorer/testnet/tx/c06d63272752ec0eff21a13942b82e9fc973c88e872b96bff1a88394618aaf08
- Receiver balance after claim 26.99997 XLM, signers: fresh key weight 1, link key weight 0
- Unclaimed orbit reclaimed after expiry: https://stellar.expert/explorer/testnet/tx/dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123

Proof and roadmap: testnet only, XLM only, bearer link until claimed, time
locks cannot confirm delivery of work, lost link means sender reclaims
after expiry. Mainnet path: sponsored reserves, USDC trustlines, anchor
cash out, recipient bound authorization. Freighter path is implemented
against the extension API but was on the roadmap tested in this sandbox, the
demo wallet path is the verified judge route.

## Arena review fixes, 2026-12-23

Four fixes from top model review, implemented and unit tested (35/35):

1. Note encryption key fragment. `core.js` `encryptNote` and `decryptNote`
   use WebCrypto AES-GCM with a fresh random 256 bit key and 12 byte IV per
   note. Plaintext is JSON of note plus salt. The claim link is
   `#claim=<payload>&k=<key>`: ciphertext inside the payload, key only in
   the fragment. Saved My Orbits metadata holds ciphertext, never the key
   or plaintext. The memo hash commitment is unchanged, so the claim page
   rechecks SHA-256(note|salt|receiver) after local decryption. Missing or
   wrong key, or tampered ciphertext or IV, shows an honest locked note and
   the money claim still works. Legacy plaintext note links still display,
   labelled legacy.
2. Sponsored reserve fee explanation. The review box and Security section
   now break down the 2 XLM receiver funding (1 XLM account minimum stays
   locked, 1 XLM buffer), the 0.5 XLM entry reserve locked from the sender
   and released back on claim or reclaim, base fees per operation, total
   debit, who pays the claim fee in each mode, receiver net after claim
   fee, and the reclaim fee. The claim is stated as not gasless. Sponsored
   reserves are documented as the mainnet path, not implemented on testnet.
3. Positioning. Copy and presets now lead with micro vesting, savings lock
   and milestone payout, plus birthday, rent and school fees, in scheduled
   irrevocable transfer language. No inheritance or estate claims. The page
   states plainly that a time lock cannot verify work delivery.
4. Recovery kit. Sender and receiver can download or print a plain text kit
   from the link card, claim card, or My Orbits: balance id, release and
   expiry dates, explorer and Horizon links, the claim link with a bearer
   warning where available, lost link equals sender reclaim after expiry,
   backup guidance for the full fragment including the note key, and open
   claim or reclaim instructions if the site is down. No raw private key is
   included by default. Including one needs an explicit tick plus confirm
   and the kit carries a warning at the top and beside the key.


Fresh proof run after these fixes, 2026-12-23, `npm run demo:testnet`:
note encrypted AES-GCM locally, decrypt verified, tamper rejected, key not
printed. Sealed create https://stellar.expert/explorer/testnet/tx/40161636e629bea4be8b01a02569fa6c835718b651507fc6ccb8ac764cf89e4b
Early claim and early reclaim both rejected, op_cannot_claim. Claim after
release with link key retired https://stellar.expert/explorer/testnet/tx/3556ff34c9572793e20d04740a49c0f915a6a4ffffbf0b24dd38e949a2003572
Receiver balance 26.99997 XLM, fresh signer weight 1, link key weight 0.
Unclaimed orbit reclaimed after expiry https://stellar.expert/explorer/testnet/tx/f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2

Still not done, honestly: no live deploy, no DoraHacks submission, Judge
mode on the roadmap verified in a browser after these changes, no demo video,
Freighter path on the roadmap tested. See CHANGELOG.md.

## Second Arena review fixes, 2026-12-23

Five fixes from the second top model review. No deploy, no submission, no
new on chain claim. Testnet native XLM only, dark orbit design kept, no
em dash in product copy.

1. Recovery threat model demo. The Security section now has a tappable
   demo driven by `RECOVERY_THREATS` in `core.js`: lost link, leaked link,
   truncated fragment, site down, sender wallet lost, receiver device lost
   after claiming, and a claim sent in the boundary second. Each row says
   who can act, what happens to the money, what happens to the private
   note, how recovery works, and how to prevent it. No row promises a
   reset that does not exist.
2. Crypto spec proof. `CRYPTO_SPEC` in `core.js` states the note scheme
   once: AES-GCM, fresh random 256 bit key, 12 byte IV, 128 bit tag,
   plaintext JSON of note plus 16 byte salt, ciphertext in the payload,
   key only in the fragment, SHA-256(note|salt|receiver) memo hash, no
   additional authenticated data. The Security section can run a local
   proof on a sample note without showing the key. Tests check actual IV
   and ciphertext sizes, ciphertext equals plaintext plus the 16 byte
   tag, and commitment binding to note, salt and receiver.
3. Ledger boundary tests. `ledgerBoundary` encodes the exact predicate
   seconds: release minus 1 sealed, release claimable, expiry minus 1
   last claim second, expiry receiver closed and sender reclaim open.
   The page demo walks seconds 99, 100, 199 and 200 for a demo orbit and
   states that Stellar ledger close time decides, not the page clock.
   Amount validation now rejects finer than one stroop instead of
   silently rounding, with min, cap and 7 decimal boundary tests.
4. Unlock notification prepared. Sender, receiver and My Orbits can
   prepare an unlock reminder: a calendar file with a 15 minute alert,
   plus copyable text. It is made on the device, nothing is sent, no
   email or phone number is collected, and there is no push service in
   this build. The reminder deliberately contains no claim link and no
   secret, because calendars sync and get shared.
5. SAC proof honest. The Proof section now states the scope plainly:
   native XLM on testnet in a classic claimable balance, proved by the
   Horizon record and transaction hashes. No SAC is deployed or called,
   there is no SAC or Soroban contract id, no USDC and no mainnet.
   `proofScope()` in `core.js` carries the same facts for tests. SAC
   proof would require a published contract id, the asset it wraps, and
   invocation hashes. Until then it is a future option, not a feature.

Tests: 44/44 core tests pass.

Still not done, honestly: no live deploy, no DoraHacks submission, Judge
mode on the roadmap verified in a browser after these changes, no demo video,
Freighter path on the roadmap tested, no SAC, no USDC, no mainnet, no sent
unlock notification. See CHANGELOG.md.

## Third Arena review fixes, 2026-12-23

Four fixes from the third top model review. No deploy, no submission, no
new on chain claim. Existing dark orbit design, flows and verified
hashes preserved. Testnet native XLM only, no em dash in product copy.

1. Dual predicate proof document. The Proof section and
   `dualPredicateProof()` in `core.js` tie each branch to its testnet
   evidence. Receiver predicate AND(NOT(before release), before expiry),
   sender predicate NOT(before expiry). Before release both branches
   rejected, op_cannot_claim, and no hash is invented for a rejected
   transaction because Stellar does not include it in a ledger. Claim
   after release:
   https://stellar.expert/explorer/testnet/tx/c06d63272752ec0eff21a13942b82e9fc973c88e872b96bff1a88394618aaf08
   Sender reclaim after expiry, proved twice:
   https://stellar.expert/explorer/testnet/tx/dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123
   https://stellar.expert/explorer/testnet/tx/f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2
   Sealed create and first run hashes are in the same document. Tests
   check hash formats and that the truth table matches the exact ledger
   boundary logic.
2. ECDH note option, implemented and tested, honest about limits. The
   receiver can make a P-256 key pair on the page, share only the public
   key, and the sender picks the ECDH note option in the send form. The
   note is encrypted in the sender browser with a fresh ephemeral key
   per note: ECDH P-256, HKDF-SHA256, AES-GCM. Ciphertext plus ephemeral
   public key travel in the link payload, and no note key rides in the
   fragment. The claim page opens it only when the receiver pastes their
   private key JWK, used in memory on that device, cleared after use,
   never stored, logged or sent. A bad public key fails before any
   transaction is built, so no money moves. Proof and roadmap: P-256 through
   WebCrypto, not X25519, no reuse of the Stellar ed25519 secret, the
   sender still knows the note, a leaked link cannot read the note but
   can still claim the money, and a lost private key locks the note
   forever while the money claim still works. The link key note stays
   the default. `ECDH_SPEC`, `generateEcdhNoteKeyPair`,
   `encryptNoteEcdh` and `decryptNoteEcdh` in `core.js` carry the scheme
   and the tests: round trip, wrong key, tamper, swapped ephemeral key,
   bad public key, fresh ephemeral per note, no fragment key.
3. Sponsored reserves explanation proof. The Security section and
   `sponsoredReservesProof()` in `core.js` show the exact current maths
   for a 25 XLM link orbit (27.50002 XLM total debit, 2 XLM receiver
   funding, 0.5 XLM entry reserve locked and released, claim not
   gasless), what the sponsored path would change (begin and end
   sponsoring operations, sponsor locks 1.5 XLM, no gift funding, sender
   debit about 25.00004 XLM), and the proof standard before anyone may
   claim it: a testnet hash with the sponsoring operations, a Horizon
   account record showing sponsored reserves with no gift funding, and a
   claim or reclaim hash releasing the sponsor liability. Sponsored
   reserves cover reserves, not fees, so a gasless claim would also need
   a fee bump. No sponsored transaction hash exists in this build, so
   sponsored reserves stay a documented mainnet path, not a feature.
   Revocation and sponsor budget risks are stated on the page.
4. Blinded notification prepared, no secrets. Sender, receiver and My
   Orbits can prepare a blinded reminder beside the plain unlock
   reminder: a calendar file with a 15 minute alert plus copyable text,
   generic title and body, opening and expiry times, and a one way tag
   from SHA-256 of the balance id. No amount, no name, no balance id, no
   addresses, no category, no note, no claim link, no secret. Prepared
   on the device, sent by nobody, no contact details collected. The
   calendar provider still sees the generic text and the times, and
   someone who already knows the balance id could match the tag, so
   blinded means detail free, not anonymous. `blindedNotification()` in
   `core.js` is tested for leaks, determinism and sender or receiver
   wording.

Tests: 50/50 core tests pass.

Still not done, honestly: no live deploy, no DoraHacks submission, Judge
mode on the roadmap verified in a browser after these changes, no demo video,
Freighter path on the roadmap tested, no SAC, no USDC, no mainnet, no
sponsored reserves transaction, no sent unlock or blinded notification.
See CHANGELOG.md.

## Fourth Arena review fixes, 2026-12-23

Three fixes. No deploy, no submission, no new transaction, no funds
spent. Existing verified testnet hashes reused exactly. Hamburger menu
arrows kept, no bottom duplicate navigation, no em dash, modern SVG
icons. Testnet native XLM only.

1. Complete unclaimed refund lifecycle proof. The Proof section now has
   a dedicated Refund proof card, reachable from the hamburger menu,
   driven by `refundLifecycleProof()` and `refundEconomics()` in
   `core.js` with a static fallback carrying the same hashes. Seven
   transitions: CREATE to SEALED, early claim rejected, early reclaim
   rejected, claim branch, expiry second, EXPIRED to RECLAIMED, and
   terminal deletion with entry reserve release. Sealed create
   https://stellar.expert/explorer/testnet/tx/48e66e00bf51e952163a8778415b414fb71ada7bd6e5f5df9df4b66bc30c775d
   Arena create
   https://stellar.expert/explorer/testnet/tx/40161636e629bea4be8b01a02569fa6c835718b651507fc6ccb8ac764cf89e4b
   Claim after release
   https://stellar.expert/explorer/testnet/tx/c06d63272752ec0eff21a13942b82e9fc973c88e872b96bff1a88394618aaf08
   Arena claim
   https://stellar.expert/explorer/testnet/tx/3556ff34c9572793e20d04740a49c0f915a6a4ffffbf0b24dd38e949a2003572
   Sender reclaim after expiry, proved twice:
   https://stellar.expert/explorer/testnet/tx/dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123
   https://stellar.expert/explorer/testnet/tx/f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2
   Early claim and early reclaim were rejected with op_cannot_claim and
   have no hash, because a rejected transaction is not included in a
   ledger. Honest scope: claimed and reclaimed branches are separate
   testnet orbits from the same proof runs, since one balance can only
   land once. The refund is not automatic. After expiry the sender must
   submit claimClaimableBalance signed by the sender wallet, and if the
   sender does nothing the balance stays reclaimable with the 0.5 XLM
   entry reserve locked. Refund maths: a 25 XLM link orbit returns
   25 XLM plus 0.5 XLM reserve minus about 0.00001 XLM reclaim fee, but
   the 2 XLM receiver funding is not returned, net cost about
   2.00003 XLM. Address mode net cost is about 0.00002 XLM in fees.
   Tests assert every lifecycle hash is one of the already verified
   dual predicate hashes, so no hash can be invented here.
2. Permissionless relayer fallback and sponsored reserve disclosure.
   Security section card driven by `relayerFallbackDisclosure()`. What
   works today is permissionless self submission: signer submits
   claimClaimableBalance through this page, any wallet, any SDK or any
   Horizon endpoint with the recovery kit, no OrbitSend server or
   permission involved. A relayer design is disclosed, not claimed:
   claimant signs first, hands over only the signed transaction,
   relayer submits or fee bumps and pays the fee. A relayer cannot
   redirect funds, change amount, dates or predicates, claim or reclaim
   early, claim twice, or read the note. A relayer can refuse, delay or
   censor, including until expiry, and can see public metadata. Never
   hand a relayer the claim link, QR code, secret key, note key or ECDH
   private key. Sponsored reserves stay separate and unimplemented:
   sponsor would lock 1.5 XLM in link mode or 0.5 XLM in address mode,
   reserves are not fees, a gasless claim would still need a fee bump,
   and revocation and budget risks are stated. No hosted relayer, fee
   bump or sponsored transaction hash exists. Proof standard is listed
   before anyone may claim any of it.
3. Formal threat model page section. New Threat model section,
   reachable from the hamburger menu, driven by `formalThreatModel()`
   in `core.js`. Scope, assets, actors, trust boundaries, six
   invariants (no early claim, no early reclaim, at most one terminal
   landing, refund only to sender after expiry when the sender signs,
   no custody, conditional note confidentiality), an eleven row threat
   table with actor, impact, mitigation in this build and residual
   risk, plus non goals. Highest residual risks stated plainly: leaked
   link is cash and first claim wins, sender who kept the link can
   claim their own orbit after release in link mode, fake site or
   compromised device sits outside this code, lost keys have no reset,
   amount and timing stay public.

Tests: 55/55 core tests pass. Screenshot:
`screenshots/mobile-390-review98-4.png` at 390px.

Still not done, honestly: no live deploy of this build, no submission,
no hosted relayer, no fee bump path, no sponsored reserves transaction,
no SAC, no USDC, no mainnet, no automatic refund. Judge mode and
Freighter paths were not re-run live for this review, and no new
testnet transaction was made.

## Fifth Arena review fixes, 2026-12-23

Three fixes. No deploy, no submission, no new transaction, no funds
spent. Testnet native XLM only, hamburger arrows kept, no bottom
duplicate navigation, no em dash.

1. Gas and fee economics section, feeEconomics() in core.js. Stellar
   base fee 100 stroops (0.00001 XLM) per operation, surge pricing
   stated, reserve maths per claimable balance entry (0.5 XLM, released
   on claim or reclaim, ten live orbits lock 5 XLM) and per receiver
   account (2 base reserves, 1 XLM minimum inside the 2 XLM link mode
   funding). Cost table for create, claim and reclaim at 25 XLM in link
   and address mode, size examples at 1, 25, 250 and 1,000 XLM with
   overhead ratios, and a sponsored reserve capital model: sponsor
   locks 1.5 XLM per live link orbit, 150 XLM for 100 live orbits,
   cost is locked capital for the lock duration plus fees. Every figure
   is labelled testnet, mainnet pricing on the roadmap, and base fee and
   base reserve are named as validator voted network parameters to
   recheck before any mainnet use. Sponsored reserves and fee bump stay
   on the roadmap.
2. Anti-drain safeguards in core, SAFEGUARDS and safeguardCheck(), wired
   into validateSend and the send form. Cap 1,000 XLM per orbit, minimum
   1 XLM above the entry reserve and fees, maximum lock 365 days,
   minimum claim window 60 seconds, duplicate and idempotency guard
   over 10 minutes with a deterministic key saved in orbit metadata,
   rate caps of 10 orbits and 2,000 XLM per hour from this browser, and
   warning thresholds for large amounts at or above 250 XLM, small
   orbit overhead, locks over 90 days and claim windows under a day.
   Warnings render in the review box, large and long lock orbits ask a
   second confirmation, and an in flight guard blocks double submits.
   Tests prove each rejection. Scope stated on the page: checks
   are client side against this browser storage and bypassable outside
   this page.
3. Audit readiness. New SECURITY.md with audit scope, invariants I1 to
   I7, threat model reference, fee economics, safeguards, checklist,
   known limits and disclosure guidance, plus an Audit readiness
   section on the page driven by auditReadiness() in core.js. Status is
   stated plainly: not audited, not mainnet ready. Twelve checklist
   items split done, partial and not done, including security headers,
   Freighter re-verification and external audit as not done. Disclosure
   contact is an honest placeholder, no monitored inbox exists yet, and
   the page warns never to send secrets or claim links to anyone
   claiming to be support.

Tests: 63/63 core tests pass. Screenshot:
`screenshots/mobile-390-review98-5.png` at 390px.

Still not done, honestly: no live deploy of this build, no submission,
no external audit, no monitored disclosure contact, no security
headers, no sponsored reserves, fee bump or hosted relayer, no SAC, no
USDC, no mainnet. Judge mode and Freighter paths were not re-run live
for this review, and no new testnet transaction was made.


## PIN protected claim

Plain claim link is bearer cash: anyone holding it can claim once it
opens. PIN protected link is now the default in link mode. The claim
secret is encrypted on the sender device (PBKDF2-HMAC-SHA256, 600,000
iterations, 16 byte salt, AES-GCM 256) and the link carries only
ciphertext, so the link alone is useless. The sender shares the PIN
separately, never with the link. The PIN is never in the link, stored,
or sent to a server. Anyone with link plus PIN can claim, including the
sender, until claim rotation. A weak PIN can be brute forced offline
given time, use 8 to 12 digits. Lost PIN has no reset: receiver cannot
claim, sender reclaims after expiry. Address mode is recommended when
the receiver already has a wallet, because no shared secret exists.
Stellar testnet, native XLM only.

## Super build planner tools, 2026-12-23

Three planning tools in `super.js`, shown in the Planner tools section and linked from the menu. They plan only. Nothing sends, claims or moves money. PIN protected claim stays the default, PIN sent separately, never with the link, and the bearer warning is unchanged.

1. Tranche splitter. One amount becomes a schedule of separate orbits with their own open and expiry, stroop exact with the remainder on the last tranche. Entry reserve lock per tranche is stated.
2. Batch orbit planner. CSV rows for prizes, payroll or school fees are checked line by line for amount, date order, duplicates and the demo cap before anything is sent.
3. Receiver readiness card. Phase, next action and what to have ready in the receiver timezone. It never asks for the claim link or the PIN.

Tests: `tests/super.test.js`, included in `npm test`. Testnet only, deadline Dec 29, 2026 for Stellar Hacks Full Orbit.
