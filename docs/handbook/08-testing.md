# Test holds and trace a result

Open **Controller → Inputs → Try holds** to see what the buttons and sticks would send to the game. Click once to hold a button and again to release it. You can test with Glyph unplugged.

## Choose a test or an edit

In **Controller → Inputs**, select a physical button. The right panel separates three tasks.

| View | What happens when you click |
| --- | --- |
| **Assignment** | Selecting a function changes the local profile. |
| **Edit rules** | **Edit** opens the assignment or rule behind a result. **Browse all rules** opens a related rule list when available. Settings here can change the profile. |
| **Preview holds** | **Test** opens a read-only simulation of that hold. **Back to preview** returns to the list. |

Preview holds shows the selected button and pairs that change a button assignment or winning stick rule. A sublayer preview may already be holding example buttons. Look at the note above the table. For a three-button hold, ordinary simultaneous presses, or a different order, use **Try holds** above the main layout.

## Try a press and a release

![Example from the first lesson. Clicking the new LT6 assignment shows Digital A beside the layout.](images/test.png)

If you followed [Your first profile](01-start.md), click LT6 to reproduce the picture. Release it and choose **Reset scenario**. For the steps below, use the **Everything** starter assignments. You can also run them in **Review → Scenario inspector**.

1. Click **LF1**. Under **What Glyph would send**, the left stick should read **Right 67**.
2. Click **RF1**. **Game buttons** now includes A, with the left stick still pointing right.
3. Click **LF1** again. The stick centers. A stays pressed.
4. Choose **Release all** to record a step with nothing held. Use **Previous step** and **Next step** to compare the results.

**Reset scenario** starts a fresh sequence. Trying a new press from an earlier step replaces the steps after it. Use **Back to editing** to return to Inputs.

> The sticks here show controller offsets from center. To check the effective in-game coordinates for a point, use Design.

## Find out why a button changed

Use **Previous step** to find the first difference. **Held on Glyph** lists the physical buttons you pressed. **Game buttons** shows the buttons the game receives. Select **Why this output?** to see how Senscope got there.

| Check | What to look for |
| --- | --- |
| **Buttons** | Did a sublayer replace or disable the assignment? Which buttons contributed directions? |
| **SOCD** | Did opposing directions cancel? Did releasing one direction leave the other locked? |
| **Modifiers** | Which modifier assignments are actually held? A rule can borrow a design's coordinates without activating that assignment. |
| **Stick rules** | Select the stick and find **Wins**. Read why each earlier rule was skipped. Show all rules if needed. |
| **Coordinates** | Which axes chose the slot? A fixed result needs no direction. Center is raw 128, 128 and offset 0, 0. |

For a specific condition, use **Watch a condition** in Review. To compare overlapping layouts, select a sublayer in Inputs and choose **Try this rule with other holds**. In **Which assignment wins?**, select the winning layout to return to that button in the editor.

## Test simultaneous presses

Clicking two buttons on the main plate makes two ordered steps. With second input priority, a later direction can win even when a simultaneous press would give neutral. To test the difference, reset the scenario before each trial.

1. In **Step-by-step diagnostics**, pick buttons on the **Scenario inputs** layout. For left and right on the starter layout, choose LF3 and LF1.
2. Select **Press together**. Check **Axis cleaning**. To release the pair in one step, keep them selected and choose **Release together**.
3. **Hold** repeats the current state for another step. **Set all held inputs in one step** replaces the entire set with just the buttons you picked.
4. Compare with pressing LF3 and then LF1 on the main plate. Try the reverse order too.

For a detailed diagnosis, **Selected bundles** shows the winning assignment per held button. **Winning stick effects** gives the axes, slot and exact coordinate values. **Controller report** shows the resulting outputs. A direction can remain held when you release one of two buttons that both supply it.

## Compare a whole group

Open **Inputs → Try holds → Explore combinations**. **Suggested checks** samples holds where adding a button changes a winner. Select **Compare all** on a suggestion or select **Choose buttons** to make your own group.

- Select up to six buttons. Five give 32 possible held sets, including no buttons. Six give 64.
- Use **Only overlaps** to focus on competing rules for the same button or stick. A winning rule can be exactly what you intended.
- Choose **Inspect** on a row to load that simultaneous hold from rest and see its explanation. **Return to previous sequence** restores an earlier test when available.

These comparisons cover simultaneous sets. Check press order, releases and opposite-direction behavior separately in **Try holds**.

## Keep a check for later

1. Reproduce the behavior you want in **Try holds** or **Review**. Check the results through the last step you want to keep.
2. Select **Save sequence as a check**. Use a descriptive name such as **Release thumb restores A**.
3. Select the outputs to compare. Game buttons and both sticks are selected initially. Include D-pad or analog triggers if relevant. Choose **Save check**.
4. Edit your profile and return to **Saved checks**. **Passed** means the selected outputs matched at every saved step. **Changed at step** shows the first difference. Choose **Inspect changed step** to compare what you expected with the new result.

**Replay check** loads a saved test. If the change is intentional, save a new check and **Remove** the old one. Checks stay in this browser for this profile. They do not travel to Glyph or run during play.

**Save preview as a check** in a rule editor remembers the proposed game buttons, sticks and D-pad. Save the rule separately. A difference is expected if you captured a draft that you have yet to apply.

## Advanced authoring

Use **Controller → Advanced authoring** to inspect a custom imported setup or edit details unavailable in the guided controls. Start with **Save locally** and **File / Share → Export project backup** so you have a copy to return to.

**Apply source** validates the controller draft and updates the local profile. **Discard source edit** restores the last applied source, including undoing other pending controller edits in that draft. After applying, test the affected holds in Review.

### Assignments, signals and conditions

- **Input contribution bundles** shows the group of functions supplied by one physical button. Select it on the plate and edit **Base bundle** or **Add replacement bundle** for an existing condition. Different buttons can contribute opposing directions. A single bundle cannot contain both opposites on one axis.
- **Input signal remaps** changes the logical input visible to conditions. Select the physical button first and the signal it should activate second. **Suppress signal** removes that remapped signal. **Use input ID** restores the original mapping. To change the actual game button or direction sent, edit the assignment in Inputs.
- **Ordered predicates and roles** uses the term predicate for a condition and role for an assignment a button can activate. A condition can refer to an earlier one. Choose **Physical button** to check the original press or **Remapped input** for its logical signal. A newly defined role still needs an assignment and a rule to produce a stick output.

### Directions and output values

- **Axis policies** controls how each axis resolves opposite directions. The normal controls are under **Opposite directions (SOCD)**.
- **Coordinate assets** stores one fixed position or nine slots. The raw X and Y fields use 0 through 255. Subtract 128 to read the matching signed offset. Changing a shared asset affects all its uses.
- **Stick effects** sets the target stick, activation, required or forbidden roles, axis checks and coordinate source. Lower priority numbers run first. The fallback uses 255. A fixed point ignores both axes.
- **Digital gates, triggers and D-pad** controls stick direction flags, D-pad routing and analog trigger rules. A gate is the condition that enables an output. For a custom trigger, choose the side, gate, priority and raw byte from 0 to 255. Check the final trigger values in the controller report.

### If an edit fails

Open **Native authoring source** only if you need the complete ABI3 text. Check the reported error for an invalid reference, a priority conflict, an unsupported value or a profile limit. New advanced identifiers start with a letter and use up to 64 letters, digits, underscores or hyphens. Correct the draft or use **Discard source edit** before returning to the guided controls.
