# Super feature cycle, 23 Dec 2026

## Rubric read
Stellar Hacks Full Orbit scores working product 30, innovation 25, market fit 25 and code quality 20. Anything judges cannot confirm counts as not done. A public repo, something running on Stellar with hashes, and clear run instructions are required. Deadline 29 Dec 2026.

## Competitors read
Claim link tools such as AllScale Claim Link, Coinbase Wallet Claim and MiniPay Cash Links send by link, and Stellar claimable balances already power walletless receipt in products such as KuvarSend planning and Homebound Remit vouchers. The gap they leave: expiry is quiet, reserves surprise senders in batches, and reclaim needs a human who remembers. Stellar docs also warn an unclaimed balance sits on the ledger, so a sender claimant path matters.

## Built this cycle
Reclaim radar in super.js: sample orbits sorted expired first, then expiring under 48 hours, claimable, sealed and claimed, with totals by state and the next human action named. Reserve and fee planner: full reserve lock per claimant and the base fee floor in stroops before a batch commits. Both wired on the home page in 3D tilt cards with modern SVG icons, menu link with arrow, hamburger to X kept.

## Honest limits
Planners read sample rows and sign nothing. Testnet only, native XLM only. Reclaim stays manual after expiry. No mainnet, USDC or sponsored reserve claim.

## Writeup note
Lead with the testnet lifecycle hashes, then one line: no orbit gets forgotten, because radar sorts what needs a human next and the planner states the reserve lock up front.
