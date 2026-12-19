import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createPublicClient, createWalletClient, decodeEventLog, http, parseEther } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { bscTestnet, sepolia } from 'viem/chains';

const reviewer = privateKeyToAccount(process.env.BSC_TESTNET_PRIVATE_KEY);
const supplier = privateKeyToAccount(process.env.BSC_TESTNET_SUPPLIER_KEY);
assert.notEqual(reviewer.address, supplier.address);
const transport = http('https://bsc-testnet-dataseed.bnbchain.org', { timeout: 15_000 });
const publicClient = createPublicClient({ chain: bscTestnet, transport });
assert.equal(await publicClient.getChainId(), 97);
const reviewerClient = createWalletClient({ account: reviewer, chain: bscTestnet, transport });
const supplierClient = createWalletClient({ account: supplier, chain: bscTestnet, transport });
const artifact = JSON.parse(await readFile('artifacts/contracts/MaintenanceReview.sol/MaintenanceReview.json', 'utf8'));
const statePath = '.local/testnet-evidence.json';
let state;
try {
  state = JSON.parse(await readFile(statePath, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  state = { chainId: 97, reviewer: reviewer.address, supplier: supplier.address, scenarios: {} };
}
assert.equal(state.chainId, 97);
assert.equal(state.reviewer, reviewer.address);
assert.equal(state.supplier, supplier.address);

async function save() {
  await writeFile(statePath, JSON.stringify(state, null, 2) + '\n');
}

async function receipt(hash) {
  const result = await publicClient.waitForTransactionReceipt({ hash, timeout: 70_000 });
  assert.equal(result.status, 'success');
  return result;
}

if (!state.deploymentHash) {
  assert((await publicClient.getBalance({ address: reviewer.address })) >= parseEther('0.002'));
  state.deploymentHash = await reviewerClient.deployContract({
    abi: artifact.abi,
    bytecode: artifact.bytecode,
  });
  await save();
}
if (!state.contract) {
  const result = await receipt(state.deploymentHash);
  assert(result.contractAddress);
  state.contract = result.contractAddress;
  state.deploymentGasUsed = String(result.gasUsed);
  await save();
}
const contract = { address: state.contract, abi: artifact.abi };
assert(await publicClient.getCode({ address: state.contract }));
assert.equal(
  (await publicClient.readContract({ ...contract, functionName: 'reviewer' })).toLowerCase(),
  reviewer.address.toLowerCase(),
);
console.log('Deployment verified:', state.contract, state.deploymentHash);

if (process.argv.includes('--deploy-only')) process.exit(0);
if (!state.fundingHash && (await publicClient.getBalance({ address: supplier.address })) < parseEther('0.001')) {
  state.fundingHash = await reviewerClient.sendTransaction({ to: supplier.address, value: parseEther('0.01') });
  await save();
}
if (state.fundingHash) await receipt(state.fundingHash);

const { bscTestnet: fheChain, sepolia: keyChain } = await import('@fhevm/sdk/chains');
const { createFhevmClient, initFhevmRuntime, setFhevmRuntimeConfig } = await import('@fhevm/sdk/viem');
setFhevmRuntimeConfig({});
await initFhevmRuntime();
const keyClient = createPublicClient({
  chain: sepolia,
  transport: http('https://ethereum-sepolia-rpc.publicnode.com', { timeout: 15_000 }),
});
assert.equal(await keyClient.getChainId(), sepolia.id);
const fhe = createFhevmClient({
  publicClient,
  chain: fheChain,
  options: { keyVerification: { chain: keyChain, client: keyClient } },
});
const scope = { contractAddress: state.contract };
const encrypt = (value, userAddress) =>
  fhe.encryptValue({
    value: { type: 'uint32', value },
    ...scope,
    userAddress,
  });
async function send(client, functionName, args) {
  const { request } = await publicClient.simulateContract({
    ...contract,
    functionName,
    args,
    account: client.account,
  });
  return client.writeContract(request);
}
async function decrypt(client, encryptedValues) {
  const transportKeyPair = await fhe.generateTransportKeyPair();
  const signedPermit = await fhe.signDecryptionPermit({
    signer: { signTypedData: (parameters) => client.signTypedData({ ...parameters, account: client.account }) },
    signerAddress: client.account.address,
    contractAddresses: [state.contract],
    startTimestamp: Math.floor(Date.now() / 1000),
    durationSeconds: 86400,
    transportKeyPair,
  });
  return fhe.decryptValues({ encryptedValues, ...scope, transportKeyPair, signedPermit });
}

for (const [name, amount, expected] of [
  ['under', 85_000, true],
  ['over', 125_000, false],
]) {
  const scenario = (state.scenarios[name] ??= { amount, expected });
  if (!scenario.openHash) {
    const limit = await encrypt(100_000, reviewer.address);
    scenario.openHash = await send(reviewerClient, 'openTicket', [
      supplier.address,
      limit.encryptedValue,
      limit.inputProof,
    ]);
    await save();
  }
  if (!scenario.ticketId) {
    const opened = await receipt(scenario.openHash);
    for (const log of opened.logs) {
      if (log.address.toLowerCase() !== state.contract.toLowerCase()) continue;
      const event = decodeEventLog({ abi: artifact.abi, data: log.data, topics: log.topics });
      if (event.eventName === 'TicketOpened') scenario.ticketId = String(event.args.id);
    }
    assert(scenario.ticketId);
    await save();
  }
  if (!scenario.quoteHash) {
    const quote = await encrypt(amount, supplier.address);
    scenario.quoteHash = await send(supplierClient, 'submitQuote', [
      BigInt(scenario.ticketId),
      quote.encryptedValue,
      quote.inputProof,
    ]);
    await save();
  }
  await receipt(scenario.quoteHash);
  if (scenario.passed) continue;
  const [, phase, limit, quote, decision] = await publicClient.readContract({
    ...contract,
    functionName: 'readTicket',
    args: [BigInt(scenario.ticketId)],
  });
  assert.equal(phase, 2);
  const [clearLimit, clearQuote, clearDecision] = await decrypt(reviewerClient, [limit, quote, decision]);
  assert.equal(Number(clearLimit.value), 100_000);
  assert.equal(Number(clearQuote.value), amount);
  assert.equal(clearDecision.value, expected);
  const [supplierQuote] = await decrypt(supplierClient, [quote]);
  assert.equal(Number(supplierQuote.value), amount);
  await assert.rejects(decrypt(supplierClient, [limit]), /not authorized|not allowed/i);
  await assert.rejects(decrypt(supplierClient, [decision]), /not authorized|not allowed/i);
  scenario.passed = true;
  await save();
  console.log('Verified:', name, 'ticket', scenario.ticketId, 'quote', scenario.quoteHash);
}

if (!state.outsiderDenied) {
  const outsider = privateKeyToAccount(generatePrivateKey());
  const outsiderClient = createWalletClient({ account: outsider, chain: bscTestnet, transport });
  const [, , , quote] = await publicClient.readContract({
    ...contract,
    functionName: 'readTicket',
    args: [BigInt(state.scenarios.under.ticketId)],
  });
  await assert.rejects(decrypt(outsiderClient, [quote]), /not authorized|not allowed/i);
  state.outsiderDenied = true;
  await save();
}
console.log('Verified: outsider denied; both cases and supplier permissions recorded.');
process.exit(0);
