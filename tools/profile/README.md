# Senscope profile CLI

Create an editable Ultimate ABI3 project, inspect an existing project backup, and test the controller outputs a player asked for. These commands work offline after dependency installation. They use Senscope’s current editor helpers, compiler, importer and simulator. You can also [download and upload a complete profile set](#connect-directly-to-glyph) from a terminal with the browser closed.

| Task | Start here |
| --- | --- |
| Create a file without a controller | [Set up the CLI](#set-up-the-cli) and [run the practice example](#try-it) |
| Find and check a stick position | [Gameplay searches](GAMEPLAY.md) |
| Change a profile | [Open draft in Senscope](#finish-a-draft-from-senscope) or [existing project backup](#change-an-existing-project) |
| Reorder, rename or replace slots in a file | [Named profiles and ordered sets](#named-profiles-and-ordered-sets) |
| Read or write a controller | [USB setup](#set-up-serial-access-once) → [download, review and upload](#download-review-and-upload) |
| Check an interrupted upload | [Compare the saved state with the retained file](#after-an-interruption) |

## Set up the CLI

The CLI lives in the [Senscope source folder](../../README.md#run-from-source). The desktop launcher includes the editor and handbook. To use the CLI yourself or with a [coding agent](../../docs/ai/agent-guide.md), open a terminal in the folder containing `package-lock.json`. Use Node.js 26 with npm. On Windows, Command Prompt works for these commands.

```sh
npm ci --include=dev
npm run --silent profile -- --help
```

Run the install once per fresh copy. The help command should print `"ok":true` and a list of commands. Keep the development dependencies installed because the CLI uses esbuild. You can now design and test profiles offline without building the app, launching Chrome or installing Python.

Only [direct USB commands](#connect-directly-to-glyph) also require Python 3, pySerial 3.5 and permission to use the controller's serial port. For file handoff, the agent needs access to the project file or shared folder. You can review and upload through the desktop app yourself.

## Try it

Run these commands from the repository root with an unused output filename. This example uses a synthetic layout. Keep personal profiles in a separate private folder.

```sh
npm run --silent profile -- create --name Practice --backends gamecube,switch --recipe tools/profile/examples/practice.recipe.json --out practice.json
npm run --silent profile -- validate practice.json
npm run --silent profile -- simulate practice.json --steps "RF1;RF1+LT3;RF1;-"
npm run --silent profile -- test practice.json tools/profile/examples/practice.tests.json
```

The simulation reads each semicolon-separated group as the complete set of held buttons for one step. A plus joins simultaneous buttons. A dash releases everything. The expected game buttons are **A → X → A → none**.

To reproduce the result in Senscope, open **practice.json** in **My Profiles → Open / Import** or **Open or import a file** and choose **Open inspected project**. In **Controller → Inputs → Try holds**, click RF1, LT3, LT3, RF1. Each click toggles one button. Check **Game buttons** after each click. [See the illustrated steps](../../docs/handbook/08-testing.md).

Keep the [recipe](examples/practice.recipe.json) and [behavior tests](examples/practice.tests.json) for later changes. Give the player the **portable project** from `create` or `export`. A draft, recipe or test suite belongs beside the project, in a separate file.

## Start with a move

[Search gameplay goals and verify the profile](GAMEPLAY.md) using the same offline data as Design. For example, find a single up-right position for walking, U-Tilt and Up-B with maximum rightward output. Use the Travel recipe to solve both right-hand diagonals independently and check them before creating the file.

```sh
npm run --silent profile -- solve tools/profile/examples/travel.query.json --limit 3
npm run --silent profile -- create --name Travel --backends gamecube --recipe tools/profile/examples/travel.recipe.json --goals tools/profile/examples/travel.checks.json --out travel.json
```

The beta can test multiple uses of one point. Choosing how to distribute them across directions, buttons and modifiers remains a design decision. Only GameCube adapter gameplay data is available. Other routes still support controller simulation.

## Commands

Prefix each command with `npm run --silent profile --`. For use from a separate working directory, run `node /path/to/senscope/tools/profile/cli.mjs` instead. Paths resolve from the command’s working directory. Every `--out` must name a new file in an existing folder. Use a private working folder for player files.

| Command | Result |
| --- | --- |
| `--help` | Print syntax and accepted plate and backend names. |
| `goals [--stick right --setting tilt] [--search TEXT]` | Discover exact supported situations, outcome labels, numeric metrics and evidence. |
| `solve QUERY [--limit N]` | Rank feasible points. Use `--limit all` for all matching raw coordinates. |
| `evaluate POINT` | Read effective metrics and gameplay results at a signed offset. |
| `compatibility QUERY` | Check pairwise and higher-order overlaps across requirements. |
| `verify-goals PROFILE_OR_DRAFT CHECKS` | Evaluate the actual simulated stick outputs against gameplay goals. |
| `create --name NAME --out PROFILE` | Create the playable starter with a fresh project identity. Optionally add `--plate`, `--backends` and `--recipe PATH`. |
| `validate PROFILE` | Validate project fields, compile the complete package, check physical inputs, reopen the portable project and reproduce the native wrapper byte for byte after decoding. |
| `inspect PROFILE` | Show the editable source, project metadata, available inputs and display names. Treat this output as private. |
| `inspect PROFILE --out DRAFT` | Write just the structured draft for editing. |
| `export DRAFT --out PROFILE` | Validate and assemble the edited project. A portable project can also be supplied as input. |
| `finish DRAFT --from START.json --tests TESTS` | Check the starting revision and scenarios, then write the one-time result beside the starting file. |
| `simulate PROFILE --steps 'LF3;LF3+LF1;LF3;-'` | Simulate left, then both, then left, then release all. Quote the steps in the shell. |
| `test PROFILE TESTS` | Run an independent JSON list of expected behaviors against the profile and check that decoded outputs agree. |

The four discovery and search commands accept `--out RESULT`. Add `--goals CHECKS` to `create`, `export` or `finish` to verify the simulated profile against goals before writing. See the [query and checks formats](GAMEPLAY.md).

Success writes one JSON object with `ok:true` to stdout. Failures exit nonzero with `ok:false` and an error on stderr. A behavior mismatch includes scenario, step, held buttons, field, expected and actual values. Checks report native body size, remaining body bytes and complete package size and SHA-256. Remaining body bytes describe one profile. Available controller storage and other firmware limits are separate.

A profile that would change on opening because of automatic SOCD or GameCube trigger adjustments must first be opened, reviewed and exported again in Senscope. The CLI rejects unreachable plate inputs even if a native field can encode them.

## Finish a draft from Senscope

The player starts in **File / Share → Work with a coding agent → Choose working folder**. The app copies the effective draft including unsaved Inputs changes. It watches for one sibling file while the same profile stays open in Controller or File / Share. Choose a private local folder that the agent can access. No server, browser storage access or device connection is needed by the CLI.

Use the actual file named in the instructions. For an example starting file named `senscope-123.json`, run these commands from the repository root with the correct paths.

```sh
npm run --silent profile -- inspect "/path/to/senscope-123.json" --out "/path/to/edit.json"
# Change only the requested assignments in edit.json. Write checks.json separately.
npm run --silent profile -- finish "/path/to/edit.json" --from "/path/to/senscope-123.json" --tests "/path/to/checks.json"
```

Keep `baseProjectSha256` and any `triggerContext` from inspect intact. The fingerprint covers the complete canonical input project. The profile identity, origin, plate, name, rank and connections must stay the same. The CLI compiles, checks the native round trip and tests the edited output before creating `senscope-123.ready.json`. The output is an ordinary editable project backup. Use `export` to a separate file for intermediate checks. Never write directly to the watched filename.

The app checks the returned project and its identity independently. If the starting file changed or the open draft has newer edits, start another handoff from the newest draft. After a reload, open the returned backup manually and check the local revision before saving. See [the player walkthrough](../../docs/handbook/11-assistant.md).

## Build from a recipe

Start with the [example](examples/practice.recipe.json). Keep user requirements and gameplay assumptions in your own notes. All files are plain UTF-8 JSON. Use integers for controller values, decimal numbers where needed for metric bounds, unique keys, no comments and no trailing commas.

- Choose `--plate everything` (default), `fgc`, `split-fgc` or `platform-fighter`. The available controls and starter assignments vary. Inspect a starter to see the physical IDs. MB1 is reserved.
- Choose one or more backends separated by commas from `dinput,xinput,gamecube,switch`. The starter includes all four by default. Names are limited to 17 UTF-8 bytes.
- Reserve **Base** for the initial layout and **Base left stick** and **Base right stick** for the two starting stick designs. Omit `--recipe` for the starter alone. Recipes keep the starter buttons by default. Keep the same plate and backends when rebuilding. Rebuilding gives a fresh project identity. To preserve an existing identity, use the draft workflow below.
- All top-level recipe properties are optional. A misspelled property is an error.

| Recipe property | Meaning |
| --- | --- |
| `starterButtons` | Use `false` to start with empty assignments and both standard base sticks. Otherwise use the playable starter. |
| `baseOffsets` | Override individual directions on `leftStick` or `rightStick` before defining modifiers. For example, `{"leftStick":{"6":[45,0]}}` changes the base Right slot. |
| `axisPolicies` | Set any of `lsHorizontal`, `lsVertical`, `rsHorizontal`, `rsVertical` to `neutral`, `last`, `lastNoReactivation`, `preferNegative` or `preferPositive`. Unspecified axes of a new profile use `last` (2IP with reactivation). A same-frame tie centers the axis. Existing explicit policies are retained. |
| `modifiers` | Each has a unique `name`, a `stick` of `leftStick` or `rightStick`, and `offsets` keyed by numpad direction 1–9. Unspecified directions inherit that stick’s base positions after any `baseOffsets` changes. No automatic mirroring. |
| `buttons` | Keys are physical IDs. Each value replaces the entire assignment. Supply `digital` and/or `directions` lists and optionally a single `modifier` name. Use `{}` to clear. Omitted keys keep their starter assignments. |
| `layers` | Each needs a unique `name`, a `hold` list of required buttons and `buttons` for replacements. Optional `blockedBy` lists buttons that individually block it. Optional `from` names an earlier parent layer that must also be active. A child replacement wins over its parent. |
| `combinations` | Each has a `require` list of at least two assigned modifier names, an optional `exclude` list and an `output` modifier name. Duplicate physical assignments of the same modifier share its role. The combination takes priority over its individual inputs. |
| `rules` | Each supplies a `stick` (also allows `both`), a `holds` list of alternative button groups, optional `unless` groups and either a fixed `offset` or a named `modifier`. Every button within a group is required. The first matching rule for that stick wins ahead of combinations. |
| `dpad` | One physical key for the editor’s shared Left stick → D-pad action. Its left-stick centering takes priority while held. |

Use the [native output identifiers](../../packages/glyph-native/src/abi3Model.ts) for digital buttons and directions. For example, `{"digital":["buttonA"],"directions":["leftStickUp"]}` adds an ordinary direction subject to SOCD. A rule with `"offset":[0,77]` instead forces a fixed position after SOCD. Connection labels can differ. Check the in-app button labels and the player’s in-game bindings.

Recipe offsets are signed **controller offsets** from −128 through +127. Direction 5 selects the neutral slot, which can have its own offset. Raw center is `[128,128]`. Neither representation measures effective in-game movement. Use **Design** or the [gameplay commands](GAMEPLAY.md) when choosing values for a specific move. In modifier and base direction slots, `{"solve": QUERY}` can replace an offset pair. Each inline query requires an explicit rank. The illustrative numbers in Practice demonstrate controller behavior only.

### Stick clicks

Use `leftStickClick` (L3) or `rightStickClick` (R3) in a bundle’s `digital` list. A click leaves stick movement independent. Switch USB, XInput and DInput can send both. GameCube ignores them. Check `stickClicks` in the output of `glyph-status` or `glyph-download`. If it is false, remove both from every base, override and unused bundle asset before uploading. The CLI checks again on the connected controller before starting the write.

## Change an existing project

Start with the player’s **Export project backup** file. Preserve the original and the existing behavior tests.

```sh
npm run --silent profile -- inspect practice.json --out draft.json
# Edit draft.json. For example, change metadata.package_settings.name.
npm run --silent profile -- export draft.json --out revised.json
npm run --silent profile -- test revised.json tools/profile/examples/practice.tests.json
```

Keep `metadata` intact except for intended settings changes. It owns identity, plate, source pin, package settings, stored labels and origin. The `source` object uses the [ABI3 model](../../packages/glyph-native/src/abi3Model.ts). It contains **raw bytes** from 0 to 255. Assets have either one fixed point or nine points in numpad order, starting at direction 1. Subtract 128 from each component to compare it with a recipe or test offset.

Edit only the requested fields in `source` and `metadata`. Keep `triggerContext` intact when present. GameCube drafts separate ordinary L/R presses from independent analog rules. Export uses the same guided editor as Inputs to reconnect these presses to their new keys. If an imported profile used only a digital press on one side, unrelated edits keep that side digital-only. Check both `buttons` and `triggers` on the previous and new keys, including release. Use `inspect` without `--out` for the complete source including generated links.

## Write meaningful tests

Agree on the expected outcome **before** reading the generated result. Include the ordinary behavior, both hold orders, simultaneous presses, a blocker, release and an unrelated button. A frame describes the complete held set. A fresh scenario starts with all buttons released.

```json
{
  "scenarios": [
    {
      "name": "RF1 returns to A after releasing LT3",
      "steps": [
        {"held": ["LT3", "RF1"], "expect": {"buttons": ["buttonX"], "layers": ["Thumb X"]}},
        {"held": ["RF1"], "expect": {"buttons": ["buttonA"], "layers": []}}
      ]
    }
  ]
}
```

Every step needs at least one assertion. Each `expect` field matches the corresponding `simulate` frame’s `output`. An omitted field is unchecked. Lists of buttons, active layers, active modifier roles and cleaned directions match exactly in any order. Numeric pairs always keep their order.

- `buttons`, `layers`, `modifiers`, `cleaned` show digital outputs, active sublayers, active input modifiers and logical directions after SOCD. A matching layer can lose a replacement on a specific key to another layer.
- `leftOffset`, `rightOffset` are signed controller positions. `triggers` is the L/R byte pair. `dpad` and `digitalCardinals` are output bitmasks.
- `leftWinner`, `rightWinner` name the winning output asset. `leftSlot`, `rightSlot` give its chosen direction or `null` for a fixed point. `leftPriority` and `rightPriority` give the winning priority. Lower numbers win.
- Simulation also reports raw stick bytes plus the button presses and releases at each step. The test runner compares all hardware output fields between the project and decoded native data, even when expectations only check a subset.

Passing tests cover the listed controller scenarios. They cannot establish in-game outcomes, comfort, untested overlaps or physical device behavior. Review the result with the player and leave the upload decision to them.

## Named profiles and ordered sets

Use `explain PROFILE` to print the button assignments, replacements, named conditions, stick rules and priorities, triggers and routing. Use `explain PROFILE --out guide.txt` for a player-readable button and priority guide. Add a hold-by-hold walkthrough with release checks for the player. The portable project retains the full authored names. `validate` reports `nameStorage` for the controller package.

| Value | Meaning |
| --- | --- |
| included | Senscope verified the name index against the compiled wrapper. |
| base | Only the standard base or center identifiers are present. |
| preserved | Existing controller labels are kept. They may lack name associations. |
| project-only | The index exceeded the controller budget. Keep the file for names. |

Senscope uses a versioned index within the existing 371-byte authoring area, split into up to 28 labels of at most 64 bytes. It binds the names to the wrapper, preserving aliases even when the compiler merges equal coordinates. An unrecognized or invalid index cannot supply names. External labels take precedence. Keep the editable set for later work.

From a private working directory use the absolute path to the checkout's `tools/profile/cli.mjs`, or run these examples from the checkout with paths to private files.

```sh
npm run --silent profile -- explain practice.json
npm run --silent profile -- set-create practice.json travel.json --defaults gamecube=2,switch=1 --out team.json
npm run --silent profile -- set-validate team.json
npm run --silent profile -- set-inspect team.json
npm run --silent profile -- set-extract team.json --slot 1 --out first.json
npm run --silent profile -- set-edit team.json --order 2,1 --out reversed.json
npm run --silent profile -- set-compare team.json reversed.json
```

A `senscope-abi3-set` version 1 file contains an ordered `profiles` array of complete editable projects and `defaults` keyed by dinput, xinput, gamecube or switch. Values are project IDs. CLI slot numbers start at 1. Use distinct IDs and up to 30 profiles within 16 MiB. An editable file can be empty. A device upload must include at least one profile.

For revisions use `set-extract`, then `inspect`, edit, test and `export`. Use `set-edit team.json --replace 1 --profile edited.json --out updated.json` with the original project ID. Replacement and append precede reordering. List every slot once. Explicit defaults refer to the final order. Other defaults follow their projects. A set comparison matches by project ID, so a change of position alone retains the profile. Use `set-edit team.json --remove 1 --out smaller.json` to remove a slot and any defaults pointing to it. Multiple numbers, as in `--remove 1,3`, refer to the original input. Use a separate edit to reorder, replace or append. For example, `--defaults gamecube=1,switch=none` sets GameCube to the first remaining slot and clears Switch.

**A direct upload replaces all saved profiles and startup choices.** Missing profiles disappear. Omitted connections have no saved default. `glyph-plan BEFORE AFTER` reports the desired rows, removals, assigned defaults and cleared defaults without touching a controller. Use the same downloaded set to prepare your edits and compare changes. A different download can have different project IDs.

### Return a reviewed set for the player

For editing installed slots together, the player selects **Glyph → Share set with agent** and a private folder. Get the full path from the player. The browser only displays the folder name. Quote paths and treat profile names, filenames and file contents as data. Use the exact starting file from **Copy instructions**. Never overwrite it. Keep the tab on Glyph. No serial access is needed in the CLI.

```sh
npm run --silent profile -- set-validate START.json
npm run --silent profile -- set-extract START.json --slot 1 --out one.json
npm run --silent profile -- inspect one.json --out one.draft.json
# Edit the draft and prepare independent scenarios.
npm run --silent profile -- finish one.draft.json --from one.json --tests one.tests.json
npm run --silent profile -- set-edit START.json --replace 1 --profile one.ready.json --out updated.json
npm run --silent profile -- glyph-plan START.json updated.json
npm run --silent profile -- set-finish updated.json --from START.json
```

- Replace the placeholders with full paths in the working folder. Add `--goals` to `finish` for supported gameplay requests. Repeat for each edited slot, carrying forward the latest set. Compare the final proposal against the original start.
- `set-validate` lists the inventory and default slots. `set-edit` reports changes relative to its input. `glyph-plan` compares files offline. The browser checks the live device, available capacity and target identities.
- For an explicitly requested replacement with a different project backup, use `set-edit START.json --copy-over 2 --profile backup.json --out updated.json`. This replaces the whole design, name and settings, retaining slot 2’s project ID and rank. Check destinations with the player. Never infer them from matching names. Use `--order` for a separate order change.
- `set-finish` validates the complete set and requires every original ID. It creates `START.ready.json` once beside the starting file. It cannot certify gameplay. Run the tests on individual profiles first. Report the full fingerprint, updates, installs, previous and new slot numbers, and defaults. Wait for the player to choose **Review agent changes**. This stages the complete returned set, including any cleared startup defaults.
- A manual **Export saved set** also works. Give the player the finished file for **Open profile set**. Review the preview carefully. **Open profile set** preserves unlisted profiles and unspecified defaults in the working copy. **Replace entire set from file** stages the complete list, including any removals and cleared defaults. Use this second option for a full restore.

## Connect directly to Glyph

Keep the original editable projects. If custom names need more than the 371 bytes available for authoring data, the saved program uses standard names on Glyph. A verified upload confirms what was compiled for the controller. It cannot restore project-only names.

Use a Mk6 running the matching Glyph Ultimate Expanded beta. Connect **one Glyph** over USB. After startup, press **MB1** and choose **Connect to Configurator**. On Everything or Platform Fighter, you can also hold **RT2** while connecting USB. Close any browser tab or other program using its serial port. A coding agent needs the player's permission to access the device and explicit approval of the complete set before uploading.

### Set up serial access once

The direct commands use Python 3 and pySerial 3.5. The offline commands above require neither. From the repository root, install the optional dependency in a virtual environment. Use these commands on macOS or Linux.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install pyserial==3.5
```

Use PowerShell on Windows.

```powershell
py -3 -m venv .venv
$env:SENSCOPE_PYTHON = (Resolve-Path .venv\Scripts\python.exe).Path
& $env:SENSCOPE_PYTHON -m pip install pyserial==3.5
```

In a new shell, reactivate the environment or set `SENSCOPE_PYTHON` to its absolute Python executable path. The default executable is `python3` on macOS and Linux and `python` on Windows. The CLI starts an isolated Python process and uses the same upload and verification code as the app.

### Download, review and upload

Every upload replaces the entire list, even after a one-slot edit. Leave the cable connected through verification. Allow several minutes for a large set before scheduling another command. With 30 profiles, startup, switching and reading in Configurator can also take longer.

Keep these three values separate. A version guards against overwriting a changed device, a digest identifies the approved replacement and a retained file lets you verify or restart it.

| Value | Source | Used for |
| --- | --- | --- |
| `version` | `glyph-download` | `--from-version` for the controller state you reviewed |
| `digest` | `set-validate FINAL.json` | `--confirm` for the complete replacement |
| `retained` | `glyph-upload` | File path for [status and recovery](#after-an-interruption) |

Before a [firmware update](../../docs/handbook/09-connect.md#update-glyph-and-keep-your-profiles), use the new CLI to download a backup. After the player installs the Update UF2, run `glyph-status ORIGINAL.json` to compare profiles, order and startup choices without writing. Overall brightness is a separate controller setting.

Check `animatedKeys` in the status or download result for Breathe and Reactive lighting. On the original Beta 1, these modes stay dark. The CLI reports a `lightingWarning` for the first affected slot and preserves the colours for recovery.

1. Download into a private folder. Keep the original file and the returned **version** of the saved set. Use new file names. These examples use placeholders for paths and values.

```sh
npm run --silent profile -- glyph-download --out ORIGINAL.json
npm run --silent profile -- set-inspect ORIGINAL.json
```

2. Use [set editing](#named-profiles-and-ordered-sets) to build the complete final set. For example, swap the first two slots of a four-slot set. Inspect the final order, startup defaults, removals and changed designs. Keep the **digest** from `set-validate`.

```sh
npm run --silent profile -- set-edit ORIGINAL.json --order 2,1,3,4 --out FINAL.json
npm run --silent profile -- glyph-plan ORIGINAL.json FINAL.json
npm run --silent profile -- set-validate FINAL.json
```

3. After approval, substitute the complete **version** from step 1 and **digest** from step 2. Run one command. The CLI checks the device again, keeps a private retry copy next to the file, sends the entire set and verifies it by reading it back. `status: "verified"` means the saved set matches. `written: false` means it already matched.

```sh
npm run --silent profile -- glyph-upload FINAL.json --from-version VERSION --confirm DIGEST
```

After verification, disconnect and restart Glyph before playing.

The three commands that open a device are `glyph-download`, `glyph-status` and `glyph-upload`. Each accepts `--port PORT`, such as `--port COM5` on Windows, `--port /dev/cu.usbmodem101` on macOS or `--port /dev/ttyACM0` on Linux. Use a listed port from your own machine. If several candidates are connected, disconnect the others or select the intended one. The firmware contract is checked separately. For access errors, close other serial tools and check your operating system's port permissions.

### After an interruption

Keep the intended file and any `glyph-retry-DIGEST.json` copy in its private folder. The CLI reports this copy as `retained`. It stays available after success. If the client exited while Glyph stayed powered, let the write stop, then unplug and reconnect USB. Return to Configurator mode and check the result **before** sending again.

```sh
npm run --silent profile -- glyph-status RETAINED.json
```

| Status | Next step |
| --- | --- |
| `verified` | The saved profiles, order and defaults match. No further upload is needed. |
| `different` | Download to a new file, review the differences and get approval before replacing that state. Use its new version in the upload command. |
| `recovery` | If the player wants to restart the interrupted transfer, use the same retained file and digest with `--from-version recovery`. Only the interrupted set can restart this way. |
| `ready` | No comparison file was supplied. Run status with the retained file. |
| Error or refusal | Keep the local copy. Close any other app using the port, reconnect in Configurator and check status again. If the player downgraded with L3 or R3 still saved, see [restoring the matching firmware](../../docs/handbook/10-apply.md#if-configurator-cannot-restart-the-transfer). Otherwise see [firmware recovery](https://github.com/SenatorSSB/glyph-ultimate-expanded/blob/main/docs/USAGE.md#recovery). |

**Fresh Install clears all saved profiles and settings.** Only the player should perform it. Afterward download the starter set to a new file and use its version with the retained file and digest to restore the profiles. The CLI never flashes firmware.

### Check a fresh read

You can also compare two saved files offline.

```sh
npm run --silent profile -- glyph-verify COMPLETE_EXPECTED.json FRESH_EXPORT.json
```

Fresh reads can assign new project IDs and ranks. The comparison checks the compiled managed package for each position using its observed rank, including stored labels and all startup defaults by slot. Keep your original editable source and report any conversion observed during export. This comparison checks the files only. It cannot verify current device contents or gameplay.
