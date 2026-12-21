import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { network } from 'hardhat';

void describe('MaintenanceReview', async () => {
  const { fhevm, viem } = await network.create();
  const [reviewer, supplier, outsider] = await viem.getWalletClients();
  const reviewerAddress = reviewer.account.address;
  const supplierAddress = supplier.account.address;

  async function createTicket(amount = 100_000) {
    const contract = await viem.deployContract('MaintenanceReview');
    const encrypted = await fhevm.helpers.encryptUint32({
      value: amount,
      contractAddress: contract.address,
      userAddress: reviewerAddress,
    });
    const args = [supplierAddress, encrypted.externalEuint32, encrypted.inputProof] as const;
    await contract.write.openTicket(args);
    return { contract, args };
  }

  async function quoted(amount: number) {
    const { contract } = await createTicket();
    const encrypted = await fhevm.helpers.encryptUint32({
      value: amount,
      contractAddress: contract.address,
      userAddress: supplierAddress,
    });
    const args = [1n, encrypted.externalEuint32, encrypted.inputProof] as const;
    await contract.write.submitQuote(args, { account: supplier.account });
    return { contract, args };
  }

  for (const [quote, expected] of [
    [85_000, true],
    [100_000, true],
    [125_000, false],
  ] as const) {
    void it(`compares ${String(quote)} to a private 100000-cent limit`, async () => {
      const { contract } = await quoted(quote);
      const [, phase, , , decision] = await contract.read.readTicket([1n]);
      assert.equal(phase, 2);
      assert.equal(
        await fhevm.helpers.decryptBool({
          ebool: decision,
          contractAddress: contract.address,
          userAddress: reviewerAddress,
        }),
        expected,
      );
    });
  }

  void it('enforces reviewer, supplier and outsider decryption permissions', async () => {
    const { contract } = await quoted(85_000);
    const [, , limit, quote, decision] = await contract.read.readTicket([1n]);
    const scope = { contractAddress: contract.address };
    assert.equal(
      await fhevm.helpers.decryptUint32({
        ...scope,
        euint32: quote,
        userAddress: reviewerAddress,
      }),
      85_000,
    );
    assert.equal(
      await fhevm.helpers.decryptUint32({
        ...scope,
        euint32: quote,
        userAddress: supplierAddress,
      }),
      85_000,
    );
    await assert.rejects(
      fhevm.helpers.decryptUint32({
        ...scope,
        euint32: limit,
        userAddress: supplierAddress,
      }),
      /not authorized to decrypt/i,
    );
    await assert.rejects(
      fhevm.helpers.decryptUint32({
        ...scope,
        euint32: quote,
        userAddress: outsider.account.address,
      }),
      /not authorized to decrypt/i,
    );
    await assert.rejects(
      fhevm.helpers.decryptBool({
        ...scope,
        ebool: decision,
        userAddress: supplierAddress,
      }),
      /not authorized to decrypt/i,
    );
  });

  void it('rejects unauthorized or repeated state changes', async () => {
    const { contract, args } = await quoted(85_000);
    await assert.rejects(contract.write.submitQuote(args, { account: supplier.account }), /InvalidPhase/);
    await assert.rejects(contract.write.closeReview([1n], { account: outsider.account }), /ReviewerOnly/);
    await contract.write.closeReview([1n]);
    assert.equal((await contract.read.readTicket([1n]))[1], 3);
    await assert.rejects(contract.write.closeReview([1n]), /InvalidPhase/);
  });

  void it('rejects an outsider quote and a proof bound to a different wallet', async () => {
    const { contract, args } = await createTicket();
    await assert.rejects(contract.write.openTicket(args, { account: outsider.account }), /ReviewerOnly/);
    const encrypted = await fhevm.helpers.encryptUint32({
      value: 90_000,
      contractAddress: contract.address,
      userAddress: outsider.account.address,
    });
    const quoteArgs = [1n, encrypted.externalEuint32, encrypted.inputProof] as const;
    await assert.rejects(contract.write.submitQuote(quoteArgs, { account: outsider.account }), /SupplierOnly/);
    await assert.rejects(contract.write.submitQuote(quoteArgs, { account: supplier.account }));
    assert.equal((await contract.read.readTicket([1n]))[1], 1);
  });
});
