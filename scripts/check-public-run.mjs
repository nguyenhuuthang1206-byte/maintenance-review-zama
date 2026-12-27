import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createPublicClient, http, isAddressEqual, parseEventLogs, parseAbi } from 'viem';
import { bscTestnet } from 'viem/chains';

const evidence = await readFile(new URL('../TESTNET_EVIDENCE.md', import.meta.url), 'utf8');
const contract = evidence.match(/testnet\.bscscan\.com\/address\/(0x[0-9a-fA-F]{40})\b/)?.[1];
const hashes = Array.from(evidence.matchAll(/testnet\.bscscan\.com\/tx\/(0x[0-9a-fA-F]{64})\b/g), ([, hash]) => hash);
assert.ok(contract, 'Expected the documented contract address');
assert.equal(new Set(hashes).size, 5, 'Expected five distinct documented receipts');
assert.equal(hashes.length, 5, 'Expected exactly five documented receipts');

const client = createPublicClient({
  chain: bscTestnet,
  transport: http('https://bsc-testnet-dataseed.bnbchain.org', { timeout: 8_000, retryCount: 1 }),
});
assert.equal(await client.getChainId(), bscTestnet.id, 'Unexpected RPC chain');

const receipts = await Promise.all(hashes.map((hash) => client.getTransactionReceipt({ hash })));
for (const [index, receipt] of receipts.entries()) {
  assert.equal(receipt.transactionHash.toLowerCase(), hashes[index].toLowerCase(), 'Receipt hash mismatch');
  assert.equal(receipt.status, 'success', 'Receipt did not succeed');
}
const [deployment, openFirst, quoteFirst, openSecond, quoteSecond] = receipts;
assert.ok(
  deployment.contractAddress && isAddressEqual(deployment.contractAddress, contract),
  'Wrong deployed contract',
);

const abi = parseAbi([
  'event TicketOpened(uint256 indexed id, address indexed supplier)',
  'event QuoteSubmitted(uint256 indexed id)',
]);
function contractEvents(receipt, eventName) {
  assert.ok(receipt.to && isAddressEqual(receipt.to, contract), 'Wrong contract recipient');
  return parseEventLogs({
    abi,
    eventName,
    logs: receipt.logs.filter((log) => isAddressEqual(log.address, contract)),
  });
}

function precedes(first, second) {
  return (
    first.blockNumber < second.blockNumber ||
    (first.blockNumber === second.blockNumber && first.transactionIndex < second.transactionIndex)
  );
}

for (const [ticket, opened, quoted] of [
  [1n, openFirst, quoteFirst],
  [2n, openSecond, quoteSecond],
]) {
  assert.ok(precedes(deployment, opened) && precedes(opened, quoted), 'Unexpected transaction order');
  assert.ok(isAddressEqual(opened.from, deployment.from), 'Ticket was not opened by the deployer');
  const [event, ...extra] = contractEvents(opened, 'TicketOpened');
  assert.ok(event && extra.length === 0 && event.args.id === ticket, 'Ticket open event mismatch');
  assert.ok(isAddressEqual(quoted.from, event.args.supplier), 'Quote sender did not match the assigned supplier');
  const [quote, ...other] = contractEvents(quoted, 'QuoteSubmitted');
  assert.ok(quote && other.length === 0 && quote.args.id === ticket, 'Quote event mismatch');
  console.log(`Ticket ${ticket}: open and encrypted quote verified`);
}
console.log('BNB Smart Chain testnet (97): deployment and four ticket receipts verified.');
console.log('This read-only check does not verify private amounts or decryption results.');
