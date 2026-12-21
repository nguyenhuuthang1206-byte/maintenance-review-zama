# Maintenance Review · BSC Testnet Evidence

Chain ID: 97. The links below cover deployment, two ticket opens and two quote submissions. The web checker validates the deployment and both quote events through the public RPC.
All quote and budget amounts below are synthetic.
Total gas cost: 0.0003027227 tBNB. Fiat expenditure: USD 0.

- Contract: https://testnet.bscscan.com/address/0x938e7d75217c22581bee93b970a42d12bc02cf7b
- Deployment receipt: https://testnet.bscscan.com/tx/0x28d192ed6ba2b01e9804ed65bb3dfac23e1ef88633b370079aa613273b20634f
- Ticket 1, USD 850 quote against USD 1,000 limit: within budget.
  - Open: https://testnet.bscscan.com/tx/0x9a2e7a0ec33bd1e2589babed4df594f6df7c7a4eb84234beae51e2e97d41bb8a
  - Quote: https://testnet.bscscan.com/tx/0x35ff0654ec4fd95a5eae659be2955d6479fa4080f410c8bfb6e8086fbaecc2e8
- Ticket 2, USD 1,250 quote against USD 1,000 limit: above budget.
  - Open: https://testnet.bscscan.com/tx/0xa25e06bf44f00fccdc1639a6a66b081bbe4248e483b714effeedc2380d8c5031
  - Quote: https://testnet.bscscan.com/tx/0x60324993c60365e62a66914205cb2fb6347389f047208665368624c41da45960
- Zama SDK private decryption verified. Reviewer recovered limit, quote and comparison in both cases. Supplier recovered own quote and received an authorization denial for limit and comparison. An unassigned wallet independently received an authorization denial for the quote.
- Test run is reproducible with scripts/verify-bsc-testnet.mjs and the matching test wallets. The local test checkpoint stores public transaction references only. Decryption permits were used off-chain.
- The deployed build used the default compilation profile (1,390,835 deploy gas). No second deploy was needed to test the feature.
