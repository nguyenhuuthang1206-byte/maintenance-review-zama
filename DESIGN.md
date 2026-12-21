# Maintenance Review design

- First screen: verify published receipts without a wallet. Receipt check occupies the 65% panel, with direct explorer links in the remaining 35%.
- Browser simulation and wallet-connected forms are separate paths. Public receipts show actions and ticket IDs. The role matrix explains which numeric values can be decrypted.
- Palette: neutral green canvas 60%, lightly tinted surfaces 30%, ink and one deep green accent 10%. Accent is restricted to interactive controls and links. Panels use a 1 px border.
- Typography: system sans, tabular figures, short headings and one primary action per section. Keyboard focus is visible. Button feedback respects reduced motion.
- Review on 1440 px and 390 px. When the public RPC fails, retain working explorer links and report the failure without implying success.
