# Senscope

Design **Super Smash Bros. Ultimate** layouts for your box controller. Senscope is a free app that shows which stick positions give you the moves you want. Save your layouts to a [Glyph Mk6 running Glyph Ultimate Expanded](https://github.com/SenatorSSB/glyph-ultimate-expanded).

[Download for Windows, Mac or Linux](#open-senscope-on-your-computer) · [Illustrated handbook](docs/handbook/README.md) · [Connect a Glyph](#firmware-and-hosting)

## Design your stick positions

Choose a direction and see which moves it gives you. The cross on the map below shows where **Mod1A** puts the stick for a down-angled forward tilt.

![Senscope Design view with the complete controller map for attacks and Mod1A selected at X 59, Y −31.](docs/handbook/images/design-full.png)

## Customize your modifiers

Hold a **modifier** to change the angle or distance of a stick input. You can tune each direction for the walk speed, attack or recovery angle you want. [Choose a move and let Senscope find the coordinates](docs/handbook/05-goals.md#find-an-up-tilt-from-rest), or adjust them yourself and see the result on the map.

In this example, ↑ + A gives an up smash from a standstill. Holding **Mod1** changes it to an up tilt. The white cross marks the stick position on each map.

| ↑ + A · Up smash | Mod1 + ↑ + A · Up tilt |
| :---: | :---: |
| ![Complete standing attack map with legend. The cross sits in the dark blue up smash region.](docs/images/smash.png) | ![Complete standing attack map with legend. The cross sits in the bright blue up tilt region.](docs/images/tilt.png) |
| Stick offset [0, 77] | Stick offset [0, 40] |

## Find one position for several moves

You can give Senscope several goals for ↘ at once. For example, find a position **50–52° below horizontal** that lets you do all three of these things in separate situations.

- Walk right from a standstill.
- Press ↘ and A together from a centered stick for a down tilt to the right.
- Press ↘ and B together in the air for Down B with a rightward input.

Select **Horizontal (X)** and **Maximize** to get the strongest rightward walking input that meets all the other goals.

| Where the goals overlap | What Senscope found |
| :---: | :---: |
| ![Combined colour map. The small white square marks the recommended position where the thin diagonal crosses the other colours.](docs/images/goals-map.png) | ![Down tilt, airborne Down B, walking and the angle range all match.](docs/images/goals-checks.png)<br>![Find coordinates returns 15 matches and recommends X +43, Y −49 at 50.63 degrees below horizontal.](docs/images/goals-result.png) |

The cross marks the original position. The **white square** marks the best of 15 matches, **[43, −49]** at 50.63° down. [Explore combined goals](docs/handbook/05-goals.md).

## Give movement, attacks and specials their own angles

You can also keep your preferred walking speed and recovery angles, then change the angle only while you press A or B. **Mod1 is the same button in all four examples.**

![Mod1 and right give max walk at (59, 0). Mod1 and down-right aim 60 degrees down at (43, −63). With A the angle changes to 20 degrees down at (59, −31). With B it changes to 70 degrees down at (35, −70).](docs/images/angles.svg)

The numbers are **[horizontal, vertical]** offsets from center. Negative vertical values point down. Angles are rounded to the nearest degree.

- **Mod1 + →** gives the strongest horizontal walk input from rest.
- **Mod1 + ↘** aims about 60° down during a recovery such as Pikachu’s Quick Attack. Start Up B first, then aim.
- **Mod1 + ↘ + A** gives a shallow, down-angled forward tilt from rest for fighters that support it.
- **Mod1 + ↘ + B** gives standing Down B with a rightward input. Whether your fighter turns depends on the move.

## Customize how buttons work together

Assign buttons on the controller layout, then use **sublayers** to change what they do while you hold other buttons. You can swap a single assignment, change a whole row or give a modifier different angles for different moves.

![Full Controller Inputs view. Mod1 is on the left thumb button. Base, Hold A and Hold B are below the plate.](docs/handbook/images/inputs-full.png)

The [illustrated walkthrough](docs/handbook/06-layers.md#give-one-modifier-different-angles-with-a-or-b) shows one way to use **Hold A** and **Hold B** for the [different angles shown above](#give-movement-attacks-and-specials-their-own-angles).

The maps use Ultimate 13.0.1 with the **GameCube adapter**. For Switch USB you can still design layouts and test button combinations. Check your fighter’s moves in Training Mode.

**Advanced setups.** Building complex profiles is easier once you understand [which sublayer wins for each button](docs/handbook/06-layers.md#decide-which-assignment-wins) and [which rule takes priority for each stick](docs/handbook/07-stick-rules.md#set-conditions-and-priority). You can also [ask an AI agent](#with-an-external-assistant) to plan the profile, build it and test how the rules interact.

## Try your layout before uploading

In **Controller → Inputs → Try holds**, click buttons to press and release them. The highlighted buttons below are Mod1, ↓ and →. **Left stick** shows the result, 43 right and 63 down. Select **Why this output?** to see which rule took priority.

![Senscope showing Mod1 and down-right held together. Left stick reads Right 43 and Down 63.](docs/images/mod1-hold.png)

You can also give Jump a second job so you get Neutral B while holding forward, set [button colours](docs/handbook/03-inputs.md#set-button-lighting) for each character and [send the whole list to Glyph](#connect-and-save-safely) in one upload.

## Open Senscope on your computer

Download the Senscope archive for your computer from [Releases](https://github.com/SenatorSSB/senscope-app/releases). Install desktop Google Chrome once. The [launcher](launcher/README.md) opens Chrome directly, so you can keep Firefox or another browser as your default. You can design, save and export while offline. The desktop app needs no source files, Node.js, Python or AI account, even for uploads.

| Computer | Start here |
| --- | --- |
| Mac, Apple silicon or Intel | Unzip the universal Mac archive and open **Senscope.app**. |
| Windows | Choose **Extract All** and open **Senscope.exe**. Most PCs use x64. Choose ARM64 for Windows on Arm. |
| Linux | Extract the archive and run **Senscope**. For a terminal fallback see the [Linux instructions](launcher/README.md#beta-targets). |

Keep the small Senscope window open. Choose **Open again** to return to the app. Save your changes and wait for any Glyph upload to finish before choosing **Quit Senscope**. Use the same normal Chrome profile each time and export backups in **File / Share**.

## Design a Glyph profile

**First time here?** Open the free [illustrated handbook](docs/handbook/README.md) or choose **Handbook** in the top bar. Follow [your first button assignment](docs/handbook/01-start.md) with Glyph unplugged, or [start from a profile on Glyph](docs/handbook/09-connect.md).

In **My Profiles**, choose **Create a profile offline** (or **New profile** if you already have one). Choose your physical button layout and connections. In **Controller → Inputs**, assign a button, then choose **Try holds** to test it. **Save locally** keeps the project in this browser.

To start with editable modifiers and matching button lighting, [choose a Starter for your plate](profiles/starters/README.md). These are the four editable layouts that come with the firmware. The **New profile** template has its own assignments.

## Firmware and hosting

The app runs locally. No account or hosted site is required. The download includes the editor and handbook. The firmware is a separate [Glyph Ultimate Expanded download](https://github.com/SenatorSSB/glyph-ultimate-expanded/releases).

**Senscope v0.1.0-beta.1.1** supports Glyph Mk6 running Glyph Ultimate Expanded Beta 1 or Beta 1, patch 1. Open this version of Senscope before updating your firmware. L3, R3 and Reactive or Breathe lighting need the firmware patch.

- **Already using Expanded?** Open this Senscope first. [Export your saved set](docs/handbook/09-connect.md#update-glyph-and-keep-your-profiles), then install the **Update UF2** to keep your [ABI3](GLOSSARY.md) profiles and settings. The original Senscope cannot connect after this update.
- **Coming from another firmware?** Back up with its own tools first. [Fresh Install](https://github.com/SenatorSSB/glyph-ultimate-expanded/blob/main/docs/USAGE.md#which-file-fits) erases all profiles and settings. Senscope cannot convert stock or earlier development profiles.

## Connect and save safely

1. On Glyph, choose **Connect to Configurator**. In Senscope, choose **Glyph → Download from Glyph** and select the controller. Under **Profile sets · backups and agent tools**, choose **Export saved set** for a backup.
2. **Edit the working copy.** Rename, remove or move profiles. To add a design from My Profiles, open it and choose **Prepare for Glyph**, then **Add to list** or **Replace a slot**. If you edit it again, choose **Update queued copy**.
3. [Review the complete list](docs/handbook/10-apply.md) and **Startup defaults** for each connection. Choose **Upload to Glyph** once. **Even one rename replaces the entire set.** Keep USB connected until **Saved to Glyph** confirms the readback. Disconnect and restart before playing.

**More profiles can mean longer waits.** Starting Glyph, switching profiles, connecting to Configurator and transferring profiles can all take longer with a large library. For a faster start, back up the full list on your computer and keep only your everyday profiles on Glyph.

<details>
<summary>Restore a backup or recover after an interrupted upload</summary>

- **One design** — Choose **File / Share → Export project backup**. To reopen it, choose **Open or import a file** or **Open / Import** in My Profiles. [Check the file before opening it](docs/handbook/02-profiles.md).
- **The entire library** — Choose **Replace entire set from file** to restore the saved order and defaults. **Open profile set** merges instead. Review the result before uploading.
- **Interrupted upload** — Keep the same browser profile or the CLI recovery file. [Reconnect and check what was saved](docs/handbook/10-apply.md#if-an-upload-stops) before trying again. A missing reply can follow a successful write. Fresh Install erases everything and is a last resort.

</details>

On updated firmware, press **MB4** in **RGB Brightness** to save the level for all profiles.

[Glossary](GLOSSARY.md) · [Get help or report a bug](#help-and-licensing) · [Use an AI assistant](#with-an-external-assistant) · [Run from source](#run-from-source) · [For developers](#for-developers)

## Credits

Thanks to **IKA** ([@ikaboomTV](https://x.com/ikaboomTV)) for the GameCube adapter stick mapping research and **Meshima_** ([@Meshima_](https://x.com/Meshima_)) for [Ultimate Params 13.0.1](https://techult.weebly.com/resources.html). See [source credits](SUPPLEMENT.md) and [third-party notices](THIRD_PARTY_NOTICES.md).

## With an external assistant

You can brainstorm a layout with an AI agent and have it build and test your ideas directly through [Senscope’s command-line tools (CLI)](tools/profile/README.md). The agent can search for coordinates that meet several goals, compare alternative layouts, combine modifiers and sublayers, and simulate button presses and releases to check the results.

The CLI comes with the [Senscope source](#run-from-source), separately from the desktop download. An agent with terminal access can create an editable profile or work on one you already use. With USB access and your approval, it can also download and upload a complete profile set with Chrome closed.

**Just want advice?** Give a chat assistant the [chat guide](docs/ai/chat-guide.md) and describe your goal. You can follow its suggestions in the desktop app without installing anything else.

<details>
<summary>Have a coding assistant build a profile or connect to Glyph</summary>

Open the Senscope source folder in your coding assistant and try this prompt.

> Read AGENTS.md and docs/ai/agent-guide.md. I play [character] and want [gameplay goals]. Ask about my layout, then propose two ways to do it and explain the tradeoffs. Once I choose, set up the CLI, build the profile and test the combinations in both press orders. Check that my usual inputs still work. Save an editable backup outside the repository and tell me what to check in game. Leave my controller untouched.

Open the returned JSON file in **My Profiles → Open or import a file** (or **Open / Import**), then choose **Open inspected project**. To work on an existing design, [share a working folder](docs/handbook/11-assistant.md) in **File / Share**. For several profiles, choose **Glyph → Share set with agent**. Review the result in Senscope and upload it yourself. These workflows need no Python.

**Want the agent to read or write Glyph directly?** The agent must be able to use the USB port on the computer connected to Glyph. Follow the [serial setup for Windows, macOS or Linux](tools/profile/README.md#set-up-serial-access-once) after the CLI setup below. This adds Python 3 and pySerial 3.5. Close other serial tools and choose **Connect to Configurator** on a Mk6 running the matching Expanded beta. Keep the original download and approve the complete list, removals and startup defaults before any upload. Chrome can stay closed.

</details>

## Run from source

<details>
<summary>Set up Node.js, the command-line tools and the editor</summary>

1. Get **Source code (zip)** from the matching [beta release](https://github.com/SenatorSSB/senscope-app/releases) and extract it, or use a clone of that version. Open the folder containing both `package.json` and `package-lock.json`. If you chose `Senscope-v0.1.0-beta.1-source.zip`, also extract `Matching-source/Senscope/senscope-source.tar.gz` and open `senscope/`.
2. Install Node.js 26 with npm. In that folder, run `npm ci --include=dev` once to download the dependencies. A coding agent can do this for you. On Windows you can use Command Prompt.
3. Choose what to run.

| Goal | Command | What happens |
| --- | --- | --- |
| Design and test with the CLI | `npm run --silent profile -- --help` | Prints the command list. Try the [practice profile](tools/profile/README.md#try-it) offline. No browser, controller or Python needed. |
| Open the editor from source | `npm run dev:web` | Open the printed local address in desktop Chrome. Keep the terminal open while editing. |

The launcher and source editor use different browser addresses. If your profiles look missing, return to the original address and Chrome profile, export a backup in **File / Share**, then import it in the other editor. Finish any interrupted upload where you started it.

</details>

## For developers

Start with the [developer guide](DEVELOPERS.md) for a working example, code locations, byte limits, edge cases and focused tests. The [engineering notes](docs/ENGINEERING.md) cover source data and reproduction. See [launcher builds](launcher/README.md) for packaging and [all documentation](docs/README.md) for the full index.

<details>
<summary>Test a profile from source</summary>

After [source setup](#run-from-source), developers can run `npm run typecheck` to check the code. To [create and test a profile offline](tools/profile/README.md), run the following with an unused output filename.

```sh
npm run --silent profile -- create --name Practice --recipe tools/profile/examples/practice.recipe.json --out practice.json
npm run --silent profile -- test practice.json tools/profile/examples/practice.tests.json
```

[Start with a gameplay goal](tools/profile/GAMEPLAY.md) to search for coordinates and check which moves can share one position. The [Travel example](tools/profile/examples/travel.recipe.json) builds an LT5 modifier for walking, tilts and specials. Its [checks](tools/profile/examples/travel.checks.json) verify the simulated inputs against the GameCube adapter data.

</details>

## Support the developer

Senscope and Glyph Ultimate Expanded are free for everyone. If you’d like to support their development, you’re welcome to chip in.

As a thank-you, you’ll also receive the **Ultimate Box Guide PDF** when it’s ready.

<a href="https://ko-fi.com/s/b9df3185d7"><img src="https://cdn.prod.website-files.com/5c14e387dab576fe667689cf/670f5a01cf2da94a032117b9_support_me_on_kofi_red.avif" width="240" alt="Support the developer on Ko-fi"></a>

## Help and licensing

[Report a bug on GitHub](https://github.com/SenatorSSB/senscope-app/issues) or see [how to contribute](CONTRIBUTING.md). Use a synthetic example and keep controller backups private. Follow [SECURITY.md](SECURITY.md) for private vulnerability reporting.

Senscope is source-available. The [community terms](LICENSE.md) allow free use, modification and sharing, including the original ABI3 profile schema on its own. You can use any compatible controller. Ordinary sponsor credits, links and monetized tutorials are welcome. For permission to sell Senscope, include paid advertising or sponsored placements in the app, bundle it with a controller for sale or supply it as a manufacturer’s configurator, contact [senator.git@gmail.com](mailto:senator.git@gmail.com). [Third-party terms](THIRD_PARTY_NOTICES.md) and existing GPL rights remain separate.
