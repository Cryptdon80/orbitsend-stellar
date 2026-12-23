# OrbitSend evolution log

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
   documented mainnet path, not implemented in this testnet build.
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
key, tampered ciphertext and IV, fresh key per note, fee honesty, kit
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
