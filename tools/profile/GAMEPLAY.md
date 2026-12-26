# Design and verify a stick position offline

The [profile CLI](README.md) searches the compiled **Ultimate 13.0.1 GameCube adapter** data used by Design. It works offline after `npm ci`. The output is JSON. A coding agent can do everything below without a browser, network service or connected Glyph.

## Try a complete example

Complete the [CLI setup](README.md#set-up-the-cli) and start at the repository root. The example creates a temporary folder for the generated project. Copy the file to your own folder if you want to keep it.

**Windows PowerShell** — use the following two lines instead of the `mktemp` line. The remaining `npm` commands are the same.

```powershell
$work = Join-Path ([System.IO.Path]::GetTempPath()) ([System.Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $work | Out-Null
```

**macOS and Linux** — run the complete block.

```sh
work=$(mktemp -d)
npm run --silent profile -- goals --search "U-Tilt"
npm run --silent profile -- compatibility tools/profile/examples/travel.query.json
npm run --silent profile -- solve tools/profile/examples/travel.query.json --limit 3
npm run --silent profile -- create --name Travel --backends gamecube --recipe tools/profile/examples/travel.recipe.json --goals tools/profile/examples/travel.checks.json --out "$work/travel.json"
npm run --silent profile -- verify-goals "$work/travel.json" tools/profile/examples/travel.checks.json
```

Open **travel.json** in Senscope. On the Everything plate, hold LT5. Use LF1 with LF2 for up-right or with LF5 for down-right. From rest, try each direction alone, with RF1 (A), and separately with RF2 (B). Assume standing on the ground, Tap Jump off and standard bindings. Release LT5 to restore the usual stick output.

| Direction | Alone | With A | With B | Matches | Selected offset | Effective X, Y |
| --- | --- | --- | --- | ---: | --- | --- |
| 9 ↗ | Walk | U-Tilt | Up-B | 205 | +46, +52 | +71, +85 |
| 3 ↘ | Walk | D-Tilt | Down-B | 196 | +43, −49 | +64, −78 |

The [query](examples/travel.query.json) searches the up-right direction and ranks matches by horizontal input. The [recipe](examples/travel.recipe.json) requests two independent searches. The [checks](examples/travel.checks.json) exercise the resulting assignments and releases. Only directions 9 and 3 change in this teaching example. Other directions retain their base offsets.

## Discover the supported contexts

Prefix each command with `npm run --silent profile --`. For any of the four read-only searches below, add `--out RESULT.json` to write a new result file and print a short receipt. Save large responses to a file. Names in a query are exact and case-sensitive.

| Command | Use |
| --- | --- |
| `goals [--stick left]` | List maps, exact outcome labels, scopes, sources, metrics and presets. Add `--search TEXT` for a case-insensitive substring in a map ID, path, title or outcome. |
| `goals --stick right --setting tilt` | Select `tilt`, `smash` or `special` explicitly. The setting is the player's in-game choice. |
| `solve QUERY.json [--limit N\|all]` | Search all 65,536 positions. Default output includes the best 20. Use `--limit all --out matches.json` for the whole feasible set. |
| `evaluate POINT.json` | Inspect an existing signed offset. Include goal conditions for a match report, or choose maps to inspect. |
| `compatibility QUERY.json` | For two or more conditions, inspect exact intersections and alternatives. |
| `verify-goals PROFILE CHECKS.json` | Check an ABI3 project or inspected draft against simulated press sequences. Failure exits nonzero. |

**Read the evidence for each map.** The same map ID may refer to a projection when the right stick is selected. `gameplay` means a resolved outcome within the supplied context. `projection` applies a left-stick rule to a converted right-stick position. `parameter` lists matching thresholds and can return several or none. Neither projections nor thresholds establish that the game triggers a move. Check `scope`, `context`, `inferred`, `limitations` and any `triggerObserved` flag. Keep the fighter, facing, input timing and starting state within scope. The direct right-stick gameplay data covers the listed Mario C-Smash case only. The aerial attack maps cover Mario and Richter. Richter’s angled cutoffs are inferred.

## Specify a search

A query is one UTF-8 JSON object with unique keys. Copy a map's `id` and the desired outcome's `label` from `goals`. The following example maximizes rightward output. Each row describes a different use of the same coordinate.

```json
{
  "stick": "left",
  "goals": [
    {"map":"grounded_movements.standing.ground.tap_jump_off","outcome":"Walk"},
    {"map":"grounded_attacks.standing.neutral","outcome":"U-Tilt"},
    {"map":"special_action_selection.standing.frame_one","outcome":"Up-B"}
  ],
  "rank":{"metric":"x","order":"max"}
}
```

Use `"stick":"right","setting":"special"` for C-Special. Left is the default and takes no setting. At least one goal or explicit ranking is required for a search. The CLI rejects unknown fields, unsupported maps, invalid outcomes and reversed bounds.

Every goal must match. These are the individual forms.

| Goal | Meaning |
| --- | --- |
| `{"map":"grounded_attacks.standing.neutral","outcome":"D-Tilt"}` | Require an exact label. Use the correct starting stick state. |
| `{"map":"special_action_selection.standing.frame_one","anyOf":["Weak Side-B","Strong Side-B"]}` | Allow any listed outcome. |
| `{"map":"grounded_movements.standing.ground.tap_jump_off","exclude":["Dash"]}` | Reject a position if it matches any listed outcome. For overlapping thresholds use separate required goals to demand simultaneous matches. |
| `{"preset":"no-smash"}` | Exclude the five approved standing-neutral left-stick smash outcomes. This makes no prediction about other contexts or strong inputs generally. |
| `{"metric":"angle","min":20.5,"max":30}` | Require an inclusive effective interval. Equal bounds request an exact value. |

Use `x` and `y` for signed effective components or `absX` and `absY` for their sizes on either side. `angle` is measured in degrees from horizontal, negative down and positive up, identical on the left and right. `magnitude` is effective length capped at 120. For an omnidirectional special use the left-stick dataset's `specialAngle` and `specialMagnitude` after component truncation. For choosing an ordinary B-special use its named outcome. Numeric metrics never establish move selection by themselves.

**Rank after filtering.** Supply a single objective or an ordered list. For example, `"rank":[{"metric":"absX","order":"max"},{"metric":"x","order":"min"}]` maximizes horizontal size and favors left on a tie. Use signed intervals to *require* a side. Without an explicit rank, search favors maximum capped magnitude. Remaining ties sort by raw X then raw Y, ascending. The CLI has no selected direction to infer a preferred side from.

- `feasibleCount` covers the entire search. `optimalCount` counts exact ties on all objectives. `truncated` indicates more results than returned.
- `candidates[].offset` is the signed controller pair used in a recipe. `raw` is the byte pair for a source draft. `effective` holds the game-facing metrics. Retain the actual raw point. Even identical effective outputs can have different outcomes at a raw override.
- A well-formed search with no solution succeeds with zero matches, an empty candidate list and a conflict explanation. An agent must check the count before using the result.

### Shield and avoidance in Design

**Side-B (either strength)** and **No jump** are search shortcuts in Design. For the right stick, `goals` lists supported shortcuts under `shortcuts`. Use those labels in `outcome`, `anyOf` or `exclude`. Check `matches` to see which goals passed. The `outcomes` list shows the individual results, such as **Weak Side-B**. For the left stick, use `anyOf` or `exclude` with the individual names as shown above.

For GameCube-adapter left-stick searches, express the [shield regions](../../docs/dataset/SHIELD_LEFT_CONTRACT_V1.md) using the existing inclusive metric intervals. **No roll** from standing neutral uses `{"metric":"absX","min":0,"max":83}`. **No spot dodge** uses `{"metric":"y","min":-83,"max":120}`. Include both rows for **Avoid both**. These check the effective endpoint only. Input history, competing actions and subsequent rolls are outside this calculation. Shield membership keys are not CLI map IDs.

Run `npm run --silent profile -- solve tools/profile/examples/shield.query.json --limit 1` for the standing Walk and neutral F-Tilt example. The two shield exclusions leave 2,448 positions. Of those, 102 tie at a maximum absolute X of 83.

For **No jump**, exclude all jump winners present in the selected movement map, including any buffered coyote jump. For **No coyote jump**, exclude only the exact **Buffered Coyote Jump** or **Coyote Jump** label for that context. Keep the settings, surface and animation frames explicit. For **Side-B (either strength)** and **No dash**, see the `anyOf` and `exclude` examples above.

### Platform fallthrough and Platform drop

Use **Platform fallthrough** for passing through a platform from above. **Platform drop** starts on the platform. This left-stick query keeps the option to catch the ledge and avoids a drop from standing. It finds 2,402 positions, including `[0,-45]`.

```json
{
  "goals": [
    {"map":"aerial_movements.general.tap_jump_off","outcome":"Platform fallthrough"},
    {"map":"aerial_movements.general.tap_jump_off","exclude":["Don't catch ledge"]},
    {"map":"grounded_movements.standing.platform.tap_jump_off","exclude":["Platform drop"]}
  ]
}
```

A single airborne position can match **Platform fallthrough**, **Don't catch ledge** and **Fast fall eligible** together. Read the full `outcomes` array. Use `exclude` with any of those labels independently. Ledge avoidance and fast-fall eligibility share the same stick range. A fast fall also requires a quick downward input while falling. The platform fallthrough threshold is inferred from the maps. Right-stick results are conditional projections.

### Evaluate a point

Save the following as a JSON file and run `evaluate` on it. Use offsets from −128 to +127. The default with only an offset lists every supported context on the chosen stick. Include `maps` to narrow the output. If `goals` are supplied the report includes their maps plus any explicitly requested ones. A metric-only check needs no map. Read `matches` in goal order, `satisfied` for the conjunction and `results` for the actual outcomes.

```json
{
  "offset":[46,52],
  "maps":["grounded_movements.standing.ground.tap_jump_off"],
  "goals":[{"map":"grounded_attacks.standing.neutral","outcome":"U-Tilt"}]
}
```

### Compare combinations

Use the same query with `compatibility`. All indices start at zero. `counts[i]` counts matches for goal i alone, including shared points. `pairs[i][j]` counts points satisfying both regardless of the other goals. `feasibleCount` counts matches for every goal. Each `patterns` row describes the exact set of goals met by some positions, its count and its highest-ranked example. Positions meeting no goals are omitted.

For example, try X between 50 and 60, Y between 50 and 60, and magnitude between 0 and 60. Every pair works. All three together are impossible. Choose which requirement to relax or place on a separately reachable direction or hold. Ranking alone cannot resolve a conflict.

## Build from goals

In a [recipe](README.md#build-from-a-recipe), a modifier or base direction accepts a signed offset or `{"solve": QUERY}`. An inline query inherits the target stick, requires an explicit rank, and needs a setting for the right stick. A conflicting stick, missing ranking or unsatisfiable request stops creation. Each direction takes the first ranked point. Inspect `selections` for the chosen point, match count, ties and evidence. Use explicit offsets for hand-picked alternatives or fixed stick rules. No other directions are mirrored or optimized automatically.

The portable project stores the resulting coordinates. Keep the recipe and checks separately for redesign. Existing drafts store raw bytes. Use `solve` and put the chosen `raw` pair in the correct asset slot, preserving all other fields. An edit to a shared modifier affects every use.

## Test a profile against goals

The checks file extends [controller scenarios](README.md) with a `checks` array on any step. A step may be setup only. Include at least one check or expectation per scenario and at least one gameplay check in the file. List the complete held set each time. This example tests a fresh attack and release.

```json
{
  "scenarios":[{
    "name":"Travel attack from rest",
    "steps":[
      {"held":[]},
      {"held":["LT5","LF1","LF2","RF1"],"expect":{"buttons":["buttonA"],"leftWinner":"Travel","leftSlot":9},
       "checks":[{"goals":[{"map":"grounded_attacks.standing.neutral","outcome":"U-Tilt"}]}]},
      {"held":[],"expect":{"buttons":[],"leftOffset":[0,0]}}
    ]
  }]
}
```

Each check takes a query. Separate checks can inspect both sticks. The simulator compares original and decoded outputs and evaluates the final position after sublayers, SOCD and priority. The report names the winning modifier, slot, buttons, actual results and any input issues. **Including rank asserts optimality** across all positions meeting that check’s goals. Any tied optimum passes. Omit rank to test feasibility alone.

- Test one direct gameplay context per step in isolation. Keep the opposite stick centered and omit unrelated actions, triggers and D-pad input. Test movement alone, then the attack and special in separate runs. Use `expect` to verify the rest of the report.
- For direct left-stick attacks and specials, show a preceding step with A or B released and a fresh press on the tested step. Standing-neutral and aerial attacks require the preceding left stick centered. For aerials, add a fresh direction with A. For the facing-right held-forward context show positive effective X in the preceding step.
- For direct Mario C-Smash, show both sticks centered on the preceding step. Then move the right stick alone while the left stays centered.
- Use `"coordinateOnly":true` in a check to test the point across alternative uses without enforcing those press conditions. Test the actual bound buttons with separate `expect` assertions. Projections always describe only the converted position. Movement context, fighter, bindings, timing and game state remain assumptions.
- Gameplay verification requires an enabled GameCube route. For other connections use `test` for controller behavior and label game outcomes unverified.
- Add `--goals CHECKS.json` to `create`, `export` or `finish` to require success before writing the file. `finish` still requires its separate `--tests` controller suite. A mismatch returns `ok:false` with failures on stderr. Fix the issue before delivering a backup.

The beta searches each position independently. An agent can compare alternative layouts and test competing rules. The CLI makes no claim that the whole profile uses the fewest modifiers or that a simulated action has been observed in a match.
