/* Real testnet proof run, judge flow. One transaction funds the receiver
   account and creates a sealed claimable balance. Early claim and early
   reclaim must be rejected by the network. After release the receiver
   claims and retires the link key in the same transaction. A second orbit
   is left unclaimed and reclaimed by the sender after expiry.
   Prints hashes only, never secrets. Takes about 2 minutes. */
const S = require("@stellar/stellar-sdk");
const crypto = require("crypto");
const C = require("../core.js");
const server = new S.Horizon.Server("https://horizon-testnet.stellar.org");
const fund = async k => {
  const r = await fetch("https://friendbot.stellar.org/?addr=" + k);
  if (!r.ok && r.status !== 400) throw new Error("friendbot " + r.status);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function submit(kp, ops, memoHash) {
  const acct = await server.loadAccount(kp.publicKey());
  let b = new S.TransactionBuilder(acct, { fee: S.BASE_FEE, networkPassphrase: S.Networks.TESTNET });
  ops.forEach(op => b.addOperation(op));
  b.setTimeout(120);
  if (memoHash) b.addMemo(S.Memo.hash(memoHash));
  const tx = b.build();
  tx.sign(kp);
  return server.submitTransaction(tx);
}
const codes = e => e.response && e.response.data && e.response.data.extras && e.response.data.extras.result_codes;
async function expectReject(label, fn) {
  try { await fn(); return label + ": UNEXPECTEDLY SUCCEEDED"; }
  catch (e) { return label + ": rejected by network " + JSON.stringify(codes(e) || e.message); }
}
async function findBalance(receiverKey, sponsor, amount) {
  for (let i = 0; i < 12; i++) {
    const page = await server.claimableBalances().claimant(receiverKey).limit(10).call();
    const hit = page.records.find(r => r.sponsor === sponsor && Number(r.amount) === amount);
    if (hit) return hit.id;
    await sleep(1500);
  }
  throw new Error("balance id not indexed");
}
(async () => {
  const sender = S.Keypair.random(), receiver = S.Keypair.random(), receiver2 = S.Keypair.random();
  await fund(sender.publicKey());
  const now = Math.floor(Date.now() / 1000);
  const release = now + 75, expiry = now + 600, expiry2 = now + 100;
  const note = "Judge mode sealed orbit", salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.createHash("sha256").update(note + "|" + salt + "|" + receiver.publicKey()).digest("hex");
  /* Private note encryption, same code path as the browser. The key is
     generated here, used to verify decrypt and tamper rejection locally,
     and never printed or sent anywhere. Only the hash goes on chain. */
  const sealed = await C.encryptNote(note, salt);
  const opened = await C.decryptNote(sealed.enc, sealed.key);
  let tamperRejected = false;
  try { await C.decryptNote({ ...sealed.enc, ct: sealed.enc.ct.slice(0, -2) + "AA" }, sealed.key); }
  catch (e) { tamperRejected = true; }
  console.log("note encrypted AES-GCM, ciphertext bytes", sealed.enc.ct.length,
    "decrypt ok", opened.note === note && opened.salt === salt,
    "tamper rejected", tamperRejected, "key not printed");

  const create = await submit(sender, [
    S.Operation.createAccount({ destination: receiver.publicKey(), startingBalance: "2" }),
    S.Operation.createClaimableBalance({
      asset: S.Asset.native(), amount: "25",
      claimants: [
        new S.Claimant(receiver.publicKey(), S.Claimant.predicateAnd(
          S.Claimant.predicateNot(S.Claimant.predicateBeforeAbsoluteTime(String(release))),
          S.Claimant.predicateBeforeAbsoluteTime(String(expiry)))),
        new S.Claimant(sender.publicKey(), S.Claimant.predicateNot(S.Claimant.predicateBeforeAbsoluteTime(String(expiry))))
      ]
    })
  ], hash);
  const balanceId = await findBalance(receiver.publicKey(), sender.publicKey(), 25);
  console.log("sealed orbit created", create.hash, "balance", balanceId);

  console.log(await expectReject("early claim", () =>
    submit(receiver, [S.Operation.claimClaimableBalance({ balanceId })])));
  console.log(await expectReject("early reclaim", () =>
    submit(sender, [S.Operation.claimClaimableBalance({ balanceId })])));

  const create2 = await submit(sender, [
    S.Operation.createAccount({ destination: receiver2.publicKey(), startingBalance: "2" }),
    S.Operation.createClaimableBalance({
      asset: S.Asset.native(), amount: "5",
      claimants: [
        new S.Claimant(receiver2.publicKey(), S.Claimant.predicateBeforeAbsoluteTime(String(expiry2))),
        new S.Claimant(sender.publicKey(), S.Claimant.predicateNot(S.Claimant.predicateBeforeAbsoluteTime(String(expiry2))))
      ]
    })
  ]);
  const balanceId2 = await findBalance(receiver2.publicKey(), sender.publicKey(), 5);
  console.log("second orbit created, left unclaimed", create2.hash);

  const waitRelease = (release - Math.floor(Date.now() / 1000) + 3) * 1000;
  if (waitRelease > 0) { console.log("waiting for release..."); await sleep(waitRelease); }

  const newKey = S.Keypair.random();
  const claim = await submit(receiver, [
    S.Operation.claimClaimableBalance({ balanceId }),
    S.Operation.setOptions({
      signer: { ed25519PublicKey: newKey.publicKey(), weight: 1 },
      masterWeight: 0, lowThreshold: 1, medThreshold: 1, highThreshold: 1
    })
  ]);
  console.log("claimed after release, link key retired", claim.hash);
  const acct = await server.loadAccount(receiver.publicKey());
  const bal = acct.balances.find(b => b.asset_type === "native").balance;
  const signers = acct.signers.map(s => ({ key: s.key.slice(0, 6) + "...", weight: s.weight }));

  const waitExpiry2 = (expiry2 - Math.floor(Date.now() / 1000) + 3) * 1000;
  if (waitExpiry2 > 0) { console.log("waiting for second orbit expiry..."); await sleep(waitExpiry2); }
  const reclaim = await submit(sender, [S.Operation.claimClaimableBalance({ balanceId: balanceId2 })]);
  console.log("second orbit reclaimed after expiry", reclaim.hash);

  console.log(JSON.stringify({
    sender: sender.publicKey(), receiver: receiver.publicKey(),
    balanceId, createTx: create.hash, claimTx: claim.hash,
    secondBalanceId: balanceId2, secondCreateTx: create2.hash, reclaimTx: reclaim.hash,
    receiverBalanceXlm: bal, receiverSignersAfterRotation: signers,
    noteHash: hash, noteCiphertext: sealed.enc, noteDecryptVerified: opened.note === note,
    noteTamperRejected: tamperRejected,
    createExplorer: "https://stellar.expert/explorer/testnet/tx/" + create.hash,
    claimExplorer: "https://stellar.expert/explorer/testnet/tx/" + claim.hash,
    reclaimExplorer: "https://stellar.expert/explorer/testnet/tx/" + reclaim.hash
  }, null, 2));
})().catch(e => { console.error(e.response ? JSON.stringify(e.response.data) : e); process.exit(1); });
