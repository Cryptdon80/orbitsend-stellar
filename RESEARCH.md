# OrbitSend research

## Hackathon
Stellar Hacks: Full Orbit, DoraHacks. Deadline 29 Dec 2026 20:00 UTC (21:00 WAT).
Prize $10,000 in XLM, top 10: $3,000 / $2,000 / $1,250 / $1,000 / $750 / $400 x5.
Judging: Working product 30, Innovation 25, Market fit 25, Code quality 20.
Requirements: public open source repo, clear README, runs on Stellar testnet or
mainnet with contract IDs or transaction hashes judges can verify, run instructions.
Open theme: anything with what Stellar shipped in 2026, ZK, smart account
delegation, stablecoins, cross chain rails, agent payments x402 and MPP.

Sources checked 2026-12-23:
- https://www.risein.com/programs/stellar-hacks-full-orbit
- https://devconnectplatform.com/posts/8c896594-0aa0-4d11-bc0f-5e03493b788c
- https://developers.stellar.org/docs/build/guides/transactions/claimable-balances

## Previous Stellar winners, what they teach
- Sub Rosa, 1st Privacy, Build on Stellar Istanbul 2026: sealed bids on Soroban,
  reusable SDK, later blind jury reviews. Lesson: one sharp primitive, reusable,
  proof other people build on it.
  https://lumenloop.com/knowledge/sub-rosa-seals-bids-votes-time-lock-encryption-soroban-AaJHM_UUdp60-E7P3N-1BA
- QuietBook, 1st Enterprise Compliance and RWA, Stellar Builder Summit Sao Paulo:
  confidential bookbuilding for tokenized RWAs. Lesson: specific buyer, serious flow.
- Family Haven, 3rd payments and consumer, APAC Stellar Hackathon: family wallet,
  guardians help recovery, cannot control daily payments. Lesson: consumer trust
  problem, guardrails in the product, not in a pitch deck.
  https://lumenloop.com/knowledge/family-haven-soroban-wallet-families-guardians-help-AaJFK1eJcGGFDuEdQ5E0mQ
- HackMeridian 2026 winners and runners up: Nest discovery with wallet approved
  execution, Alloy multi asset RWA fund tokens, private yield payments, BookerBob
  ZK proof of customer, rental deposits in neutral Soroban escrow earning yield,
  creator bounties escrowed in Soroban with passkey wallets.
  https://hackproof-six.vercel.app/hackathon/hackmeridian-2026
  Lesson: escrow plus proof plus wallet approval wins, but plain escrow is crowded.

## Design reference
SEESAW Crypto and Payments categories checked 2026-12-23:
https://www.seesaw.website/category/crypto
https://www.seesaw.website/category/payments
Lessons only, no copying: one plain money headline, product visible in hero,
dark immersive crypto scenes, trust from showing the real transaction.

## Concept choice
Three directions considered:
1. Ajo rotating savings circle on Soroban. Warm, Nigerian, but contract heavy
   and group savings is a known pitch.
2. Dispatch rider proof of delivery escrow. Real pain, but escrow for delivery
   reads like the crowded escrow winners.
3. OrbitSend, chosen. Send XLM to a person who has no wallet yet. The money
   waits in orbit as a native Stellar claimable balance. Recipient opens a claim
   link, a wallet is created for them in the browser, they claim. If nobody
   claims before the deadline, the sender reclaims. Both rules are enforced by
   Stellar claim predicates, not by our server. There is no server.

Why it can score:
- Working 30: full loop runs on testnet in the browser, create, claim, reclaim,
  every step returns a real transaction hash and explorer link.
- Innovation 25: uses a native Stellar primitive most teams ignore, claimable
  balances with time predicates, instead of rebuilding escrow in a contract.
- Market 25: remittance and family support where the receiver has no wallet,
  no seed phrase, and often no smartphone wallet setup. Sender needs only a link.
- Code 20: small pure core with tests, honest limits, no fake chain data.

## Honest limits
- Testnet demo. Friendbot funds demo accounts. Mainnet needs sponsored reserves
  or an anchor cash out partner so receivers never buy XLM first.
- The claim link carries the recipient secret in the URL fragment. Fragments are
  not sent to servers, but anyone holding the link can claim. The UI says this
  plainly. Production path: passkey smart account plus one time code.
- XLM only in this build. USDC needs a trustline on the claim account, which the
  claim flow can add later. Stated, not hidden.

## Uniqueness research and rare twist, 23 Dec 2026
Winners teach one sharp primitive plus reusable proof: Sub Rosa sealed settlement, Family Haven guardrails, HackMeridian escrow plus wallet approval, PayZoll payroll access. Plain escrow and plain claim links are crowded. Rare OrbitSend twist implemented: time capsule orbit. Money arrives today but receiver predicate is AND(NOT(before release), before expiry), sender reclaim is NOT(before expiry). Use cases birthday money, rent released on due date, school fees opening term week, creator payout after delivery date. Sealed note stays in private link, SHA-256 hash only goes on chain as memo, so judges can verify intent without reading the note. Sources: Stellar claimable balances and sponsored reserves docs, SCF 46 Sub Rosa, Stellar Build Better winners PayZoll.

## Master prompt implementation, 2026-12-23

Research questions mapped to shipped features:
- RQ1 locked without custodian: claimable balance predicates, receiver
  AND(NOT(before release), before expiry), sender NOT(before expiry).
- RQ2 walletless receiver: sender browser generates receiver keypair, one
  creation transaction funds the account (2 XLM) and creates the balance.
  At claim, link key retired (master weight 0) and a fresh device key
  becomes the only signer, or funds move to the receiver own address.
- RQ3 private note, verifiable intent: note and salt stay in the link
  fragment, SHA-256(note|salt|receiver) memo hash on chain, claim page
  recomputes and shows verified or mismatch.
- RQ4 link risk: bearer warning before signing with acknowledgement,
  expiry shown, sender reclaim real, address mode for wallet owners,
  recipient bound passkey path documented as production step.
- RQ5 XLM first: reserves and fees shown in review box before signing,
  entry reserve 0.5 XLM locked then released, USDC trustline limit stated.
- RQ6 meaningful future money: presets birthday, rent, school fees,
  creator payout, family support, sealed note, countdown, QR and WhatsApp
  share, gift preview by opening the link as receiver.
- RQ7 trust: My Orbits from chain, public Track verify, proof ledger with
  rejected attempts, judge mode live in browser, headless proof script.

Differentiation vs plain escrow: money opens later and returns if ignored,
receiver needs no wallet first, link key dies at claim. No fake balances,
hashes, statuses or user counts anywhere.

## Arena review round, 2026-12-23

Top model consensus applied: sell the scheduled irrevocable transfer, not
nostalgia. Claimable balances stay the v1 core, no Soroban contract. The
private note is now encrypted client side with the key gated in the URL
fragment, a recovery kit covers lost link and site down cases, duration
caps and a flat fee stay later work, and claim completion must be validated
before any fee is charged.

Decisions from this round:
- Note privacy: AES-GCM in the browser, random key per note, ciphertext in
  the payload and metadata, key only in the fragment, SHA-256 commitment on
  chain. A server or analytics script never sees the key. Locked note state
  is shown honestly instead of failing silently.
- Fees: reserves are the real cost story on Stellar, not base fees. The
  review UI now shows account minimum, entry reserve, who pays the claim
  fee, and receiver net. Sponsored reserves are the honest mainnet answer
  and are labelled not implemented on testnet. No gasless claim language.
- Positioning: micro vesting, savings locks and milestone payouts are the
  repeat use cases. Birthday, rent and school fees stay as dated money
  examples. Inheritance and estate positioning is explicitly rejected: a
  predicate cannot verify death, identity, or delivery of work.
- Recovery: bearer links fail by loss, not by cryptography. The kit makes
  the failure mode explicit before money moves: lost link, sender reclaims
  after expiry, site down still leaves Horizon plus a claimClaimableBalance
  operation signed by the receiver key.
