# Frame-one special selection

Technical excerpt for the GameCube adapter left stick in Ultimate 13.0.1. Use the converted integer pair `(x, y)` on the frame B is pressed. This rule chooses the action. It cannot determine the travel vector or later inputs.

## 5. Context-specific priority rules

Test the conditions from left to right and return the first match. Up B requires `y >= 60`, Down B requires `y <= -60`, and Side B requires `abs(x) >= 72`. If Side B wins, use Strong at `abs(x) >= 102` and Weak otherwise.

| Situation | Selection order |
| --- | --- |
| Standing | Up B → Side B → Down B → Neutral B |
| Crouching | Up B → Down B if `abs(x) >= 72` and `y <= -80` → Side B → Down B → Neutral B |
| Airborne | Up B → Down B → Side B → Neutral B |

## Regression examples

| Converted pair | Standing | Crouching | Airborne |
| --- | --- | --- | --- |
| `(71, 0)` | Neutral B | Neutral B | Neutral B |
| `(72, -60)` | Weak Side B | Weak Side B | Down B |
| `(101, -79)` | Weak Side B | Weak Side B | Down B |
| `(72, -80)` | Weak Side B | Down B | Down B |
| `(102, 0)` | Strong Side B | Strong Side B | Strong Side B |

[Implementation](../../packages/domain/src/specialActionSelection.ts) · [Scope and validation](SPECIAL_ACTION_SELECTION_FRAME_ONE_APPROVAL_2026-11-29.md)
