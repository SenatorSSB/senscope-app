# Owner approval of frame-one aerial attack selection

Technical scope from the approved record.

## Accepted scope

The source is Super Smash Bros. Ultimate 13.0.1, GameCube adapter `LEFT_STICK`, standard A-button selection. Use Mario for the ordinary rule and Richter for the angled rule. Assume the fighter is airborne, free to act in established open-air fall, and the previous frame has a centered stick and A up. The next frame gets the tested coordinate and the new A press together. Keep C-stick, jump squat and jump-plus-A shortcuts, buffered or earlier-held directions, other airborne contexts, item or tether follow-ups, other fighters, and alternate controllers or versions outside scope.

Output classification is independent of fighter facing. Use a single `EITHER` facing lookup per fighter. Mario uses **Fair/Bair**. Richter uses **Straight Fair/Bair** and **Angled Fair/Bair**. Signed Up Air and Dair remain distinct. Upward and downward angles of Richter's horizontal aerial share the angled membership. The ordinary rule's acceptance covers Mario.

## Accepted effective-output replay

Use the pinned raw-byte lookup for the controller-to-game conversion. Set `X = abs(effective_x)`, `Y = abs(effective_y)` and `angle = atan2(Y, X)` in radians. Evaluate each fighter's checks in order.

| Check | Mario | Richter |
| --- | --- | --- |
| `X < 48` and `Y < 48` | Nair | Nair |
| `X > 24` and `Y > 24` and `0.2600 <= angle <= 1.1345` | Continue to ordinary direction split | Angled Fair/Bair |
| `angle >= 0.8727` | Up Air for positive effective y, Dair for negative effective y | Up Air for positive effective y, Dair for negative effective y |
| Remaining outputs | Fair/Bair | Straight Fair/Bair |

The 48 component cutoff is consistent with the listed `0.4 × 120` neutral threshold. The 24 component cutoff is consistent with the listed `0.2 × 120` stick deadzone. `0.8727` rad reproduces the reviewed ordinary 50-degree partition exactly. The Richter lower `0.2600` and upper `1.1345` radian cutoffs are **inferred from manual paint and accepted as the exact rule for this compiler scope**. Keep the inference designation in machine-visible provenance. `1.1345` rad and `65°` classify the same measured IDs. The angle band uses inclusive comparisons with the integer activation rules already established for this dataset. [Versioned parameter workbook](https://docs.google.com/spreadsheets/d/1UdH2L0xi8dO6jyPCcO5e5-8j7SGzezxkeZuF1uP8uOw/edit)

## Evidence and validation limits

- `Analog Input Mappings manual checks.xlsx`, SHA-256 `7f136323e2e51d6e40d124d1b334af68d664961954c1938aa89ed6590ba566f2`, remains `MANUAL_TEST_EVIDENCE`. `Attacks - Air` contains 6,680 original painted cells and reaches 9,989 distinct measured IDs after signed reflection, with 252 additional IDs resolved only by the approved rule. `Aerials - Angled (Richter)` contains 2,661 original painted cells and reaches 5,717 IDs after reflection. The owner-directed 375-cell interpolation produces 6,601 category-covered IDs, with 3,640 additional IDs resolved only by the approved rule. The vertical colors combine Up Air and Dair. Coverage reports compare categories at these IDs, while the signed outputs come from the approved rule.
- The prior review yielded two facing lookups per fighter. Collapse each old Fair/Bair pair to its approved shared label and compare both resulting lookups ID for ID. An independent replay found agreement on every ID and no change to the signed vertical outcomes. Every `(x,y)` and `(-x,y)` pair shares a label. Reflecting y swaps Up Air and Dair and preserves all other labels. The raw domains, including the unpaired byte-zero edges, read through the measured lookup. The contract below records the exact resulting partition.
- The reviewed JSON SHA-256 is `e2e9281c42b4d6cf8f9ba416139495e3591b96c1f23c1040761dc8941d328092` for ordinary and `4166694ceee46a8cb29434f232b904b8f7fdda9647760f375158b74ea863ebee` for Richter. The archive is supporting evidence. The rules, input identities and output digests on this page give the implementation a reproducible repository-local oracle. This approval supplies the production rule authority for the scoped compiler candidate. The review performed no new in-game trials. [Frame-one Specials precedent](SPECIAL_ACTION_SELECTION_FRAME_ONE_APPROVAL_2026-11-29.md)

### Approved partition checksums

Sort the set's output IDs lexically, encode as UTF-8 joined by LF with no terminal LF, and compute SHA-256. Each fighter totals 10,241 output IDs and 65,536 raw coordinates.

| Fighter | Outcome | Effective IDs | Raw coordinates | Membership SHA-256 |
| --- | --- | ---: | ---: | --- |
| Mario | Nair | 1,681 | 5,041 | `1d0469c1f2cbde6896972a1b03e989af107adff8a3d769c48b41fd5b1728ff1a` |
| Mario | Fair/Bair | 4,744 | 34,086 | `b63bba4cd7f831724930e0d516b3a636fe2113905fd3aa23feb6bdeb5c1788a7` |
| Mario | Up Air | 1,908 | 13,094 | `597206ecabdb540fa38582f16a0b86decf9a8056da8774f9db779eab1ea6cf6c` |
| Mario | Dair | 1,908 | 13,315 | `5628c938339bb9d4939c4f49deb539ba31596c55f979b15ab29b9a264669085f` |
| Richter | Nair | 1,681 | 5,041 | `1d0469c1f2cbde6896972a1b03e989af107adff8a3d769c48b41fd5b1728ff1a` |
| Richter | Straight Fair/Bair | 1,512 | 12,095 | `83d853a35ff81da629f5dd7dbbaba8d153e94035384eceb75180397b6c4525b4` |
| Richter | Angled Fair/Bair | 4,728 | 31,273 | `245c231788a4b4cd1425c3ade4205b7af2fe8d3e3702eb9996baf8f9a9bda2db` |
| Richter | Up Air | 1,160 | 8,496 | `ea33807f7a7ab1d1ec5625039a02b378a7fa203b7c5f8c8db57cefb91ec309d7` |
| Richter | Dair | 1,160 | 8,631 | `0075885ecd1d916a59b20ffb6aab66a3654c5b10bd64b4165feaee152417ca76` |

Pinned SHA-256 for `raw_to_effective.left_stick.json` is `3bff957bb49851b785b0b78a4f41d1a9953aa062a9d510b9e56b8c72e9043a58`, for `effective_outputs.left_stick.json` is `fd7e808f9b0d1896cd2c513b3ef3c8a21e3f948d8ec9fcd357ef3ddc50bf1e1f`, and for `effective_equivalence.left_stick.json` is `33c48a816ab19394bf69bcf22a7d3153a246359cdf87899c7d682783c6717093`.

### Boundary regression cases

| Fighter | Raw x/y | Effective x/y | Output ID | Approved outcome |
| --- | --- | --- | --- | --- |
| Mario | `(163,128)` | `(46,0)` | `left_stick:07272` | Nair |
| Mario | `(164,128)` | `(48,0)` | `left_stick:07380` | Fair/Bair |
| Mario | `(92,128)` | `(-48,0)` | `left_stick:02860` | Fair/Bair |
| Mario | `(161,164)` | `(41,48)` | `left_stick:07077` | Fair/Bair |
| Mario | `(160,164)` | `(39,48)` | `left_stick:06970` | Up Air |
| Mario | `(160,92)` | `(39,-48)` | `left_stick:06928` | Dair |
| Richter | `(164,153)` | `(48,23)` | `left_stick:07390` | Straight Fair/Bair |
| Richter | `(164,154)` | `(48,25)` | `left_stick:07391` | Angled Fair/Bair |
| Richter | `(195,157)` | `(120,32)` | `left_stick:10224` | Angled Fair/Bair |
| Richter | `(162,183)` | `(43,92)` | `left_stick:07203` | Angled Fair/Bair |
| Richter | `(163,186)` | `(46,99)` | `left_stick:07315` | Up Air |
| Richter | `(163,70)` | `(46,-99)` | `left_stick:07229` | Dair |
