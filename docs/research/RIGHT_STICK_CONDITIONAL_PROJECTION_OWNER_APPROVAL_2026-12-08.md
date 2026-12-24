# Owner approval of conditional right-stick rule projections

Technical scope from the approved record.

## Accepted meaning and source identities

This is authorization to evaluate a **named accepted LEFT_STICK rule** on the effective pair obtained from each separately selected D-093 setting. A result means “if this rule's original prerequisites and resolution policy apply to this pair, this is its predicted label.” It is not a report that a right-stick motion triggers the action. Each projection retains the original rule's LEFT_STICK source identity and eligibility, priority, boundary, fighter/state/surface/tap-jump/button/frame qualifiers, and inference status. The selected C-Tilt, C-Smash or C-Special setting is a separate outer identity. C-Smash and C-Special share geometry IDs, not semantic authority.

The source set is finite:

| Projection family | Original accepted rule/context | Permitted result |
| --- | --- | --- |
| Standing Neutral attacks | `Grounded Attacks / Standing / 5 - Neutral`, current two-stage resolver and resolver-local row order | Conditional winner and source row/priority; owner adopts the existing 50° F-Tilt cone for this projection |
| Ordinary Standing movement | Ground/Platform, Tap Jump Off/On: four context IDs and priorities in `DATASET_RESEARCH_FINDINGS_2026-05-10.md` §19.2 | Conditional winner in the original surface/tap-jump context |
| Ordinary aerial attacks | Mario and Richter, established fall, fresh stick plus A on frame one, accepted 2026-12-05 rule | Conditional signed winner; Richter `0.2600..1.1345` angle band remains `INFERRED` |
| Ordinary B-special selection | Standing, Crouching, Airborne, accepted 2026-11-29 frame-one resolver | Conditional context-priority winner and Strong/Weak Side branch; no later flick decay |
| General Airborne movement | `Airborne` workbook General Tap Jump Off/On threshold rows | Variant-qualified numeric predicate eligibility only, including overlaps; no final winner |

The Airborne `Run Off First 4F` Coyote Jump row is excluded because its frame qualifier remains deferred. Other movement contexts whose outcomes are fixture-extracted, including Teeter, Walking, Crouching, Running and Dashing, are not transferred by this decision. No clean or shadowed PNG supplies a new right-stick outcome.

## Pinned replay evidence and limits

- D-093 canonical geometry `data/compiled/ssbu-13.0.1-gc-right-stick/geometry.v1.json` SHA-256 `990966a59eeb709a048ae641260415facdb5744d126a8672b818ef72830a9d35`: 65,536 explicit raw pairs per setting, 561 C-Tilt and 741 C-Smash/C-Special reachable effective pairs. Its source workbook and relay provenance remain as recorded in D-093.
- Grounded Attacks workbook `data/source/IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx` SHA-256 `0e658673187134150b6bccf0c57da1da6efbbbeaa9ff904c6d64db8e723601d5`. Its Standing 50° parameter is `cliff_climb_stick=0.872665` in rows 6 and 11. The accepted resolver's rounded `0.8727` cone produces the same classification on every reachable D-093 pair: no pair lies between the two boundaries. The B56 Jab side guard is a clean-fixture correction, not an imported parameter rule; its region intersects either D-093 table only at `(0,0)`, where no tilt row is eligible.
- The [candidate replay](RIGHT_STICK_PARAMETER_PROJECTION_CANDIDATE_2026-12-08.json) has SHA-256 `585f441d914c7f2c682d802074b2368ece6973b7d4ca543b0e68008ac85cd468`. It pins 13 additional source-file hashes, setting-qualified label/predicate counts and lexically sorted output-ID set digests. It is an independent **non-authoritative validation oracle**, not a compiler input or promoted source. The implementation must recompute every included result from the accepted rules and D-093 geometry. The audit also measures the excluded Run Off First 4F predicate; that measurement does not authorize emitting it.
- Four ordinary Standing movement contexts and the current Standing Neutral resolver replay their accepted LEFT_STICK effective-label baselines exactly. The aerial and special rule functions replay their approved LEFT_STICK partitions. Airborne workbook threshold winners disagree with fixture-extracted LEFT_STICK outcomes at 596 of 10,241 baseline effective IDs in each of three existing maps, so only numeric eligibility is admitted there.
- D-093 has `abs(x) <= 75` for C-Tilt and `abs(x) <= 100` for C-Smash/C-Special. `abs(x) >= 102` Dash, F-Smash and Strong Side-B candidates are unreachable in every setting. This is a geometry consequence, not a game-test result.

Keep the D-094 Mario Standing C-Smash direct gameplay source separate. A conditional Standing Neutral F-Tilt prediction for the same converted pair does not replace D-094's F-Smash action. No right-stick trigger, held/concurrent-input behavior, new fighter/context, manual raw override, no-smash expansion, default LEFT_STICK change, UI/ABI3 integration or new game capture is approved here.
