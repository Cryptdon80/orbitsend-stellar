# OrbitSend

Send now. Arrive when it matters. OrbitSend seals XLM in a Stellar claimable
balance until the moment you choose: birthday gifts, rent, school fees,
creator payouts. The receiver claims with one link, no wallet needed first.
Nobody claims before expiry, the sender reclaims. Stellar enforces every
rule with claim predicates. There is no OrbitSend server holding funds.

Built for Stellar Hacks: Full Orbit on DoraHacks, deadline 29 Dec 2026.

## Who it is for

Family support and remittance where the receiver has no wallet, no seed phrase,
and no reason to install one before money arrives. The sender needs only a
link to share privately, on WhatsApp or any chat.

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
npm test           # 25 core tests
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

## Honest limits

- Testnet only. Mainnet needs sponsored reserves or an anchor cash out partner
  so receivers never buy XLM first.
- XLM only. USDC needs a trustline on the receiver account before claiming.
- The claim link is a bearer link, like cash in an envelope. The receiver
  secret sits in the URL fragment, which browsers do not send to servers, but
  anyone holding the link can claim. The UI says this plainly. Production path:
  passkey smart account plus one time code.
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
Choose when it opens. Stellar enforces release, expiry and sender reclaim with claim predicates in one transaction. Optional sealed note: note text stays in the private claim link, only its SHA-256 hash is stored on chain as memo.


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
- Sealed note with salt: SHA-256(note|salt|receiver) memo hash on chain,
  note stays in the link fragment, claim page verifies the hash.
- My Orbits dashboard with search, state filters, total in orbit and
  Horizon refresh. Metadata only, claim secrets never stored.
- Public Track verify for any balance id, predicates shown raw.
- Freighter connect for senders who have it, demo wallet for judges.
- Real QR code, WhatsApp share, toasts, security and docs sections,
  honest limits on page.

Verified sealed judge flow on testnet, 2026-12-23, `npm run demo:testnet`:

- Sealed create, receiver funded same transaction: https://stellar.expert/explorer/testnet/tx/48e66e00bf51e952163a8778415b414fb71ada7bd6e5f5df9df4b66bc30c775d
- Early claim: rejected, `op_cannot_claim`. Early reclaim: rejected, `op_cannot_claim`
- Claim after release, link key retired: https://stellar.expert/explorer/testnet/tx/c06d63272752ec0eff21a13942b82e9fc973c88e872b96bff1a88394618aaf08
- Receiver balance after claim 26.99997 XLM, signers: fresh key weight 1, link key weight 0
- Unclaimed orbit reclaimed after expiry: https://stellar.expert/explorer/testnet/tx/dd7358acdda10d8a48a02d0c53e05eff6d6251d6cd9371c6876b71d9e7c73123

Honest limits: testnet only, XLM only, bearer link until claimed, time
locks cannot confirm delivery of work, lost link means sender reclaims
after expiry. Mainnet path: sponsored reserves, USDC trustlines, anchor
cash out, recipient bound authorization. Freighter path is implemented
against the extension API but was not live tested in this sandbox, the
demo wallet path is the verified judge route.
