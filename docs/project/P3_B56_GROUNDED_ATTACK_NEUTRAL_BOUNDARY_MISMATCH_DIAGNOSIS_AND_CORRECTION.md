# Standing neutral attacks · Jab and tilt boundary

Technical excerpt for `grounded_attacks.standing.neutral` on the GameCube adapter left stick.

The [resolver](../../apps/web/src/realization/groundedAttackStandingNeutralResolver.ts) evaluates vertical tilt rows with an additional side-angle test. On the converted integer pair `(x, y)`, the Jab region excludes a vertical tilt when all three conditions hold.

- `abs(x) < 30`
- `-87 < y < 87`
- `-0.8727 <= atan2(y, abs(x)) <= 0.8727` in radians

At `x = ±27`, both signs of `y = 30` and `y = 32` give Jab. At the same horizontal input, both signs of `y = 34` give a vertical tilt. Keep the inclusive tilt thresholds and the angle test separate.

## Regression check

The resolver matches all 10,241 output IDs in the Standing / 5 - Neutral map without a restrictor gate. Apply the [raw center exception](P3_B57_NO_SMASH_PROVENANCE_PROMOTION_FROM_EXACT_CLEAN_GROUNDED_ATTACK_VALIDATION.md) when looking up a controller coordinate.
