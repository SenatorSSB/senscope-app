# Control stick outputs with rules

A stick rule controls the final stick position. You can force ↑ even while holding ↓, combine two modifiers or let the left stick aim a C-stick tilt.

## Pick the shortest route

Open **Controller → Stick rules**. You can also start with **New stick rule** above the layout in Inputs.

| I want to… | Choose |
| --- | --- |
| Force Up, center a stick or use a particular modifier while holding buttons | **Set stick output while held** |
| Change one button only while others are down | **Change a button while holding others** |
| Use the horizontal direction from one stick and the vertical direction from the other | **Combine both sticks** |
| Give two held modifiers a different output together | **Combine modifiers** |

For ordinary Left, Right, Up and Down assignments, start in **Inputs**. For several changes under the same hold, start with a **New sublayer**.

## Read the preview before saving

When the layout asks you to **pick buttons**, clicking changes the rule you are building. When it says **Try holds**, clicking simulates a press or release. **Try rule** restores the example buttons. Look for **Preview** above the table. **Current profile** means you are still seeing the existing profile, for example while a requirement is missing.

| Column | Read it as |
| --- | --- |
| **After SOCD** | Which direction survived the opposite-direction settings on this stick? |
| **Winning output** | Which rule or usual output controls this stick? |
| **Slot** | Which of the nine positions did the winner read? **Fixed** skips the direction lookup. |
| **Offset** | What X and Y will Glyph send relative to center? **Was** shows the previous result. |

**Add** or **Save** records the rule in the local profile. Creating a reusable condition or a standalone modifier inside the editor can add that item before the rule is saved. **Save preview as a check** stores an expected result separately. Use **Save locally** to keep your profile.

## Force Up while pressing A

![With RF5 and LF5 held, the cleaned input is Down, but the fixed Up position wins with Y +77.](images/rule.png)

Suppose you want RF5 to send A and straight Up even if you are holding Down. Use the starter assignments on the Everything plate.

1. In **Inputs → Base**, select RF5 and turn on **A**. Leave its stick directions empty.
2. Open **Stick rules → Set stick output while held → Left stick**. If **Saved holds** appears, select **New hold rule**.
3. Choose **Hold a position** and pick **↑**. This copies the current base Up position. Check that X is 0 and Y is positive. You can enter whole offsets from −128 to +127.
4. Under **When held together**, select RF5 on the layout. If needed, click **Pick on layout** first. Choose **Try these holds**.
5. Add LF5 to the simulation. On the starter layout LF5 presses Down. **After SOCD** can still show Down while **Slot** reads **Fixed** and the final Y is positive.
6. If this must beat every other left-stick rule, choose **Before all rules** when that choice appears. Select **Add hold rule**.
7. In **Inputs → Try holds**, press LF5, add RF5, then release RF5. You should see Down, then Up with A, then Down again.

To keep the ↑ input without A, turn off A under **Inputs → Game buttons**. The stick rule still applies.

## Center both sticks with one hold

Start a hold rule for an unused button such as RF9. Set both offsets to **0**. Choose **Also change right stick** and set its offsets to **0** too. Check each stick's priority, then add the rule. Test while holding a direction on each stick.

If you already have a fixed-position **Nuller** modifier, choose **Use modifier coordinates** for each stick and select Nuller twice. Both outputs then follow edits to the same design. In Inputs, **Edit hold** changes the activation. A rule using coordinates directly does not consume a held modifier assignment or make Nuller available as a held input to a combination.

## Accept several holds and add exceptions

To make LF8 and LF7 together produce Down-right, select both in the same **Hold** row. Pick **↘** for the position. To get the same result from RF3 alone, choose **Add alternative hold** and select RF3 in the new row. RF3 keeps any game button you assigned to it.

**Add exception** can block both ways of activating the rule. Put LT2 and LT3 in one exception to require both together. Put them in separate exceptions to let either one block the rule. Try the examples with and without the blockers before saving.

To build a family of holds, return to **Saved holds**, test a set of buttons and choose **New rule from held buttons**. Put more specific holds ahead of simpler ones if they should win together. To change one, choose **Edit**, then **Save rule changes** or **Remove rule → Confirm removal**. Check both sticks before removing a linked rule.

## Angle Up only during a left-stick hold

On the starter layout, RT5 presses right-stick Up. Suppose you want it to point up-right while holding left-stick Down-left.

![Change coordinate (1) keeps the Up input. The right-stick result (2) reads slot 8 and sends X +100, Y +100.](images/angle.png)

1. Choose **Change a button while holding others** and set **Stick to change** to **Right stick**.
2. Click RT5. Under **Use left stick buttons from Base**, pick **↙**. Check **Hold together** for LF5 and LF3. The shortcut also fills **Unless holding** with conflicting buttons. Adjust these lists on the plate as needed.
3. Select **Change coordinate**, then **↗** under **Desired output**. Check the right-stick row. With the starter values, slot **8** now sends X +100, Y +100.
4. Compare **Press directions** with the same arrow. Now RT5 contributes Up and Right before SOCD, so the clean example uses slot **9**. Add RT3, which presses right-stick Left. With Neutral cleaning on X, Left and Right cancel.
5. Choose the behavior you want, name the sublayer and select **Add sublayer to Inputs**. In Inputs you can edit its hold and assignments or remove it like any other sublayer.

**Change coordinate** needs a button with a direction already assigned on that stick. It creates a modifier with the new coordinate in that slot and copies the usual coordinates for the other slots. **Use modifier** lets you select an existing design instead. Both choices replace the button's modifier in the new sublayer.

> The shortcut selects particular physical buttons. To follow the directions left after SOCD, even when different buttons produce them, use **Combine both sticks**.

## Borrow a direction from the other stick

With Tilt Stick, you can aim an up or down tilt using the left stick. For example, hold ↙ and press C-Up to aim an up tilt left. This setup keeps C-Left and C-Right in control when you press them.

1. Open **Combine both sticks → Right stick**. Choose **New combination** if you already have a rule.
2. Select **Both sticks**. Set **Horizontal direction** to **Left stick**. Vertical now comes from the right stick.
3. Check the axes under **After SOCD**. Set left horizontal and right vertical to **Held**, right horizontal to **Centered**, and left vertical to **Either**.
4. Under **Use coordinates from**, choose the right stick's normal nine positions. To limit this to a particular hold, choose **Require a button** and click it on the plate.
5. Test LF1 and RT5 together, plus any required button. On the starter layout, Right from LF1 and Up from RT5 select **9 ↗**. Swap LF1 for LF3 and check **7 ↖**. Release the left direction and check that the usual Up returns.
6. Choose **Add combination**. Reopen its named entry to **Save combination** after changes, or choose **Remove combination** and confirm.

**Same stick diagonals** takes both axes from the output stick. The other stick's **only** option takes both from that other stick. The selected directions choose one pair of coordinates from the design. Glyph does not add the two sticks' output values.

To redirect a single slot, choose the input under **Directions allowed by the axis checks**, then choose the direction whose offset you want to copy. Name the new modifier. Saving creates a copy and keeps its other offsets. **Discard copy** cancels the proposed copy.

## Make Mode and X1 produce MX1 together

Create three designs named Mode, X1 and MX1. In **Inputs**, assign Mode to RF8 and X1 to LT5 for the left stick. MX1 only needs to exist in Design.

1. Select RF8, choose **Edit combinations**, then **Add combination**. Alternatively, open **Stick rules → Combine modifiers** and choose the left stick.
2. Under **Hold together**, select Mode and X1. Check any preselected entry. Choose **MX1** as **Output modifier**.
3. Under **Which rule wins?**, look for **This combination wins** and MX1. Press a direction in the preview to see its coordinate. Release one of the two buttons to check the individual output.
4. Select **Apply combination**. Test the same sequence in **Try holds**. The layout still shows Mode and X1 on their buttons. MX1 appears as the winning output.

The rule follows each held modifier assignment wherever it is shared. Two buttons sharing Mode both work with X1. Two copies of Mode held together still count as one Mode. Two independently assigned modifiers can have identical coordinates and different rules.

- **New output modifier** starts a copy. **Customize output** and **Use this output** prepare it. Applying the combination adds it to Design.
- **Add modifier rule** changes the output of one held modifier under extra conditions. **Modifiers that must be released** lists blockers. Any selected blocker makes Glyph skip the rule.
- Under **Direction after SOCD**, choose the source of each axis or ignore it. Ignoring horizontal leaves slots 2, 5 and 8. Ignoring vertical leaves 4, 5 and 6. Ignoring both always reads slot 5, which can have a nonzero offset.
- **Show all modifiers** clears the filter for the selected assignment. Choose **Edit** beside a rule to change it. Use **Remove combination** and confirm to delete a combination. Manage the original single-button assignment in Inputs.

If **Undo** changes the rule you are editing, Senscope can show **This rule changed**. Choose **Close editor**, check the current rule list and reopen the rule you want to edit.

## Set conditions and priority

**Check stick directions after SOCD** tests an axis. **Held** allows either sign, **Centered** requires no active direction, and **Either** accepts both states. The check sees the cleaned direction before the coordinate lookup. To give Left and Right different values, edit their separate slots in Design.

**Use saved conditions** lets you require or block a rule using named conditions. All requirements must match and any blocker stops the rule. For complex groups, combine requirements in **Rules & conditions** first. In Inputs, a shared assignment's **When this effect applies** settings affect every button using it.

Glyph chooses a winner separately for each stick. A new combination goes above the simpler modifier rules it combines. Another hold can still beat it. **Put above this winner** changes the proposed order when available. Check the preview and apply the edit.

Open **Controller → Priorities → Stick outputs** to see the complete order for one stick. The first matching rule wins. Use the arrows or select a group and choose **Move to top**, **Move to bottom** or **Move above**. Selected rules keep their relative order. Clear any search before moving rules. **Usual output** is the fallback when no rule matches.

> A sublayer can win on a button while a different rule wins on the stick. Check **Priorities → Sublayers** for the assignment and **Priorities → Stick outputs** for the final position.
