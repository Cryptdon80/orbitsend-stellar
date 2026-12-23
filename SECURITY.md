# OrbitSend security and audit scope

Status, honestly: this build has not been audited by anyone and is not
mainnet ready. It runs on Stellar testnet with native XLM only. This
document is the audit scope and readiness record, not an audit result.
The in app version is the Audit readiness section, driven by
auditReadiness() in core.js, and the formal threat model is on the page
at #threat-model and in formalThreatModel() in core.js.

## Audit scope

In scope for a future audit:

- core.js: validation, predicate plan, ledger boundary logic, cost and
  fee economics, anti-drain safeguards, claim link codec, note
  encryption (AES-GCM link key and ECDH P-256 option), recovery kit,
  blinded notification, proof and threat model data.
- app.js: wallet handling, transaction building and signing, create,
  claim with link key rotation, reclaim, Judge mode, storage of secrets
  and metadata, QR and share flows.
- index.html and styles.css: what the page claims, warning copy, and
  anything that could mislead a sender about custody, fees or risk.
- vendor/: vendored Stellar SDK browser bundle and QR library, versions
  and licence files.
- scripts/demo-testnet.js: the repeatable proof run.

Out of scope: the Stellar protocol and Horizon themselves, Freighter
extension internals, the static host, chat apps carrying the claim link,
and any future mainnet, USDC, SAC, Soroban, sponsored reserve, fee bump
or hosted relayer work. None of that exists in this build.

## Invariants

- I1 No early claim. Receiver predicate AND(NOT(before release), before
  expiry), enforced by Stellar, proved by op_cannot_claim rejections.
- I2 No early reclaim. Sender predicate NOT(before expiry), enforced by
  Stellar.
- I3 At most one terminal landing. First successful claim or reclaim
  deletes the claimable balance entry.
- I4 Refund only to the sender, only at or after expiry, only when the
  sender signs. No automatic refund.
- I5 No custody. OrbitSend holds no money, keys or note plaintext on any
  server, because there is no server.
- I6 Note confidentiality is conditional. Amount, addresses and times
  stay public. Sealed means time locked, not hidden.
- I7 Client side caps hold on this page: at most 1,000 XLM per orbit,
  lock at most 365 days, duplicate guard and hourly rate caps. These are
  bypassable outside this page and are stated as such.

## Threat model

The full model, assets, actors, trust boundaries, eleven threats with
mitigation and residual risk, and non goals, lives in the Formal threat
model section of the page and in formalThreatModel() in core.js, so the
copy a judge reads is the copy the tests check. Highest residual risks:
a leaked claim link is cash and first claim wins, a sender who kept the
link can claim their own orbit after release in link mode, a fake site
or compromised device sits outside this code, and lost keys have no
reset.

## Fee and reserve economics

Testnet figures only, no mainnet price claimed. Base fee 100 stroops
(0.00001 XLM) per operation at minimum. Receiver account minimum 2 base
reserves (1 XLM), link mode funding 2 XLM. Claimable balance entry
reserve 1 base reserve (0.5 XLM) per orbit, released on claim or
reclaim. Cost table for create, claim and reclaim, sponsored reserve
capital model, and honest limits are in the Fee economics section and
feeEconomics() in core.js. Sponsored reserves, fee bump and hosted
relayer are not implemented and no transaction hash for them exists.

## Anti-drain safeguards

In core.js, unit tested: 1,000 XLM cap per orbit, 1 XLM minimum above
the entry reserve and fees, 365 day maximum lock, 60 second minimum
claim window, duplicate and idempotency guard over 10 minutes, at most
10 orbits and 2,000 XLM per hour from this browser, warning thresholds
for large, small overhead, long lock and short window orbits. These
checks are client side and read this browser storage. Clearing storage
or using another wallet or SDK bypasses them. They stop accidents,
double submits and drain loops on this page, not a determined sender.

## Audit readiness checklist

Done: core unit tests including boundary and safeguard rejections,
testnet proof hashes, formal threat model, crypto spec in code with
failure mode tests, fee economics with testnet labels, anti-drain caps,
no server custody or claim page analytics, recovery kit excludes raw
keys by default.

Partial: vendored dependencies pinned with licence files, but no
software bill of materials or dependency update process yet.

Not done: Judge mode and Freighter live re-verification in a browser
after the latest changes, content security policy and security headers
on the static host, monitored disclosure contact, external audit,
mainnet review, USDC trustline work, sponsored reserve proof. All are
required before any mainnet claim.

## Known limits

- Bearer claim link until claimed. Anyone holding it, including the
  sender, can claim once open. No clawback.
- Lost link, wallet or private key: no reset. Sender reclaims after
  expiry only if the sender wallet survives.
- Testnet only, native XLM only. No USDC, SAC, Soroban contract,
  mainnet, sponsored reserves, fee bump or hosted relayer.
- The claim is not gasless. Link mode pre funds the claim fee inside
  the 2 XLM receiver funding.
- A time lock enforces dates only. It cannot verify work delivery,
  identity or any off chain fact. Not a will, inheritance or estate
  tool.
- Testnet resets can erase old proof. Hashes are rechecked before
  judging.

## Vulnerability disclosure

No monitored security disclosure contact exists yet. This placeholder
is deliberate: do not send secrets, claim links or private keys to any
address claiming to be OrbitSend support, and treat any report channel
as unmonitored until a real contact is published here and in the Audit
readiness section of the page. Before any mainnet launch the project
must publish a monitored inbox or form that it owns, state a response
target, and say what a reporter should include: affected version or
commit, steps to reproduce on testnet, impact, and no live secrets or
claim links in the report.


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
