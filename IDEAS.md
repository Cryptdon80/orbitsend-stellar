# OrbitSend ideas, not built

Later work only, none of this is implemented or claimed:

- Cap orbit duration in validation, so a typo cannot lock money for years.
  Needs a deliberate maximum and a warning near it.
- Flat fee only after claim completion is validated with real users. No fee
  before that, and never a percentage that punishes small vesting tranches.
- Sponsored reserves on mainnet so a sponsor covers receiver account and
  entry reserves instead of 2 XLM gift funding.
- Recipient bound claim authorization with passkey and one time code, to
  retire the bearer link risk.
- USDC orbits with receiver trustline added in the claim transaction.
- Vesting schedule builder that creates a series of orbits in one review,
  each tranche still its own claimable balance.
- Claim completion tracking for senders who opt in, without analytics on
  the claim page and without ever touching the note key.
