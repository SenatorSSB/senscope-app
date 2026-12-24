# Shield left-stick numerical dataset v1

[Accepted numerical source](../research/ultimate-20261214/pikachu-shield/boundaries/adoption.md)

Use [shield.left.v1.json](../../data/compiled/ssbu-13.0.1-gc-shield/shield.left.v1.json) only for numerical questions about a single coordinate. Its SHA-256 is `f70325a2421ac3dbae322ce45f4280ba373bd7917e86834b77295fc2e3e55cb4`. The independent namespace preserves the existing 40 LEFT_STICK sources and 227 memberships. No change to a V0 registry, profile schema, app-local threshold or runtime loader is implied.

## Domain and provenance

The top-level values `schema_version = 1`, `dataset_id = ssbu-13.0.1-gc-shield`, `context_id = shield.left.v1`, `input_source = LEFT_STICK` and `semantic_level = numerical_coordinate_filter` identify this contract. The source `GUARD-LEFT-V1` is owner policy for this calculation, including the negative-X mirror. Production generation pins its record bytes and the three [measured tables](../../data/compiled/ssbu-13.0.1-gc-left-stick/) by SHA-256. The record path is provenance for audits. Consumers need only the versioned artifact and compatible geometry.

Raw points are unsigned 8-bit pairs in the 13.0.1 GameCube-adapter model. Add 128 to each signed profile offset for lookup. Resolve an effective output ID through `raw_to_effective.left_stick.json`. Read signed effective integers `x,y` from `effective_outputs.left_stick.json`. Expand an ID using `effective_equivalence.left_stick.json`. Use all 65,536 points and all 10,241 classes with no raw exception. Apply no further rounding, scaling, deadzone, angle test, truncation or clamp. Neither the integer comparison nor the mirror is derived from a radial measurement.

## Memberships and maps

Let `H = abs(x) >= 84` and `D = y <= -84`. A filter may match at the same time as another. The four regions are mutually exclusive. Each row is also individually searchable. All intervals are closed.

| Key in `memberships` | Label | Condition | IDs | Raw |
|---|---|---|---:|---:|
| `shield.left.v1.horizontal` | Horizontal threshold | H | 2,548 | 30,796 |
| `shield.left.v1.downward` | Downward threshold | D | 1,274 | 15,526 |
| `shield.left.v1.exclude_horizontal` | Exclude horizontal threshold | abs(x) ≤ 83 | 7,693 | 34,740 |
| `shield.left.v1.exclude_downward` | Exclude downward threshold | y ≥ −83 | 8,967 | 50,010 |
| `shield.left.v1.neither` | Neither threshold | !H and !D | 6,511 | 22,563 |
| `shield.left.v1.horizontal_only` | Horizontal only | H and !D | 2,456 | 27,447 |
| `shield.left.v1.downward_only` | Downward only | !H and D | 1,182 | 12,177 |
| `shield.left.v1.both` | Both thresholds | H and D | 92 | 3,349 |

Each record has `kind` (`numerical_filter` or `region`), `label`, `all_of`, `output_ids`, `output_id_count`, `raw_count` and `output_ids_sha256`. Evaluate every interval in `all_of` on the same pair. `absX` is absolute effective X and `y` is signed effective Y. The result must agree exactly with inclusion of the ID. The digest covers UTF-8 bytes of ascending unique output IDs joined with LF, with no trailing LF. Use `regions_by_mask[Number(H) + 2 * Number(D)]` for a single legend key, preserving both independent matches at index 3. No implied winner. Use the same ID membership on raw and effective surfaces.

Reject missing or incompatible data. Validate schema, identity, source, geometry hashes, keys, intervals, counts, ID universe, unique sorted lists and digests before using a new release. Require exact complements and complete disjoint partition. A bad ID, unsupported input source, unmeasured pair or invalid raw point is an error. Never assign a fallback region. Unknown history does not affect a numerical result. The artifact has no gameplay-outcome field.

## Verification

Run `python3 -B tools/dataset-compiler/compile_shield.py` and
`python3 -m pytest tools/dataset-compiler/tests/test_shield.py` from the repository root.
The standalone [compiler](../../tools/dataset-compiler/compile_shield.py) verifies the
technical excerpt by its own hash. The artifact records the digest of the original
decision for provenance. The workbook and observations were reviewed separately.

No roll, spot dodge, jump, positive guard, action avoidance or recovery guarantee follows from these memberships. Changes in scope, semantics or authority require an explicit new decision and reviewed contract.
