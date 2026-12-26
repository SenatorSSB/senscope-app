# For developers

Senscope compiles editable profiles into Glyph programs. The simulator evaluates controller inputs and outputs. The gameplay solver queries a separate dataset for a specified fighter, game state and connection.

[Code locations](#follow-a-change-through-the-app) · [File and byte limits](#what-actually-fits-on-glyph) · [Uploads and recovery](#whole-set-uploads-and-interrupted-writes) · [Focused tests](#test-the-boundary-you-changed) · [Full CI setup](docs/ENGINEERING.md#product-checks)

## Run a first check

Use Node.js 26.0.0 from the repository root. This check uses bundled data and requires no controller.

```sh
npm ci --include=dev
npm run typecheck
npm run --silent profile -- solve tools/profile/examples/travel.query.json --limit 1
```

The [Travel query](tools/profile/examples/travel.query.json) intersects Walk, U-Tilt and Up-B in three separate situations on the GameCube adapter. Verify these fields in the JSON response.

| Field | Expected value |
| --- | --- |
| `scanned` | `65536` raw positions |
| `feasibleCount` | `205` matches before limiting the response |
| `candidates[0].offset` | `[46, 52]` after maximizing signed X |
| `candidates[0].raw` | `[174, 180]` after adding 128 to each offset |

To run the editor, start `npm run dev:web` and open the local address Vite prints. See the [CLI guide](tools/profile/README.md#try-it) for profile creation and simulation or the [engineering guide](docs/ENGINEERING.md) for setup and dataset reproduction.

## Follow a change through the app

| If you are changing… | Start here | Keep this behavior |
| --- | --- | --- |
| Navigation and undo | [ProfileIde](apps/web/src/workspaces/ProfileIde.tsx) and [Abi3Session](apps/web/src/builder/Abi3Session.ts) | Check the edit generation after asynchronous work. An older result must never replace a newer draft. Switching tabs inside the app keeps the Glyph session mounted. |
| Buttons and modifiers | [Combination rules](apps/web/src/workspaces/abi3CombinationRules.ts), [assignments](apps/web/src/workspaces/abi3Assignments.ts) and [scenario runner](packages/glyph-native/src/abi3Scenario.ts) | Put a combination ahead of the single holds it overrides. Test both press orders and each release. An assignment can still be referenced by an exclusion after the last button is unbound. |
| Stick positions and goals | [Design](apps/web/src/workspaces/abi3Designer.ts), [single-slot solver](packages/solver/src/index.ts) and [CLI search](tools/profile/gameplay.mjs) | Compare browser and CLI results for the same stick, setting, fighter and situation. The two search paths have distinct entry points. |
| Project import or export | [Project validator](packages/glyph-project/src/abi3Project.ts) and [package compiler](apps/web/src/builder/compileGlyphPackage.ts) | Preserve the original bytes on a failed import. A native program alone loses package details such as plate, name, lighting and connections. |
| Installing profiles | [GlyphSetController](apps/web/src/builder/GlyphSetController.ts) and [direct CLI](tools/profile/glyph.mjs) | Both use [wholeSet.ts](apps/web/src/builder/wholeSet.ts). Route changes through this shared implementation. Local edits and file imports never authorize USB writes. |

## Where a solver shortcut can change an answer

- **Keep all nine directions.** Direction 5 can point off center. Each raw axis runs from 0 to 255 with center at 128. A horizontal [mirror](apps/web/src/workspaces/designDirections.ts) uses `256 - x`. At raw X = 0 there is no representable mirror. Preserve the player's asymmetry.
- **Keep the raw coordinate through lookup.** In the standing neutral attack map, offsets `(0, 0)` and `(+1, 0)` share an output ID. The first gives No Attack and the second Jab. Grouping by ID before applying [raw exceptions](tools/profile/left-data.mjs) changes the answer.
- **Intersect all hard constraints before ranking.** Three goals can overlap in every pair yet share no position. A soft preference cannot rescue a failed constraint. The [search regression cases](tools/profile/coordinate-search.test.mjs) cover these examples and the right-stick setting differences.
- **Retain the evidence for each result.** The data covers Ultimate 13.0.1 with the GameCube adapter. A Switch USB profile can simulate controller output without a Switch USB gameplay map. Keep direct observations, parameter rules and conditional projections distinct. The [no-smash exclusion](docs/project/P3_B57_NO_SMASH_PROVENANCE_PROMOTION_FROM_EXACT_CLEAN_GROUNDED_ATTACK_VALIDATION.md) applies only to standing neutral grounded attacks on the left stick. A general input threshold changes that behavior.

## What actually fits on Glyph

The formats below have independent version fields and limits. A release label change leaves them unchanged. Preserve existing beta files and their required source pin when changing the [firmware target](packages/glyph-protocol/src/correspondence.ts).

| Representation | Version | Contents and limits |
| --- | --- | --- |
| [Portable project](packages/glyph-project/src/abi3Project.ts) | 2 | One editable project with native format 3 |
| [Native program](packages/glyph-native/src/abi3Compiler.ts) | ABI3 | 3,336 bytes for the body |
| [Managed package body](apps/web/src/builder/compileGlyphPackage.ts) | 2 | Native body and authoring manifest within [4,865 bytes](packages/glyph-protocol/src/rich-limits.ts) |
| [Portable profile set](apps/web/src/builder/abi3Set.ts) | 1 | 16 MiB of JSON, up to 30 profiles |

### Native program

The [compiler](packages/glyph-native/src/abi3Compiler.ts) starts with a 104-byte header. Add the sizes below after pooling byte-identical bundles and coordinates. The **3,336-byte body limit** and the individual [schema limits](packages/glyph-native/src/native-v3.schema.json) all apply at once.

| Record | Bytes per entry | Maximum entries |
| --- | ---: | ---: |
| Predicate descriptor | 2 | 96 |
| Predicate term | 2 | 768 |
| Distinct button bundle | 4 | 187 |
| Physical input group | 3 | 59 |
| Button override | 2 | 128 |
| Distinct nine-point table | 18 | 128 |
| Distinct fixed point | 2 | 128 |
| Stick effect | 12 | 128 |
| Trigger rule | 5 | 32 |

For example, adding one effect with a new nine-point table costs 30 bytes. Reusing an identical table costs 12. Editing one copy later can split the shared table and consume those 18 bytes. Check `report.remainingBodyBytes` after compilation. The 16 modifier assignments have their own limit even with room left. Each stick needs an unconditional effect at priority 255. Predicates can refer only to earlier predicates.

The [maximum fixture](packages/glyph-native/test/fixtures/abi3/README.md) uses all 3,336 bytes. Its standalone wrapper takes five more bytes. The capacity fixture uses 2,079 bytes and requires its own remap context to decode. A round trip needs the exact preprocessing data, including remap order. Compare both body and wrapper bytes with the independent fixtures before changing the encoder or decoder.

### Package and labels

The [package body](packages/glyph-protocol/src/rich-limits.ts) has a separate 4,865-byte ceiling. A [profile name](packages/glyph-project/src/packageSettings.ts) can use 17 UTF-8 bytes. The [authoring manifest](packages/glyph-protocol/src/authoring-manifest.ts) allows up to 28 entries and 64 bytes each, with **371 bytes total** including a five-byte header and one length byte per entry. Test multibyte names.

Equal tables can have distinct names. [Name recovery](apps/web/src/builder/abi3Names.ts) checks their associations against the compiled program. If a generated name index overflows, the app keeps names in the project and reports `project-only`. Preserve the warning and editable project. A [reconstructed download](apps/web/src/builder/installation/reconstructObservedAbi3Profile.ts) may have generated names even when the program is identical.

## Whole-set uploads and interrupted writes

1. **Read a consistent baseline.** The USB vendor and product IDs narrow the port chooser. The shared client checks the beta identity, status, Config, paged directory and individual records. Preserve the final status check. Slot revisions can restart at one after replacement, so a revision alone can miss changed programs or labels.
2. **Stage the full list locally.** A set can occupy up to 16 MiB as JSON. Upload requires 1–30 unique project IDs. Array order becomes zero-based display rank. Portable defaults refer to project IDs and must support the chosen connection. The upload translates them into one-based slots in DInput, XInput, GameCube, Switch order. Zero means no selection. Opening a set in merge mode keeps omitted profiles and defaults. Replacement drops omitted profiles and clears omitted defaults. Test a reorder followed by removal of the startup profile.
3. **Check compatibility and retain the intended set before writing.** Command 10 bytes 18–23 must be `02 03 05 01 01 00` (original Beta 1), `02 03 05 01 03 00` (adds L3/R3) or `02 03 05 01 07 00` (also displays Reactive and Breathe). The last two bytes are little-endian flags. Keep the animation IDs on older devices, including recovery. Missing lighting support is a display warning. Digital bits 12 and 13 are L3 and R3 in the same four-byte bundle. Bits 14 and 15 remain reserved. Check all bundles including unreferenced assets against the fresh identity, even in recovery. A slot can fail admission after BEGIN has already replaced part of the old set. The browser keeps [projects](apps/web/src/builder/storageDatabase.ts) and the [pending transfer](apps/web/src/builder/pendingGlyphSet.ts) in separate IndexedDB databases. Keep the pending record's insert, readback and conditional deletion so two tabs cannot overwrite each other's retry data. The CLI writes and verifies a private retry file. A storage failure must prevent the first write.
4. **Recheck the baseline, send and verify.** One upload uses a start request, one request per ordered package and a finish request. Keep one exchange in flight. [Browser serial](apps/web/src/builder/glyphSerial.ts) and the [CLI worker](tools/profile/glyph_serial.py) allow 60 seconds for an individual reply. A full library can take longer. Preserve the [bounded request types](packages/glyph-protocol/src/complete-package.ts) and reject extra or truncated replies.
5. **Compare before retrying.** The final acknowledgement can be lost after the write succeeds. Reconnect and compare the compiled ordered packages and four startup choices. The portable JSON digest identifies the reviewed file, while downloaded project IDs can change. If the contents match, finish without resending. Otherwise keep the retry copy and require explicit review. See [recovery instructions](docs/handbook/10-apply.md) before considering a destructive Fresh Install.

## Test the boundary you changed

| Change | Focused check from the repository root |
| --- | --- |
| Compiler, simulation or decoding | `npm run typecheck` then `node --test packages/glyph-native/test/abi3-corpus.mjs`. These tests import the emitted modules. |
| Read-only Web Serial session and framing | `npx vitest run packages/glyph-device/src packages/glyph-protocol/src` with [synthetic wire fixtures](packages/glyph-device/test-fixtures/README.md). |
| Search, profiles or CLI serial adapter | `npm run test:profile`. The [CLI](tools/profile/cli.mjs) bundles checked-out source directly. |
| Browser, navigation or uploads | `npm run build:web` then `npm run test:web:production`. [Transfer tests](apps/web/e2e/profile-ide-guarded-management.spec.ts) replay firmware harness frames, including a stale baseline, unavailable storage, interruption and a lost final reply. |
| Gameplay data | [Bundled checks and source reproduction](docs/ENGINEERING.md#reproduce-a-dataset). For solver changes, compare browser results with the [CLI query](tools/profile/GAMEPLAY.md). |
| Player instructions | `npm run check:handbook` and the [handbook review](docs/handbook/MAINTENANCE.md). |

The [cold library test](apps/web/e2e/bundle-loading.spec.ts) allows **less than 800,000 decoded JavaScript bytes**, including preloads. Keep heavy editors lazy. A failed chunk download must leave the unsaved profile available to save. Keep the same browser profile and origin when testing persistence. The launcher uses `http://127.0.0.1:48261/`. A Vite port has separate browser storage.

Before submitting, follow the [CI setup](docs/ENGINEERING.md#product-checks) and run `npm run ci` on a clean commit. The [desktop packager](launcher/package.py) embeds the built site in every executable, so a web change needs [rebuilt desktop archives](launcher/README.md) to reach installed users.

Use synthetic profiles in [contributions](CONTRIBUTING.md). Test firmware compatibility changes against matching fixtures and separately on authorized hardware. A transcript replay cannot establish physical recovery after unplugging a controller.
