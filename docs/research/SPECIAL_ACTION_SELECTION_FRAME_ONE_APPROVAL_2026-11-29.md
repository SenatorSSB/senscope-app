# Owner approval of frame-one B-special selection

Technical scope from the approved record.

## Decision scope

The approved rule set is the existing [May 18 resolver](SPECIAL_ACTION_SELECTION_RESOLVER_2026-05-18.md#5-context-specific-priority-rules).
It selects the ordinary first-frame B action from the measured effective
LEFT_STICK x/y and the supplied situation. It uses no later input frames.

| Situation | Checks in order |
| --- | --- |
| Standing | Up at `y >= 60`, then Side at `abs(x) >= 72`, then Down at `y <= -60`, then Neutral |
| Crouching | Up at `y >= 60`, then Down for `abs(x) >= 72 && y <= -80`, then Side at `abs(x) >= 72`, then Down at `y <= -60`, then Neutral |
| Airborne | Up at `y >= 60`, then Down at `y <= -60`, then Side at `abs(x) >= 72`, then Neutral |

When Side wins, the approved frame-one rule selects Strong Side-B at
`abs(x) >= 102` and Weak Side-B below that threshold. The approval covers the
rule and requested product integration in those three situations. Its scope
excludes later flick decay, character-specific moves and availability or
resource fallback, right-stick inputs, and special vector direction and
magnitude after action selection. There is no new game-test observation.

The resolver JSON
`semantic_resolvers/special_action_selection.v0.json` has SHA-256
`6f43068021d358a090d0cdb4f4299e4bfb0ee88a9865effe7041dc92e8eff378`.
The implementation `packages/domain/src/specialActionSelection.ts` has SHA-256
`f74d439fe1dfd2024f0897b76441b600fa845cf33d004544799ee1478f22aeb7`.

## Validation evidence

The source audit checked the manual comparison by reflecting the raw Designer x offset and reading the resulting measured
output. All 13,083 pairs reflected effective x exactly and preserved effective y.
The direct and mirrored paint together cover 9,721 of 10,241 effective outputs,
with zero rule-to-paint mismatches for each situation. The other 520 IDs are
resolved by the rule across the measured lookup.

The only Specials cell changed in the workbook correction was `BO145`: the `#9FC5E8` fill became
`#CFE2F3` and the cell acquired the weak/weak/down annotation. The historical
game test is scoped to effective `(101,-79)`, raw `(194,73)`,
`left_stick:09580`. The painted workbook remains manual comparison evidence.
The rule set draws authority from the owner decision above.
