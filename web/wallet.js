import { createPublicClient, createWalletClient, custom, getAddress, http, isAddressEqual } from 'viem';
import { bscTestnet, sepolia } from 'viem/chains';
import { bscTestnet as fheChain, sepolia as keyChain } from '@fhevm/sdk/chains';
import { createFhevmClient, initFhevmRuntime, setFhevmRuntimeConfig } from '@fhevm/sdk/viem';
import artifact from '../artifacts/contracts/MaintenanceReview.sol/MaintenanceReview.json';

const publicClient = createPublicClient({
  chain: bscTestnet,
  transport: http('https://bsc-testnet-dataseed.bnbchain.org', { timeout: 12_000 }),
});
const keyClient = createPublicClient({
  chain: sepolia,
  transport: http('https://ethereum-sepolia-rpc.publicnode.com', { timeout: 15_000 }),
});
const byId = (id) => document.getElementById(id);
const phases = ['Missing', 'Awaiting quote', 'Awaiting review', 'Closed'];
let active = false;

function cents(input) {
  const value = input.value.trim();
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(value)) throw new Error('Enter a USD amount with up to two decimal places.');
  const [whole, fraction = ''] = value.split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (result <= 0 || result > 4_294_967_295) throw new Error('Amount must be from $0.01 to $42,949,672.95.');
  return result;
}

function ticketId(id) {
  const value = byId(id).value.trim();
  if (!/^\d{1,30}$/.test(value) || BigInt(value) === 0n) throw new Error('Enter a valid positive ticket ID.');
  return BigInt(value);
}

const dollars = (value) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value) / 100);

export async function activate(inputAddress) {
  if (active) return;
  const address = getAddress(inputAddress);
  const walletClient = createWalletClient({ chain: bscTestnet, transport: custom(window.ethereum) });
  let [account] = await walletClient.requestAddresses();
  if (!account) throw new Error('No wallet account was connected.');
  if ((await walletClient.getChainId()) !== bscTestnet.id)
    throw new Error('Select BNB Smart Chain Testnet (chain 97) and reconnect.');
  if (!(await publicClient.getCode({ address }))) throw new Error('No deployed contract was found at this address.');
  const abi = artifact.abi;
  const argsBase = { address, abi };
  const read = (functionName, args = []) => publicClient.readContract({ ...argsBase, functionName, args });
  const reviewer = await read('reviewer');
  let fhePromise;
  let session = 0;
  let busy = false;
  let needsReconnect = false;

  const output = byId('review-result');
  const status = byId('status');
  const live = byId('live');
  const connect = byId('connect');
  const actions = [...live.querySelectorAll('button')];
  const currentAccount = async () => {
    const [current] = await walletClient.getAddresses();
    if (
      needsReconnect ||
      !current ||
      !isAddressEqual(account, current) ||
      (await walletClient.getChainId()) !== bscTestnet.id
    ) {
      throw new Error('Wallet or network changed. Reload and reconnect to continue.');
    }
    return current;
  };
  const marker = () => {
    session += 1;
    needsReconnect = true;
    output.textContent = '';
    status.textContent = 'Wallet or network changed. Reload and reconnect to continue.';
    actions.forEach((button) => {
      button.disabled = true;
    });
  };
  window.ethereum.on?.('accountsChanged', marker);
  window.ethereum.on?.('chainChanged', marker);

  function fheClient() {
    if (!fhePromise) {
      setFhevmRuntimeConfig({});
      fhePromise = initFhevmRuntime()
        .then(() =>
          createFhevmClient({
            publicClient,
            chain: fheChain,
            options: { keyVerification: { chain: keyChain, client: keyClient } },
          }),
        )
        .catch((error) => {
          fhePromise = undefined;
          throw error;
        });
    }
    return fhePromise;
  }

  async function encrypt(value) {
    const client = await fheClient();
    status.textContent = 'Encrypting locally and requesting a Zama input proof…';
    return client.encryptValue({
      value: { type: 'uint32', value },
      contractAddress: address,
      userAddress: account,
    });
  }

  async function write(functionName, args) {
    const current = await currentAccount();
    const { request } = await publicClient.simulateContract({ ...argsBase, functionName, args, account: current });
    await currentAccount();
    status.textContent = 'Review the testnet transaction in your wallet.';
    const hash = await walletClient.writeContract(request);
    status.textContent = 'Waiting for testnet confirmation…';
    const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 60_000 });
    if (receipt.status !== 'success') throw new Error('The transaction reverted.');
    return receipt;
  }

  function handle(id, type, action) {
    byId(id).addEventListener(type, async (event) => {
      event.preventDefault();
      if (busy || needsReconnect) return;
      busy = true;
      actions.forEach((button) => {
        button.disabled = true;
      });
      const generation = session;
      output.textContent = '';
      try {
        await currentAccount();
        const message = await action();
        if (generation === session && message) output.textContent = message;
        if (generation === session) status.textContent = 'Connected to BNB Smart Chain Testnet.';
      } catch (error) {
        if (generation === session) status.textContent = error.shortMessage ?? error.message;
      } finally {
        busy = false;
        actions.forEach((button) => {
          button.disabled = needsReconnect;
        });
      }
    });
  }

  handle('open-ticket', 'submit', async () => {
    const supplier = getAddress(byId('supplier').value.trim());
    const value = cents(byId('limit'));
    if (!isAddressEqual(account, reviewer)) throw new Error('Only the reviewer can open tickets.');
    const proof = await encrypt(value);
    const receipt = await write('openTicket', [supplier, proof.encryptedValue, proof.inputProof]);
    const { decodeEventLog } = await import('viem');
    for (const log of receipt.logs) {
      if (!isAddressEqual(log.address, address)) continue;
      try {
        const event = decodeEventLog({ abi, data: log.data, topics: log.topics });
        if (event.eventName === 'TicketOpened') {
          byId('review-id').value = String(event.args.id);
          byId('limit').value = '';
          return `Ticket #${event.args.id} opened. Share this ID with the assigned supplier.`;
        }
      } catch {
        /* Other contract events are irrelevant to this receipt. */
      }
    }
    return 'Transaction confirmed. Check the receipt for the ticket ID.';
  });

  handle('submit-quote', 'submit', async () => {
    const id = ticketId('quote-id');
    const [supplier, phase] = await read('readTicket', [id]);
    if (phase !== 1 || !isAddressEqual(account, supplier))
      throw new Error('This ticket is not awaiting a quote from your wallet.');
    const proof = await encrypt(cents(byId('quote')));
    await write('submitQuote', [id, proof.encryptedValue, proof.inputProof]);
    byId('quote').value = '';
    return `Quote recorded for ticket #${id}.`;
  });

  handle('load-review', 'submit', async () => {
    const id = ticketId('review-id');
    const [supplier, phase] = await read('readTicket', [id]);
    return phase ? `Ticket #${id}: ${phases[phase]} · Supplier ${supplier}` : `Ticket #${id} does not exist.`;
  });

  handle('decrypt', 'click', async () => {
    const id = ticketId('review-id');
    const [supplier, phase, limit, quote, decision] = await read('readTicket', [id]);
    if (phase < 2) throw new Error('No quote is available for review.');
    const isReviewer = isAddressEqual(account, reviewer);
    if (!isReviewer && !isAddressEqual(account, supplier)) throw new Error('This wallet has no decryption permission.');
    const client = await fheClient();
    const transportKeyPair = await client.generateTransportKeyPair();
    const current = await currentAccount();
    status.textContent = 'Sign a decryption permit for this contract in your testnet wallet.';
    const signedPermit = await client.signDecryptionPermit({
      signer: walletClient,
      signerAddress: current,
      contractAddresses: [address],
      startTimestamp: Math.floor(Date.now() / 1000),
      durationSeconds: 86400,
      transportKeyPair,
    });
    await currentAccount();
    const clear = await client.decryptValues({
      encryptedValues: isReviewer ? [limit, quote, decision] : [quote],
      contractAddress: address,
      transportKeyPair,
      signedPermit,
    });
    if (!isReviewer) return `Your quote: ${dollars(clear[0].value)}.`;
    return `Limit ${dollars(clear[0].value)} · Quote ${dollars(clear[1].value)} · ${clear[2].value ? 'Within budget' : 'Above budget'}.`;
  });

  handle('close', 'click', async () => {
    const id = ticketId('review-id');
    if (!isAddressEqual(account, reviewer)) throw new Error('Only the reviewer can close reviews.');
    await write('closeReview', [id]);
    return `Review #${id} closed. No funds were transferred.`;
  });

  active = true;
  live.hidden = false;
  byId('preview').hidden = true;
  connect.textContent = isAddressEqual(account, reviewer) ? 'Reviewer connected' : 'Wallet connected';
  status.textContent = 'Connected to BNB Smart Chain Testnet.';
}
