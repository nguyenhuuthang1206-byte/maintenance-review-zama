import './style.css';

const byId = (id) => document.getElementById(id);
const sample = byId('sample');
const status = byId('status');
const address = import.meta.env.VITE_REVIEW_CONTRACT?.trim();

function showSample() {
  const fits = Number(sample.value) <= 1000;
  byId('sample-result').textContent = fits ? 'Reviewer result: within budget' : 'Reviewer result: above budget';
}

sample.addEventListener('change', showSample);
showSample();
status.textContent = address
  ? 'Sample mode · Connect a testnet wallet to use the deployed contract.'
  : 'Sample mode · A BNB Smart Chain testnet deployment is required for live actions.';

let pending;
byId('connect').addEventListener('click', async () => {
  if (pending) return;
  if (!address) {
    status.textContent = 'Live mode needs a deployed BSC testnet contract.';
    return;
  }
  if (!window.ethereum) {
    status.textContent = 'Open this page in a browser with a testnet wallet.';
    return;
  }
  pending = true;
  try {
    const { activate } = await import('./wallet.js');
    await activate(address);
  } catch (error) {
    status.textContent = error.shortMessage ?? error.message;
  } finally {
    pending = false;
  }
});
