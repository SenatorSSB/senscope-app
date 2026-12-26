# Senscope glossary

[Back to Senscope](README.md) · [Illustrated handbook](docs/handbook/README.md) · [For developers](DEVELOPERS.md)

## Buttons and sticks

| Term | What it means in play |
| --- | --- |
| Box or rectangle controller | A controller with buttons for stick directions. Holding ↑ and → together can send a diagonal. |
| Plate | The physical arrangement of buttons on Glyph. Match it to Everything, Platform Fighter, FGC or Split FGC. |
| Factory starter | One of four editable profiles installed by Fresh Install. Senscope’s **New profile** starts with a separate template. |
| Assignment | What a physical button sends. Two buttons can both send A. Releasing one still leaves A held if the other stays down. |
| Left stick and right stick | Two independent sets of directions. Players also call the right stick the C-stick. Check your in-game bindings. |
| Offset | A stick position measured from center, written as [horizontal, vertical]. Positive values point right and up. On a factory starter, → with Tilt1 gives [59, 0], Tilt2 gives [35, 0] and Flipper gives [−59, 0]. |
| Modifier | A held control that changes stick positions. Each of the nine positions, including the one with no direction pressed, can have its own value. |
| Base and sublayer | Base is your usual layout. A sublayer changes selected assignments during a hold. For example, your A button could send X until you release the hold. |
| Priority | Which assignment or rule wins if several apply at once. You can choose a different order for each button and for each stick’s output. |
| SOCD cleaning | Simultaneous opposite cardinal directions. The rule decides what happens when you hold ← and → together or ↑ and ↓ together. You can set each axis on each stick separately. |
| 2IP | Second input priority. Hold ← and add →. The newer direction wins. Release → and the factory starters return to ← **with reactivation**. Choose **without reactivation** to stay neutral until you release and press ← again. If both directions arrive together, the axis starts neutral. |

[Choose a factory starter](profiles/starters/README.md) · [Change opposite directions](docs/handbook/03-inputs.md#choose-how-opposites-work) · [Create a sublayer](docs/handbook/06-layers.md)

## Designing and testing

| Term | Where you’ll see it |
| --- | --- |
| Button ID | A label for a physical button. LF and RF are left and right fingers, LT and RT are thumbs, and MB is the menu row. Turn on **Show button IDs** to see them. |
| Stick rule | A condition and a result. For example, holding two modifiers together can select a position that neither gives by itself. |
| Direction slot | One entry in a stick table. The numbers follow a keypad, with 5 for no direction, 8 for ↑ and 9 for ↗. Direction 5 can be set away from center. |
| Raw coordinate | The stored position, from 0 to 255 on each axis. Center is (128, 128). An offset of (+35, 0) means (163, 128). |
| Goal and candidate | A goal describes the move and situation. A candidate is a stick position that meets the selected requirements in the GameCube adapter data. Timing and the in-game situation still matter. |
| Platform fallthrough | Hold down as you fall onto a platform to pass through it. |
| Platform drop | Press down to drop through the platform you’re standing on. |
| Fast fall eligible | The position reaches far enough down for a fast fall. Flick down while falling to trigger it. |
| Try holds | A simulation of your presses and releases. It shows what the controller would send. A saved check lets you test the same expectation after editing. |
| Reusable modifier study | Stick positions you can develop separately in the workbench. You still need a full controller profile to upload. |

[Find a position](docs/handbook/05-goals.md) · [Combine modifiers](docs/handbook/07-stick-rules.md) · [Test a hold](docs/handbook/08-testing.md)

## What is saved where?

| Term | What changes |
| --- | --- |
| Project or local profile | One editable layout in **My Profiles**. **Save locally** stores it in the current browser profile. Export a project backup to keep a separate file with custom names. |
| Profile set | An ordered list of profiles with startup choices. **Export saved set** backs up what was on Glyph. **Download working copy** saves your pending changes to a file. **Open profile set** merges. **Replace entire set from file** replaces the working copy. |
| Configurator | The USB connection mode you enter on Glyph. Choose **Download from Glyph** in Senscope to read the saved list. |
| Last read from Glyph | The list Senscope verified on the device when it last read it. |
| Working copy or virtual Glyph | The list you are preparing. **Prepare for Glyph** lets you add or replace a profile. Use **Update queued copy** if you edit that project again. |
| Startup default | The profile chosen for a connection, such as Switch USB. A different connection can start with another profile. |
| Upload and readback | **Upload to Glyph** sends the entire working copy, even for one rename. Senscope reads the result back and checks it before showing **Saved to Glyph**. |
| Retained copy | A copy of the intended upload kept for recovery. Keep the same browser and browser profile until verification finishes. Export your own backup before making changes. |
| ABI3 | The compiled profile format understood by this Glyph beta. Senscope handles compilation. A project backup retains editing details that may not fit on the controller. |
| CLI | The command-line tool for designing, testing and transferring profiles from source. It can communicate directly over USB without Chrome. |

[Pick the right backup](docs/handbook/02-profiles.md) · [Upload or recover](docs/handbook/10-apply.md) · [Use the CLI](tools/profile/README.md)
