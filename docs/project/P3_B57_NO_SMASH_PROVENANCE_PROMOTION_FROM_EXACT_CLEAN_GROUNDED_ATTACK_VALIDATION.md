# Excluding smashes from standing neutral attacks

Technical excerpt for the GameCube adapter left stick in `grounded_attacks.standing.neutral`.

Use the resolved attack label at each coordinate. Exclude only the five source outcomes below.

- `F-Smash`
- `Upward S-Smash` (Up-angled F-Smash)
- `Downward S-Smash` (Down-angled F-Smash)
- `U-Smash`
- `D-Smash`

The [standing neutral resolver](../../apps/web/src/realization/groundedAttackStandingNeutralResolver.ts) uses workbook rules and labels. The unrestricted Standing / 5 - Neutral fixture checks all 10,241 output IDs. The no-smash filter has a narrower scope than a general strong-input threshold.

## Raw center exception

Raw bytes `(128, 128)` give No Attack. Other coordinates with the same converted pair `(0, 0)` have the majority label Jab. Preserve this one raw exception before evaluating a goal. [Lookup implementation](../../tools/profile/left-data.mjs)
