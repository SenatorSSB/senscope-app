# Standing movement priorities

Technical excerpt from the standing movement rules for Ultimate 13.0.1 and the GameCube adapter. The four variants below use the converted left-stick pair `(x, y)` and the Standing sheet of `Grounded Movements/Values & Maps.xlsx`.

## 19.2 Standing map reconstruction results

Each variant matches the map at all 65,536 raw coordinates. Evaluate the matching rules in the order shown. A later match replaces an earlier one. Use No Action if no rule matches.

| Surface | Tap Jump | Lower to higher priority |
| --- | --- | --- |
| Ground | Off | Deadzone → Walk/Turnaround → Dash → Crouch |
| Platform | Off | Deadzone → Walk/Turnaround → Dash → Crouch → Platform Drop |
| Ground | On | Deadzone → Walk/Turnaround → Short Hop → Full Hop → Crouch → Dash |
| Platform | On | Deadzone → Walk/Turnaround → Short Hop → Full Hop → Crouch → Platform Drop → Dash |

| Rule | Match |
| --- | --- |
| Deadzone | `abs(x) < 24` and `abs(y) < 24` |
| Walk/Turnaround | `abs(x) >= 24` |
| Dash | `abs(x) >= 102` |
| Short Hop | `y >= 84` |
| Full Hop | `y >= 90` |
| Crouch | `y <= -80` |
| Platform Drop | `y <= -83` |

The [projection compiler](../../tools/dataset-compiler/scripts/right_stick_projection_rules.mts) stores highest priority first and takes the first match. Teeter and other movement states fall outside these four variants. Applying these rules to a converted right-stick pair gives a conditional prediction only.
