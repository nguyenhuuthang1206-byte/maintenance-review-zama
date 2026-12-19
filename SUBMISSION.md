# Zama track preparation

Status: BSC testnet deployment and two encrypted quote scenarios verified. Live website publication, video recording and entry pending. Spend: $0. No registration or KYC performed.

## Rules and schedule (Vietnam time)

| Milestone | Date |
| --- | --- |
| Submission opens | 19:00, 15 Dec 2026 |
| Zama developer workshop | 17:00, 22 Dec 2026 |
| Submission closes | 06:59, 16 Jan 2027 |
| Published judging end | 06:59, 23 Jan 2027 |
| Winner announcement | After judging; no exact time published |

Sources: https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon and https://www.bnbchain.org/en/blog/introducing-the-bnb-chain-privacy-hackathon-with-65-000-in-base-prizes

Zama advertises 10,000 cUSDT for up to five winners, with a separate bonus for participants who previously submitted in its developer program. HackQuest applies compliance checks and allows KYC where legally mandated. The exact requirements for receiving the Zama track award from Vietnam remain unconfirmed. No paid resource is required for the local build. The unsigned production deployment estimate was 881,899 gas at the RPC quote of 0.1 gwei, about 0.0000881899 tBNB. This does not include later test transactions. HackQuest lists 0.001 tBNB per drip and requires a completed profile; verify the current status and the exact request before proceeding. https://www.hackquest.io/faucets/97

## Evidence to lead with

1. Use case: internal maintenance limits protect negotiation leverage. A supplier can quote without seeing the buyer's maximum.
2. Confidentiality design: show a block explorer or transaction view, then compare with the values visible to each role. Show one outsider denial. Make clear that addresses and lifecycle remain public.
3. Functionality: show two successful end-to-end BSC testnet runs, one under and one over the private limit. Keep actual transaction URLs beside the test command and do not treat local simulation as public deployment.
4. UX and readiness: keep the public sample accessible without a wallet; give judges reproducible live steps and state the prototype boundaries. Keep contracts, data and tests easy to audit.

## Submission checklist

- [ ] Confirm no mandatory KYC for this prize under the user's condition; verify award network/claim route.
- [x] Fund a dedicated reviewer and supplier test wallet with free tBNB.
- [x] Deploy on testnet and record both demo cases and ACL checks. See TESTNET_EVIDENCE.md.
- [ ] Publish source with upstream attribution, live website and signed-off documentation.
- [ ] Record a video of up to 3 minutes. 0:00–0:25 problem; 0:25–1:50 live reviewer/supplier flow; 1:50–2:30 denied access and explorer; 2:30–2:55 limitations and reproducibility.
- [ ] Add codebase, site, required X introduction, and video to HackQuest. Confirm the recorded entry.

## Faucet checks on 19 Dec 2026
- HackQuest showed 0.000529051346921 tBNB in its pool and returned "token dripped failed" for a free 0.001 tBNB request.
- QuickNode's BNB Testnet page kept Continue disabled for the fresh reviewer address and showed "Low balance for this chain and network."
- Reviewer and supplier development wallets created locally for BSC testnet. Keys are encrypted under the current Windows account and stored outside the repository. Existing account or company wallets were not used.

Zama support email sent (19 Dec) to confirm no mandatory identity verification for a Vietnam resident and the chain used for cUSDT. Waiting for response before entering.
