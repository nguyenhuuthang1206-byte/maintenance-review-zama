# Maintenance Review

Maintenance Review screens repair quotes against an internal spending limit. A facilities reviewer creates a ticket for a named supplier wallet. The supplier submits its price once. BNB Smart Chain runs the Zama encrypted comparison. The reviewer can decrypt the limit, the quote and the result; the supplier can decrypt its own quote.

## Verify the published run

Open the [live app](https://nguyenhuuthang1206-byte.github.io/maintenance-review-zama/) and select **Check public receipts**. The checker reads BNB Smart Chain testnet and verifies the deployment and both quote events. It needs no wallet or signature. If the RPC is unavailable, use the three explorer links in the app.

The receipts confirm deployment and submission of encrypted quotes. The [testnet evidence](TESTNET_EVIDENCE.md) separately describes the historical role and decryption checks. The browser sample is a simulation with fictional amounts.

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

## Source

The scaffold comes from the [Zama FHEVM Hardhat template](https://github.com/zama-ai/fhevm-hardhat-template), upstream revision 6243e615c4d7a82b1ef55c7b6d08bec065902778. It uses the official FHEVM Solidity library and SDK. The maintenance workflow, contract, screen and tests are specific to this project.

Live website: https://nguyenhuuthang1206-byte.github.io/maintenance-review-zama/

[Three-minute walkthrough](https://nguyenhuuthang1206-byte.github.io/maintenance-review-zama/demo.mp4)
