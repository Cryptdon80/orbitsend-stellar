# OrbitSend lessons

- Sell the enforceable thing. Scheduled irrevocable transfer is provable on
  chain in 2 minutes of Judge mode. Nostalgia and estate language are not.
- A hash commitment is not privacy. The old note travelled as plaintext in
  the link payload, so anyone with the payload read it. Encryption with the
  key split into the fragment is the honest version, and the locked state
  has to be visible when the key is missing.
- Reserves are the fee story on Stellar. Base fees are dust. The 0.5 XLM
  entry reserve, the 1 XLM account minimum and who pays the claim fee are
  what a careful judge checks. Saying gasless when the sender pre funded
  the fee would be a lie.
- Bearer links fail by loss. The recovery kit exists because the failure
  mode, lost link then reclaim after expiry, must be clear before sending,
  not discovered after.
- Claimable balances beat a Soroban contract for v1. The predicate pair is
  the product. A contract would add audit surface without adding a rule.
