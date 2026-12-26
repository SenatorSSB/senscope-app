# Building and checking Senscope

Run commands from the repository root. Start with [the developer guide](../DEVELOPERS.md) for a sample query, code locations and firmware limits.

## Local development

Use Node.js 26.0.0 and npm with workspace support. The editor and profile CLI use the compiled datasets in this repository. No controller, Python environment or original research workbooks are required for this step.

```sh
npm ci --include=dev
npm run typecheck
npm run dev:web
```

Open the loopback address that Vite prints. For a production build, run `npm run build:web`. Serve `apps/web/dist` from the web root on HTTPS or loopback. For a release rehearsal, set `SENSCOPE_HOST_SOURCE` to the clean checkout’s full Git revision before building. [Vite](../apps/web/vite.config.ts) accepts 40 lowercase hexadecimal digits and defaults to `development-unbound`.

For an interrupted upload, use the same browser profile and origin, including the port. [Pending upload storage](../apps/web/src/builder/pendingGlyphSet.ts) validates the set and its digest. On reconnect, [GlyphSetController](../apps/web/src/builder/GlyphSetController.ts) compares the intended set with the device readback. A build revision alone cannot establish that an upload succeeded.

## Product checks

The [product workflow](../.github/workflows/check.yml) uses Node.js 26.0.0, Python 3.14 and the Chromium version selected by Playwright. After installing npm dependencies, run the following in a Git clone. These shell commands use a POSIX virtual environment.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r tools/dataset-compiler/requirements.txt
npx playwright install --with-deps chromium
git status --porcelain
npm run ci
```

- **Clean checkout.** [The archive check](../tools/glyph-offline/clean-archive.mjs) requires an empty `git status --porcelain` result, runs `git archive HEAD` and reinstalls dependencies from the npm cache. Commit the changes you want tested on your branch first. If the offline install reports a missing package, run `npm ci` with network access in the same environment. For uncommitted changes or an extracted source ZIP, use the [focused checks](../DEVELOPERS.md#test-the-boundary-you-changed).
- **Browser tests.** [Playwright](../playwright.config.ts) starts its own preview server on `127.0.0.1:4173`. Set `SENSCOPE_TEST_PORT` to a free port if needed. The workflow sets `SENSCOPE_TEST_WORKERS=2`.
- **Dataset checks.** Product CI verifies bundled data, including the parameter references, membership checksums, semantic audit and Shield filters. [Rebuilding from original inputs](#reproduce-a-dataset) is a separate task.
- **Desktop checks.** The [desktop workflow](../.github/workflows/desktop.yml) runs separately. See [launcher builds](../launcher/README.md) for native packaging and tests.

## Follow an edit

1. [ProfileIde](../apps/web/src/workspaces/ProfileIde.tsx) coordinates local work, history and lazy views. A browser history entry can be the hashless site root. Replacing that entry when normalizing it preserves Forward. Keep the mounted Glyph session across page switches and never discard a pending update to simplify navigation.
2. [Glyph project](../packages/glyph-project/src) owns portable projects. [Glyph native](../packages/glyph-native/src) compiles and decodes the controller program. [Package compilation](../apps/web/src/builder/compileGlyphPackage.ts) carries names, modes, ranks, lighting and editor metadata separately. Keep the complete package. ABI3 projects use portable version 2 and native format 3. [Profile sets](../apps/web/src/builder/abi3Set.ts) have their own version, order and per-route defaults. A layout describes a design and cannot identify the mounted plate.
3. [GlyphSetController](../apps/web/src/builder/GlyphSetController.ts) owns the downloaded library and local working copy. [Browser serial](../apps/web/src/builder/glyphSerial.ts) holds an exclusive port and frames requests. [Pending upload storage](../apps/web/src/builder/pendingGlyphSet.ts) retains the complete intended set in IndexedDB before the first write. It clears after verified readback or explicit removal. A missing reply can follow a committed change. Reconnect, compare and request an explicit retry only if needed.
4. [Profile commands](../tools/profile/README.md#connect-directly-to-glyph) share the browser compiler, importer, simulation and [whole-library transfer](../apps/web/src/builder/wholeSet.ts). The CLI uses a private retained file and direct serial access. Offline folder sharing hands an edited set back to the browser for review. A file cannot authorize a write.

Only a complete verified download becomes editable. In the browser, order, removal, replacement and startup changes stay local until **Upload to Glyph**. Both hosts check the saved version, send the complete ordered set and verify the resulting profiles and startup defaults. Track the local project, saved slot and active profile separately. Recovery can restart the exact interrupted set. A manual Fresh Install erases saved profiles and settings. The [browser journeys](../apps/web/e2e/profile-ide-guarded-management.spec.ts) replay firmware harness responses through the Web Serial adapter. Test on hardware separately.

## Portable files

The beta accepts native ABI3 only. Both local storage and file import validate the same project schema. An unsupported backup remains unchanged. To test refusal, change the version of a synthetic example without adding a compatibility parser or older fixtures.

| Input | What to preserve | How to check |
| --- | --- | --- |
| [`senscope-glyph-project`](../packages/glyph-project/src/abi3Project.ts) | Format version 2 contains native format 3, project ID, source pin, plate, settings, native source text, stored labels and authoring origin. Keep the original file when importing or reconstructing. | Validate and compile with the [profile commands](../tools/profile/README.md). An exported project cannot grant device access. |
| [`senscope-abi3-set`](../apps/web/src/builder/abi3Set.ts) | Version 1, up to 30 unique project IDs within 16 MiB. Array order controls display order. Optional route choices in `defaults` refer to project IDs. | [Inspect and compare sets](../tools/profile/README.md#named-profiles-and-ordered-sets). CLI slots start at 1. Only the browser’s file merge preserves unlisted profiles and unspecified defaults. A whole-set upload requires 1–30 profiles and clears omitted defaults. |
| [Technical workbench](handbook/12-workbench.md) study | Neutral modifier data uses raw coordinates. Keep it separate from installed ownership and from complete projects. | Inspect the imported study before saving. |

Use the same [compiler](../apps/web/src/builder/compileGlyphPackage.ts) for browser and command-line edits. A project ID, installed record ID, display slot and file name answer different questions. [Fresh-read comparison](../tools/profile/README.md#check-a-fresh-read) checks exported representations. For example, an export can normalize No cleaning to Neutral. Keep the warnings and the original backup.

## Controller and gameplay evidence

Store raw controller coordinates. Keep all nine independent directions including neutral, which can be off-center. [Domain](../packages/domain/src), [dataset](../packages/dataset/src) and [solver](../packages/solver/src) turn raw values into effective outputs, equivalent raw choices and recommendations. Controller simulation alone cannot establish gameplay.

The supported dataset context is Ultimate 13.0.1 with the GameCube adapter. The [left-stick artifacts](../data/compiled/ssbu-13.0.1-gc-left-stick) map 65,536 positions to 10,241 output IDs. This default left-stick bundle has 40 source candidates, 40 promoted sources and 234 memberships. The no-smash exclusion covers 3,538 outputs only for Grounded Attacks, Standing, 5 - Neutral, left stick. A no-strong-input threshold is a different predicate. Keep movement components, capped magnitude and truncated special vectors distinct. Frame-one claims retain their fighter and state restrictions. [Right-stick assets](../apps/web/public/datasets/ssbu-13.0.1-gc-right-stick) distinguish geometry, standing C-Smash outcomes and conditional projections. A conditional projection does not prove that the game entered that situation.

### Shield and map inputs

See [Ultimate parameters](../data/reference/ultimate-13.0.1/README.md) for the public source and optional comparison. The [Shield contract](dataset/SHIELD_LEFT_CONTRACT_V1.md) separately defines eight numerical filters and regions for the left stick. On effective coordinates, **Roll** selects the horizontal check `abs(x) >= 84` alone, **Spot dodge** the downward check `y <= -84` alone and **Spot dodge and roll** their intersection. The negative X mirror is an adopted assumption. The four regions partition the measured IDs. Shield filters are counted separately from the movement and attack memberships.

The [Designer loader](../apps/web/src/dataset/shieldDesignerDataset.ts) checks artifact and geometry hashes before joining IDs. The [CLI](../tools/profile/GAMEPLAY.md#shield-and-avoidance-in-design) uses inclusive metric ranges. The priority tip is conditional guidance. Neither a guaranteed first action nor the path taken to a position is encoded by a color.

### Read the evidence for a goal

- A hard constraint removes a candidate. Soft scores only order survivors. A seed is a starting point. Use absolute effective X for horizontal movement, absolute effective Y for vertical behavior and `min(120, hypot(x,y))` for generic capped magnitude. For omnidirectional specials, zero each component with absolute value below 24 before computing angle and capped length. See [metric implementation](../tools/dataset-compiler/dataset_compiler/derived_metrics.py).
- [Ordinary frame-one specials](research/SPECIAL_ACTION_SELECTION_FRAME_ONE_APPROVAL_2026-11-29.md) select an action in a specified situation. The vector after selection answers a separate question. The [aerial Designer extension](research/AERIAL_ATTACK_SELECTION_FRAME_ONE_APPROVAL_2026-12-05.md) covers fresh stick plus A in established fall for Mario and Richter. Keep Fair/Bair combined and the Richter angle rule inferred.
- [Standing C-Smash](research/STANDING_C_SMASH_GENERAL_OWNER_APPROVAL_2026-12-07.md) uses the specified Mario setup. [Projected rules](research/RIGHT_STICK_CONDITIONAL_PROJECTION_OWNER_APPROVAL_2026-12-08.md) retain their original conditions, even when two settings share geometry.

[Standing movement priorities](dataset/DATASET_RESEARCH_FINDINGS_2026-05-10.md#192-standing-map-reconstruction-results) apply to the four ground and platform variants. For standing neutral attacks, preserve the [Jab and tilt boundary](project/P3_B56_GROUNDED_ATTACK_NEUTRAL_BOUNDARY_MISMATCH_DIAGNOSIS_AND_CORRECTION.md) and [raw center exception](project/P3_B57_NO_SMASH_PROVENANCE_PROMOTION_FROM_EXACT_CLEAN_GROUNDED_ATTACK_VALIDATION.md). [Strong-input bounds](../apps/web/src/realization/noStrongInputThresholds.ts) filter eligibility separately.

Standing attacks use the Neutral or Forward map to select the action first. For an F-Tilt or F-Smash, use the converted GameCube components. A vertical component below 24 in absolute value leaves the attack straight. Otherwise, measure the signed angle with `atan2(y, abs(x))`. The upward and downward boundaries are +0.28 and −0.28 radians, inclusive. The workbook’s Y value of 35 illustrates one horizontal input. The two angled tilts share a map color. Check F-Smash direction against the separate F-Smash Angle map. The right-stick conditional predictions use the same rule and remain separate from the observed C-Smash map.

The source paths and original rule digests in the compiled projection tables are stable identifiers. [Evidence verification](../tools/dataset-compiler/scripts/publicEvidence.mts) checks the source digest and the separate digest of each public technical excerpt. [Projection tests](../packages/dataset/tests/rightStickProjectionCompiler.test.ts) recompute the results and compare the generated bytes with the shipped tables.

### Airborne and edge movement

The unrestricted GameCube Airborne images have two downward bands. The sheet labels conflict with its numeric rows. The game dump gives `through_passable_ground_stick_y` as +0.56 while Airborne row 12 repeats the grounded `pass_stick_y` value of −0.6875. Use the painted transitions and the separate platform checks for the current model. All limits below are inclusive, on converted Y.

| Goal | Boundary | Interpretation |
| --- | --- | --- |
| Platform fallthrough | −68 or lower | Inferred from the first airborne band. The sign convention and exact in-game cutoff still need confirmation. |
| Don't catch ledge | −80 or lower | Held input at `cliff_catch_cancel_stick_y`. |
| Fast fall eligible | −80 or lower | `dive_cont_value` with separate flick timing. A static point cannot test `dive_flick_frame_value`. |
| Platform drop | −83 or lower | Grounded platform maps use `pass_stick_y`. |

A lookup keeps one label per colored region. Its optional `outcome_groups` expands a region into simultaneous conditions for memberships, CLI evaluation and solver inclusion or exclusion. Use `getOutcomeLabels` for the map legend and `getGoalLabels` for searches. Keep the two −80 checks separate. Do not infer input timing from a held coordinate. Right-stick airborne projections test each condition on the selected conversion independently.

With Tap Jump on, the eight edge maps overlay the buffered jump window at converted X ≥ 90 and Y from 68 through 83. On the two Dash edge maps, the overlay over gray (`#1E1E84`) and red (`#5C0066`) both mean Buffered Coyote Jump. Check offsets `[54,45]` and `[60,45]` for F15 and F16 onward. The corresponding non-edge maps keep their original movement results.

### Reproduce a dataset

The following commands rebuild the [left-stick dataset](../data/compiled/ssbu-13.0.1-gc-left-stick). They require the original files listed in the [source inventory](../data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json). The repository excludes these workbooks and images. Use independently authorized copies in the ignored `data/source/` directory and the Python environment from [Product checks](#product-checks).

```sh
npm run check:source-inventory
python3 tools/dataset-compiler/compile_dataset.py --source data/source --out .venv/dataset-review
npm run test:python
```

The [inventory check](../tools/dataset-compiler/check_source_inventory_freshness.py) compares relative paths, byte counts and SHA-256 digests for every file, including unexpected extras. Use a new output directory. Compare outputs against committed artifacts, accounting for machine-specific root paths in `manifest.json` and `source_files.json`. Keep local paths and original research files out of commits.

The [Shield verification](dataset/SHIELD_LEFT_CONTRACT_V1.md#verification) runs against the committed geometry. The [optional workbook comparison](../data/reference/ultimate-13.0.1/README.md#optional-research-check) computes the parameter index in memory. Neither requires the full source inventory.

## Validation and contributions

Include a minimal reproducer and a regression test with a behavior change. Use synthetic profiles. For browser changes, check an empty browser profile and an existing draft, including unsaved edits, keyboard access and interrupted downloads. Follow [handbook maintenance](handbook/MAINTENANCE.md) when the player workflow changes.

Keep gameplay evidence separate from UI changes. Preserve the file, storage and protocol versions when changing the beta release label. For a new firmware pairing, compare generated package bytes to the matching fixtures and record hardware results separately. The beta does not include global multi-slot optimization. Physical controller-to-controller qualification is deferred. See [contribution requirements](../CONTRIBUTING.md) and [product checks](#product-checks).

## Report a problem

For an ordinary bug, give the maintainer the app revision, browser and OS, starting state, shortest reproduction, expected result and observed result. Include the plate and firmware version for device issues if known. Reproduce with a synthetic profile when possible. For an interrupted write, preserve the original browser data and follow [recovery](handbook/10-apply.md). Do not repeat a write to obtain a better report.

Follow [SECURITY.md](../SECURITY.md) for suspected vulnerabilities. Keep personal profiles, device identifiers, folder contents and unredacted logs out of public reports. See the [community license](../LICENSE.md), [third-party notices](../THIRD_PARTY_NOTICES.md) and [source credits](../SUPPLEMENT.md) for terms and attribution.
