# Maintenance Review

Maintenance Review screens repair quotes against an internal spending limit. A facilities reviewer creates a ticket for a named supplier wallet. The supplier submits its price once. BNB Smart Chain runs the Zama encrypted comparison. The reviewer can decrypt the limit, the quote and the result; the supplier can decrypt its own quote.

## Verify the published run

1. Open the [sample review](https://nguyenhuuthang1206-byte.github.io/maintenance-review-zama/#preview).
   With a fictional $1,000 limit, try $850, $1,000 and $1,250. The first two
   should show **within budget**, and the third should show **above budget**.
   This check is a browser simulation and uses no wallet.
2. Select **Check public receipts** on the same page. Expect
   **Verified 3 receipts on chain 97.** If the RPC is unavailable, open the
   explorer links labelled Contract deployment, Ticket 1 and Ticket 2.
3. Watch the [1:53 judging walkthrough](https://nguyenhuuthang1206-byte.github.io/maintenance-review-zama/review-demo.mp4) and review the [recorded testnet evidence](TESTNET_EVIDENCE.md). The [full three-minute walkthrough](https://nguyenhuuthang1206-byte.github.io/maintenance-review-zama/demo.mp4) is also available.

   The historical testnet run covered the $850 and $1,250 cases. The reviewer
   read the limit, quote and verdict. The supplier read its own quote only,
   and an unassigned wallet was denied access to the quote.

The public receipts establish deployment and quote submission. They do not
reveal the quote, budget or verdict, or rerun the historical decryption checks.
The $1,000 boundary case is in the browser sample and local contract tests;
it has no separate public testnet receipt. This is a testnet prototype without
settlement. Before production, test recovery from wallet changes and
interrupted transactions with pilot users.

### Verify all five receipts from a clone

After `npm ci`, run `node scripts/check-public-run.mjs`. This read-only check verifies the deployment, both ticket opens, both encrypted quote events, and whether each quote came from its assigned supplier. It requires public testnet RPC access and no wallet. It cannot verify the amounts or the comparison result.

## Try locally

Requires Node.js 22.23.4+ and npm 10+.

```sh
npm ci
npm run compile
npm run build:ts
npm test
npm run web:build
npm run web:dev
```

The sample web view uses fictional data. It runs without a wallet and demonstrates the review outcome in the browser. Automated contract tests execute using the official Hardhat FHEVM simulation. Both modes are development evidence.

Compilation generates the contract types used by the TypeScript check.

For the local sample, open the URL printed by Vite. Use $850, $1,000 and $1,250 to check below, equal to and above the fictional $1,000 limit. The public receipt checker remains read-only even in the local build. The historical decryption run is not repeated by this checker.

## BNB Smart Chain testnet

1. Use a separate testnet wallet for the reviewer and one for the supplier. Obtain tBNB through an official testnet faucet. Set BSC_TESTNET_PRIVATE_KEY via Hardhat configuration for the reviewer. Keep wallet secrets outside this repository.
2. Run `npm run deploy:bsc-testnet`. Set `VITE_REVIEW_CONTRACT` to the deployed contract address at build time. Run `npm run web:build` and serve or publish the generated `dist` directory.
3. In the reviewer wallet, open a ticket for the supplier with a $1,000 limit. In the supplier wallet submit a quote of $850 or $1,250. In the reviewer wallet, load the ticket and decrypt the result. Repeat with a new ticket to show the other outcome.
4. With the supplier wallet, decrypt the quote. Verify that the reviewer-only fields are unavailable. Switch to an unassigned wallet and verify that the interface refuses decryption. Capture the transaction links for both roles and the review. Close the ticket with the reviewer wallet.

## What is exposed

| Field                                                               | Access                |
| ------------------------------------------------------------------- | --------------------- |
| Ticket ID, supplier address, lifecycle, public transaction metadata | Public                |
| Budget limit                                                        | Reviewer              |
| Quote                                                               | Supplier and reviewer |
| Encrypted comparison result                                         | Reviewer              |

Review closure changes status only. It does not publish the comparison, trigger settlement, or revoke prior access to data already shared with the authorized role. This prototype supports one supplier quote per ticket to limit repeated probing. No production identities or maintenance records are needed.

## Verification milestones

- **21 Dec 2026** — Published the reviewer walkthrough with the public receipt check, simulated browser preview, and role boundaries.
- **27 Dec 2026** — Published the five-receipt verifier and short walkthrough. Contract regression tests reject an outsider quote, a wallet-bound proof used by a different wallet, and repeated submission.

## Source

The scaffold comes from the [Zama FHEVM Hardhat template](https://github.com/zama-ai/fhevm-hardhat-template), upstream revision 6243e615c4d7a82b1ef55c7b6d08bec065902778. It uses the official FHEVM Solidity library and SDK. The maintenance workflow, contract, screen and tests are specific to this project.

Live website: https://nguyenhuuthang1206-byte.github.io/maintenance-review-zama/

[1:53 judging walkthrough](https://nguyenhuuthang1206-byte.github.io/maintenance-review-zama/review-demo.mp4)
