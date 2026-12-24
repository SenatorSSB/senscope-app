# Plan a profile with an AI assistant

Brainstorm a layout in chat or have a coding agent search for coordinates, build a profile and test how its rules interact. You can review the result in Senscope before deciding what to upload.

## Choose how you want to work

| You have | What to ask for |
| --- | --- |
| A chat assistant that can read the handbook | A button plan, step-by-step instructions and a checklist to try in Senscope |
| A coding agent with the Senscope source folder and terminal access | An editable project backup, test cases and a summary of the checks it ran |
| A coding agent with the source folder, terminal and USB access | A backup of your Glyph, a proposed set to review and, with your approval, a verified upload |

In the Senscope source folder, use **docs/ai/chat-guide.md** for chat or **docs/ai/agent-guide.md** for a coding agent. Paste the relevant pages into chat if the assistant cannot open the folder.

## Create a profile with a coding agent and the CLI

The command-line tools (CLI) come with the **Senscope source code**, a separate download from the desktop app. On the Senscope release page, download **Source code (zip)** and extract it. Open the folder containing `package.json` in your coding assistant. Ask it to follow **tools/profile/README.md** to set up Node.js, npm and the project dependencies. You can leave the browser closed and Glyph unplugged. Ask for the finished project backup, then [open the JSON file](02-profiles.md) in Senscope. To keep your **current edits**, use the working folder below or send a backup.

Try a request like this one. Separate the moves you need from what you would like to maximize.

> I play Ultimate with the GameCube adapter, Tap Jump off and the Everything plate. I want a left-stick modifier on LT5. From standing with the stick centered, up-right should let me walk, up tilt with A or Up-B with B. I want the most rightward movement that still allows all three. Test each press separately and check that releasing LT5 restores normal movement. Send me the project backup and tell me what to try in the game.

For a complicated layout, ask the agent to compare two approaches before building one. It can use the following tools.

- **Plan** with `goals` to find supported situations and `compatibility` to check which moves can share a stick position.
- **Choose** a point with `solve` or check an existing point with `evaluate`.
- **Check** simulated holds against the selected goals with `verify-goals`.

The [Smash goal search](05-goals.md) works one position at a time. If goals clash, ask the agent to explain the trade-off before splitting them across directions or modifiers. Creating a file leaves Glyph untouched. Try each predicted move in Ultimate with your own bindings.

## Start with one change

Tell the assistant your plate, connection and the action you want. Say what should happen when you release a button or hold another button at the same time. You can try this example on a new Everything layout with starter assignments.

> RF1 should send A normally. While I hold LT3, I want RF1 to send X instead. Releasing LT3 should restore A immediately, even if RF1 stays down. Keep all other buttons as they are. Ask before changing anything else.

Share only information you are comfortable giving the assistant. It does not need your update history, a serial connection or permission to write to your controller.

## Use a working folder to finish your draft with an agent

You can set up the familiar buttons yourself and leave the tricky combinations to a coding agent. Both tools need access to the same folder on your computer. Use a private folder reserved for this job. The browser asks to read and write there.

![In File / Share, choose a working folder (1) to share a copy of your current button assignments.](images/agent-draft.png)

1. In **Controller → Inputs**, assign the buttons you want to keep. Apply any pending profile settings. Unsaved button edits are included.
2. Open **File / Share → Work with a coding agent → Choose working folder**. Select the folder. Senscope writes a new project file there. Your original stays open.
3. Choose **Copy instructions**. Paste them into your agent, tell it where the folder is and add your gameplay request. The browser can show the folder name but cannot give the agent its full path.
4. Keep this profile open in **Controller** or **File / Share**. When the agent returns the file, Senscope loads the result into the open draft and lists the buttons or settings that changed. No refresh is needed. You can save the same draft while waiting.
5. Check the layout and **Try holds**. **Undo** takes back the whole agent edit in one step. Choose **Save locally** to keep it. Applying it to Glyph remains a separate decision.

**If you change the draft while waiting**, Senscope keeps your newer edits. In **File / Share**, choose **Share updated draft** and send the new instructions. Ask the agent to carry its changes over to that new copy. Each handoff accepts one result.

**If you close the profile or refresh**, folder watching ends. The starting file and any completed file ending in **.ready.json** stay in the folder. You can open either as a project backup. Check for newer local edits before replacing a saved revision.

**If your browser can’t watch a folder or the agent is on another computer**, save your work, [export a project backup](02-profiles.md) and give it to the agent. Ask for the edited project backup and a summary of the tests.

## Check the result yourself

1. **With automatic loading**, check the updated layout directly. **With chat guidance**, follow the steps in your own profile. See [Create a sublayer](06-layers.md) for the example above. **With a file**, open **My Profiles → Open or import a file** or **Open / Import**, choose the project backup and check its name before selecting **Open inspected project**. A recipe or test file is for the coding agent.
2. Open **Controller → Inputs → Try holds**. Try the steps in order. Click a held button again to release it.
3. Compare the game buttons you see with the table. If a step differs, tell the assistant the exact sequence and the first unexpected output. Ask it to repeat earlier checks after each fix.

| Action | Expected game buttons |
| --- | --- |
| Press RF1 | A |
| Keep RF1 down and press LT3 | X |
| Release LT3 | A |
| Release RF1 | None |

Repeat with LT3 held first, then press RF1. Expect X. Check a nearby button that should stay unchanged too.

Once you’re happy with [the simulated inputs](08-testing.md), choose **Save locally** and follow [Review changes and save to Glyph](10-apply.md).

## Ask an agent to prepare several profiles

Ask for one **profile set** and a short table of holds, modifier names and outcomes. For example, “Keep my button names. Put Practice first for Switch and Travel second for GameCube. Tell me which modifiers work together and test their releases.” Keep the original file to preserve all your custom names.

### Revise the profiles on your Glyph

1. Connect in Configurator mode, choose **Download from Glyph**, finish any pending changes and choose **Glyph → Profile sets · backups and agent tools → Share set with agent**. Choose a private folder that only you and your trusted agent can access. Sharing copies the saved set, including its order and startup defaults, into a new file. Wait for the agent instructions to appear before editing the file. If the read fails, reconnect and share again.
2. Select **Copy instructions**. Give the agent the folder path and describe what you want to change. Keep the Glyph page open and connected. There’s no download to move or file to reopen.
3. When **Agent changes ready** appears, check the counts. **Stop watching** leaves the files in the folder and ends the handoff. **Review agent changes** loads the complete proposal into your virtual Glyph. A connection left out of the returned defaults will show **No saved default**.
4. Check the order, defaults and **Pending changes**. Pay attention to **new** versus **updated**. Compare each changed design. If something is wrong, discard the draft. Choose **Upload to Glyph** only when the complete set looks right.

If you prefer files or the agent works elsewhere, use **Export saved set** and **Open profile set** as explained in [Review changes and save to Glyph](10-apply.md). **Open profile set** keeps unspecified defaults. For a file that clears a default, choose **Replace entire set from file** and check every slot. After a reload, disconnect or new export, share a fresh copy. Ask the agent to carry its edits over. Opening an old set could add duplicate profiles.

## Let a coding agent work directly with Glyph

A trusted coding agent with terminal access can design, test and upload without opening Chrome. Use one controller with the matching Expanded beta. Close other serial tools and disconnect any browser session. Give the agent the Senscope repository and the direct serial setup instructions in **tools/profile/README.md** for macOS, Windows or Linux.

1. Select **Connect to Configurator** on Glyph. Ask the agent to read the saved set with `glyph-download --out ORIGINAL.json` and keep that file and the returned version.
2. Describe your goals. Ask for the tested designs, final order and startup choices. Have the agent show all changes and removals with `glyph-plan ORIGINAL.json FINAL.json` and the digest from `set-validate FINAL.json`.
3. Approve only the reviewed file. The agent runs `glyph-upload FINAL.json --from-version VERSION --confirm DIGEST` using the downloaded version and full digest. The upload replaces all saved profiles and defaults. Wait for a verified result, then restart Glyph. A full 30-profile replacement can take several minutes. Leave the controller connected until the command finishes.
4. After an interruption, keep the retained file. Reconnect in Configurator mode and ask for `glyph-status RETAINED.json` before sending anything else. A verified result needs no retry. If the controller is in recovery, approve a retry of the exact interrupted set with `--from-version recovery`. If it holds a different set, download and review that set before approving any replacement.

These are profile commands. The agent can run each from the Senscope repository with `npm run --silent profile --` followed by the command and its arguments. The CLI keeps a private retry copy next to the file. The [Fresh Install fallback](10-apply.md) erases the controller and is a separate manual step.
