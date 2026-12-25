# OrbitSend evolution log

## 2026-12-23, super build planner tools

Tranche splitter, batch orbit planner and receiver readiness card in super.js with tests. Plan only, nothing sends. PIN claim default and bearer warning unchanged.

## 2026-12-23, PIN protected claim, bearer link fix

Reviewer concern answered: anyone holding a plain claim link can claim
once it opens. Now PIN protected link is the default in link mode. The
claim secret is encrypted on the sender device with PBKDF2-HMAC-SHA256,
600,000 iterations, 16 byte salt, AES-GCM 256. The link carries only
ciphertext, so a leaked link alone is useless. Sender shares the PIN
separately, never with the link. Receiver enters the PIN on the claim
page, secret decrypts on their device, claim and key rotation unchanged.
Address mode labelled recommended when the receiver has a wallet, no
shared secret at all. Plain link stays available and stays labelled
bearer cash with the red warning and share confirmation. Proof
on page: link plus PIN can claim, weak PIN can be brute forced offline,
lost PIN has no reset, sender reclaims after expiry. Testnet XLM only.
Tests 65/65. Screenshot screenshots/mobile-390-pin-claim.png.

## 2026-12-23, fifth Arena review fixes

Three fixes.  Testnet native XLM only, hamburger arrows kept with two new
entries, Fees and safeguards and Audit readiness, no bottom duplicate
navigation, no em dash.

1. Gas and fee economics section and feeEconomics() in core.js. Base
   fee 100 stroops (0.00001 XLM) per operation with surge pricing
   stated, reserve maths per claimable balance entry and receiver
   account, create, claim and reclaim cost table at 25 XLM for link
   and address mode, size examples with overhead ratios, sponsored
   reserve capital model at 1.5 XLM locked per live link orbit.
   Figures labelled testnet, mainnet pricing on the roadmap, validator voted
   parameters named. Sponsored reserves and fee bump unimplemented, no
   hash claimed.
2. Anti-drain safeguards, SAFEGUARDS and safeguardCheck() in core.js,
   enforced in validateSend and the send form: 1,000 XLM cap per
   orbit, 1 XLM minimum above reserve and fees, 365 day maximum lock,
   60 second minimum claim window, duplicate and idempotency guard
   over 10 minutes, 10 orbits and 2,000 XLM per hour rate caps,
   warning thresholds rendered in the review box, second confirmation
   for large and long lock orbits, in flight double submit guard.
   Client side only and bypassable outside this page, stated on the
   page. One older boundary test updated: a 1 second claim window is
   now rejected by design.
3. Audit readiness: SECURITY.md audit scope document and in app Audit
   readiness section from auditReadiness() in core.js. Audit roadmap and
   not mainnet ready, stated plainly. Twelve item checklist split
   done, partial and not done, invariants I1 to I7, security scope,
   threat model link, disclosure contact on the roadmap with
   no monitored inbox yet.

Tests: 63/63 core tests pass, 8 new. Screenshot
screenshots/mobile-390-review98-5.png at 390px.

Open blockers: live deploy of this build, submission, external audit,
monitored disclosure contact, security headers, Judge mode and
Freighter live re-verification, hosted relayer or fee bump or sponsored
reserves proof if ever scoped, SAC or USDC or mainnet work.

## 2026-12-23, fourth Arena review fixes

Three fixes.  Existing verified hashes reused exactly, hamburger arrows kept,
no bottom duplicate navigation, no em dash.

1. Complete unclaimed refund lifecycle proof in the Proof section and
   refundLifecycleProof() plus refundEconomics() in core.js. Seven
   transitions from CREATE to SEALED through early claim and early
   reclaim rejected op_cannot_claim with no invented hash, claim branch
   c06d63272752ec0eff21a13942b82e9fc973c88e872b96bff1a88394618aaf08,
   expiry second, sender reclaim after expiry proved twice
   dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123 and
   f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2,
   then terminal deletion and entry reserve release. Claimed and
   reclaimed branches are separate orbits from the same proof runs,
   stated on the page. Refund is not automatic, sender must sign after
   expiry. Link mode 2 XLM receiver funding is not returned, net cost
   of a refunded 25 XLM link orbit about 2.00003 XLM.
2. Permissionless relayer fallback and sponsored reserve disclosure in
   the Security section and relayerFallbackDisclosure() in core.js.
   Self submission through any wallet, SDK or Horizon endpoint works
   today with the recovery kit. Hosted relayer, fee bump and sponsored
   reserves are disclosed as design only, with what a relayer cannot
   do, censorship and delay risk, never hand over link or keys, sponsor
   lock maths, revocation risk and the hash based proof standard. No
   relayer or sponsored hash exists and none is claimed.
3. Formal threat model section and formalThreatModel() in core.js.
   Assets, actors, trust boundaries, six invariants, eleven threats
   with mitigation and residual risk, and non goals. Bearer link,
   sender keeping the link, phishing, device compromise, Horizon
   availability, relayer censorship, lost keys, boundary races, public
   metadata, sender error and testnet reset all named.

Tests: 55/55 core tests pass. Screenshot
screenshots/mobile-390-review98-4.png at 390px.

Open blockers: live deploy of this build, submission, hosted relayer
or fee bump or sponsored reserves proof if ever scoped, SAC or USDC or
mainnet work, Judge mode and Freighter live re-verification.

## 2026-12-23, third Arena review fixes

Four fixes.  Existing
design, flows and verified hashes preserved.

1. Dual predicate proof document in the Proof section and
   dualPredicateProof() in core.js. Receiver AND(NOT(before release),
   before expiry), sender NOT(before expiry). Early claim and early
   reclaim rejected op_cannot_claim with no invented hash. Claim after
   release c06d63272752ec0eff21a13942b82e9fc973c88e872b96bff1a88394618aaf08.
   Sender reclaim after expiry proved twice:
   dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123 and
   f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2.
2. ECDH note option implemented and tested. Receiver P-256 key pair made
   on the page, public key shared, sender encrypts per note with fresh
   ephemeral ECDH plus HKDF-SHA256 plus AES-GCM, no note key in the link
   fragment. Claim page opens it with the receiver private key JWK pasted
   on device, cleared after use, never stored or sent. Bad public key
   fails before any transaction. Honest: not X25519, no Stellar secret
   reuse, sender knows the note, leaked link can still claim the money,
   lost private key locks the note. Link key note stays default.
3. Sponsored reserves explanation proof. sponsoredReservesProof() and the
   Security section show current reserve maths, the sponsored operations
   and sponsor lock of 1.5 XLM in link mode, the fee bump distinction,
   revocation and budget risks, and the hash based proof standard. No
   sponsored transaction exists, so it sits on the roadmap.
4. Blinded notification prepared, no secrets. Blinded calendar file and
   copyable text from sender, receiver and My Orbits: generic text,
   times and a one way tag only. No amount, name, balance id, addresses,
   note, claim link or secret. Prepared on device, sent by nobody.
   Detail free, not anonymous, and the page says so.

Tests: 50/50 core tests pass.

Open blockers: live deploy, DoraHacks submission, Judge mode live browser
verification after these changes, demo video, Freighter live test, SAC or
USDC or mainnet or sponsored reserves work if ever scoped with real
contract, trustline and sponsoring hash proof.


## 2026-12-23, second Arena review fixes

Five fixes. 

1. Recovery threat model demo in the Security section, driven by
   RECOVERY_THREATS in core.js: lost link, leaked link, truncated
   fragment, site down, sender wallet lost, receiver device lost after
   claiming, boundary second claim. Each row covers who can act, money,
   note, recovery and prevention. No reset is promised.
2. Crypto spec proof. CRYPTO_SPEC states AES-GCM 256 bit key, 12 byte IV,
   128 bit tag, 16 byte salt, JSON plaintext, fragment only key, SHA-256
   commitment, no additional authenticated data. Page can run a local
   sample proof without showing the key. Tests verify IV size, ciphertext
   equals plaintext plus tag, and commitment binding.
3. Ledger boundary logic and demo. ledgerBoundary covers release minus 1,
   release, expiry minus 1 and expiry exactly, with ledger close time as
   the deciding clock. Amounts finer than one stroop are rejected instead
   of silently rounded.
4. Unlock notification prepared. Calendar file with 15 minute alert plus
   copyable text from sender, receiver and My Orbits. Prepared on device,
   nothing sent, no contact details collected, no claim link or secret in
   the reminder.
5. SAC proof honest. Proof section and proofScope() state classic native
   XLM claimable balance on testnet only. No SAC, no Soroban contract id,
   USDC and mainnet on the roadmap.

Tests: 44/44 core tests pass.

Open blockers: live deploy, DoraHacks submission, Judge mode live browser
verification after these changes, demo video, Freighter live test, SAC or
USDC or mainnet work if ever scoped with real contract and trustline proof.

## 2026-12-23, Arena review fixes

Implemented four review fixes toward a stronger judging score. No deploy, no
submission, no claim that the score is reached.

1. Note encryption key fragment. Private notes are AES-GCM encrypted in the
   browser with WebCrypto, fresh random 256 bit key and IV per note.
   Ciphertext travels in the claim payload and saved metadata. The key
   travels only as the k= parameter of the URL fragment. The SHA-256
   commitment of note, salt and receiver stays on chain as the memo hash.
   The claim page decrypts locally, verifies the hash, and shows an honest
   locked note on missing or wrong key or tampered ciphertext. The key is
   never logged, stored, or sent to a server. The page loads no analytics.
   Legacy plaintext note links still display, labelled legacy.
2. Sponsored reserve fee explanation. Review box and Security section show
   receiver account funding, the 1 XLM account minimum, the 0.5 XLM entry
   reserve locked and released, base fees, total debit, who pays the claim
   fee in link and address mode, receiver net after claim fee, and reclaim
   fee. The claim is stated as not gasless. Sponsored reserves are the
   documented mainnet path, on the mainnet roadmap.
3. Positioning. Copy and presets lead with micro vesting, savings lock and
   milestone payout, plus birthday, rent and school fees, as a scheduled
   irrevocable transfer. No inheritance or estate claims. The page states
   that a time lock cannot verify work delivery.
4. Recovery kit. Downloadable and printable plain text kit for sender and
   receiver, also from My Orbits metadata. Balance id, dates, explorer and
   Horizon links, claim link with bearer warning where available, lost link
   equals sender reclaim after expiry, backup guidance for the full
   fragment, and site down claim or reclaim instructions. No raw private
   key by default. Explicit tick plus confirm adds one with warnings.

Tests: 35/35 core tests pass, including encrypt, decrypt, wrong key, missing
key, tampered ciphertext and IV, fresh key per note, fee clarity, kit
contents, and no analytics or key storage checks.


Fresh proof run after these fixes, 2026-12-23, `npm run demo:testnet`:
note encrypted AES-GCM locally, decrypt verified, tamper rejected, key not
printed. Sealed create https://stellar.expert/explorer/testnet/tx/40161636e629bea4be8b01a02569fa6c835718b651507fc6ccb8ac764cf89e4b
Early claim and early reclaim both rejected, op_cannot_claim. Claim after
release with link key retired https://stellar.expert/explorer/testnet/tx/3556ff34c9572793e20d04740a49c0f915a6a4ffffbf0b24dd38e949a2003572
Receiver balance 26.99997 XLM, fresh signer weight 1, link key weight 0.
Unclaimed orbit reclaimed after expiry https://stellar.expert/explorer/testnet/tx/f1ee2066479b27be018d40840ed4f975a36e3d630d9107e6f4e6d48d182b30c2

Open blockers: live deploy, DoraHacks submission, Judge mode live browser
verification after these changes, demo video, Freighter live test.

## 2026-12-23, master prompt build

Judge mode sealed 2 minute lock with early claim and reclaim rejected live,
one transaction receiver funding plus claimable balance, presets, exact date
pickers, link and address receiver modes, claim key rotation, salted note
hash, My Orbits, public Track verify, Freighter connect, QR and WhatsApp
share. Verified testnet hashes are in README.md. 25/25 tests at that point.

## 2026-12-23, first build

Claimable balance orbit with release and expiry predicates, demo wallet,
claim link, reclaim, proof ledger, dark orbit scene. First verified testnet
create and claim hashes are in README.md.

## Bearer warning
- Red and amber claim link banners on dashboard, create, share and claim. Copy and WhatsApp share locked until sender ticks confirmation. Sender knows link until claim rotation stated everywhere.

## Super feature cycle, 23 Dec 2026

Reclaim radar and reserve fee planner added. Plan only, sample rows, testnet labels kept. See RESEARCH-CYCLE-2026-12-23.md for rubric, competitors, proof and writeup notes.

## 2026-12-25 own pages
- Nav icons now open their own pages: Home, Send, My Orbits, Claim, Proof, How it works, Security, Planner tools and Docs. Normal sticky top bar, brand, theme switch and burger menu preserved. Claim links keep their secret fragment and open the Claim page directly.
