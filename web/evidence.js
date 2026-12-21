const endpoint = 'https://bsc-testnet-dataseed.bnbchain.org';
const contract = '0x938e7d75217c22581bee93b970a42d12bc02cf7b';
// QuoteSubmitted(uint256), declared in MaintenanceReview.sol.
const quoteTopic = '0x44a8692ca98f57af102cfaf2bfc1ebb74a97e6da1868db9f18b422234a919033';

async function rpc(method, params = []) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('RPC unavailable');
  const { result, error } = await response.json();
  if (error) throw new Error('RPC error');
  return result;
}

async function receipt(link) {
  const hash = new URL(link.href).pathname.split('/').pop();
  const result = await rpc('eth_getTransactionReceipt', [hash]);
  if (result?.status !== '0x1' || result.transactionHash?.toLowerCase() !== hash) {
    throw new Error('Receipt mismatch');
  }
  return result;
}

export async function verifyPublishedRun(deployment, tickets) {
  const [chain, deployed, ...quotes] = await Promise.all([
    rpc('eth_chainId'),
    receipt(deployment),
    ...tickets.map(receipt),
  ]);

  if (chain !== '0x61' || deployed.contractAddress?.toLowerCase() !== contract) {
    throw new Error('Wrong chain or deployment');
  }

  for (const [index, quote] of quotes.entries()) {
    const ticket = BigInt(tickets[index].dataset.ticket);
    const id = '0x' + ticket.toString(16).padStart(64, '0');
    const hasQuote = quote.logs.some(
      (log) => log.address?.toLowerCase() === contract && log.topics[0] === quoteTopic && log.topics[1] === id,
    );
    if (quote.to?.toLowerCase() !== contract || !hasQuote) throw new Error('Quote event mismatch');
  }
}
