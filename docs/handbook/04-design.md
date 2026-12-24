# Design a stick modifier

A **modifier** changes the angle or distance of a stick input while you hold a button. Set the stick positions in **Design** and assign the button in **Controller**.

## Try a shorter push

![Select 6 Right, change X to 40 and apply the new position. The Y offset remains zero.](images/design.png)

Start with a new Ultimate profile using the **Everything** plate and starter assignments. Here, holding the left thumb button (LT5) changes the Right input (LF1) from **67** to **40**.

1. Open **Design**. In **Modifiers**, select **Add modifier** if the name field is closed. Enter **Short reach**.
2. Choose **Left stick** and **Start from base stick**. Select **Add**. This copies all nine positions, so you only have to change the ones you want.
3. Select **6 →** for Right. Leave **Edit all nine independently** off to make the same change on the left.
4. Under **Selected offset**, enter **40** for X and **0** for Y. Check **Preview**, then select **Apply to Short reach · 6**.
5. Under **Assign to stick**, choose **Left stick**, then **Assign to a button**. In **Inputs**, check that **Base** is selected. Turn on **Show button IDs**, click **LT5** in the left thumb cluster and select **Assign Short reach to LT5**.
6. Open **Try holds**. Click **LF1**, then **LT5**, then **LT5** again to release it. Watch the **Left stick** and **Winner · Left stick** rows.
7. Return to editing and choose **Save locally** to keep your work in this browser.

![To finish the assignment in Inputs, select LT5 (1) and choose Assign Short reach to LT5 (2) under While held.](images/assign-modifier.png)

| Buttons held | Expected left-stick output |
| --- | --- |
| LF1 | Right 67 from the starter profile |
| LF1 + LT5 | Right 40 from Short reach |
| LT5 alone | Centered, because you kept the original neutral position |

> To give that same thumb button different angles for movement, A and B, follow [the Mod1 example](06-layers.md).

## Choose what to change

- **Base left stick** and **Base right stick** set the usual positions when no higher-priority rule takes over. Edit a base stick to change ordinary movement across the profile. A modifier you copied earlier keeps its own values.
- **Start from base stick** is useful when only a few positions need to change. **Start centered** sends zero on both axes for every direction until you add positions.
- **Preview stick** changes the maps and calculations you see for a modifier. **Assign to stick** chooses the destination for a new button assignment. Switching the preview leaves existing assignments alone. Saving locally or renaming the modifier keeps both stick choices in this session.
- For a quick setup from **Controller → Inputs**, select a button, choose a stick under **While held** and select **New modifier**. Pick **By direction**, **Fixed point** or **Always center**, then choose **Create and assign** for that button. You can refine it in Design later.

## Read the direction numbers

Think of the nine keys on a number pad. Each cell tells you which direction Glyph reads after it resolves opposing inputs. A stick rule can change which axes it reads. You choose the position it sends for that cell.

| Left held | No horizontal input | Right held |
| --- | --- | --- |
| 7 ↖ Up-left | 8 ↑ Up | 9 ↗ Up-right |
| 4 ← Left | 5 · Neutral | 6 → Right |
| 1 ↙ Down-left | 2 ↓ Down | 3 ↘ Down-right |

**5 · Neutral** is the position used when no direction is held. Both base sticks and new centered modifiers start with **X 0, Y 0** already assigned to 5. There’s no need to click Apply to confirm it. If holding a modifier alone should move the stick, set a different position in 5. **Reset** returns 5 to zero and keeps it marked as assigned. A modifier copied from another design keeps that design’s neutral position.

The selected direction is outlined. Filled directions already have a value set, including copied positions and a center you explicitly applied. An unfilled direction on a centered modifier still sends zero. Open **Modifier tools → All directions while held** to check all nine values together.

### Mirror left and right

With **Edit all nine independently** off, applying a value to **6** also updates **4**. Likewise **9** updates **7**, and **3** updates **1**. The partner gets the opposite X and the same Y. The middle column stays independent.

Turn the option on for different left and right values. It may already be on for an asymmetric design. Turning it off leaves existing positions intact until you apply a change to a pair. An X offset of −128 needs independent editing because +128 is outside the stick range.

## Read the map and pick a point

Set **Tap Jump** under the direction controls to match Ultimate. It starts off. The checkbox selects movement maps and goals for both sticks in this Design session. It does not change your controller or the game.

Choose a **Color map category** beside the map. Choose the situation under **Color map context** and, when available, the specific map. The legend above the plot explains each color. Hover over the map to inspect a point, click to preview it, or focus the map and use the arrow keys. The arrow keys start at your selection or, with no preview, the assigned position. **Map size** changes the viewing scale.

After **Undo** or a reset, check **Assigned** before adjusting one axis. The other axis starts from the restored position. For movement, check **Coordinate details** at the exact center. A nearby raw position can produce the same effective numbers and still have a different result.

| Readout | What it tells you |
| --- | --- |
| Assigned or Default | The position currently used for this direction |
| Preview | The position you selected or found with a goal |
| Hover | The point under your pointer, without changing your preview |

**Raw controller space** shows the coordinates Glyph sends. Type whole offsets from −128 to +127. Positive X goes right and positive Y goes up. The center is **[0, 0]** in these fields. If you inspect the stored numbers, add 128 to each offset. For example, **[40, 0]** is stored as **[168, 128]**.

**Show effective output** displays the points Ultimate can read after converting the controller input. Several offsets can reach the same point. Use **Choose an exact stick position** to pick the offsets you want to save. When the legend says **Depends on raw offset**, check that exact pair against your goals.

> Apply a preview before switching directions or modifiers if you want to keep it. To find a position by move or by number, see the chapter on Smash goals.

## Edit several directions together

Open **Modifier tools → Direction tools** below the map. Check which values the tool will replace before you use it.

- **Set all 9 inputs to this position** gives every input, including neutral, the displayed position. This can hold a stick straight down even when you press Up. You can still edit individual cells afterward.
- **Ignore Up and Down** copies one applied row across the other rows. For example, choose **No vertical input** to send the value of 4 for 7, 4 and 1, the value of 5 for 8, 5 and 2, and the value of 6 for 9, 6 and 3. Check the three-row preview, then select **Use these three offsets for all 9 inputs**.
- For a left-stick pair, **Preview copy** gives both directions the same offset. **Preview mirror** reverses the horizontal game output for the partner. **Preview swap** exchanges the values. Compare both lines, then apply or cancel.
- **Reset** sends the named direction back to center. Check the button label for a second direction when mirroring is on.

A design labeled **Fixed output** has just one position. Changing it affects every direction. If you need nine different positions, create a **By direction** modifier.

## See where a modifier is used

Open **Modifier tools → Button assignments**. Each row shows the stick, what has to be held and, for directional designs, where its X and Y come from. Each stick uses the first matching override, then its usual output if none match.

Editing a shared modifier changes every rule using it. To change only one rule, choose **Use a copy** on that row first. If you see a fixed design on both sticks, a single hold can activate both. For example, a Nuller can center both sticks through one hold rule without taking a direct modifier assignment slot.

## Reuse, rename or remove a design

If **Add** or **Save name** is unavailable, check the message beside the field. Use a unique name. **Base left stick** and **Base right stick** are reserved. If the name is too long, shorten it. Some characters take more space when stored on Glyph.

- For another button in this profile, select it in **Inputs**, choose the stick and pick **Use modifier**. Reusing an assignment shares its combination rules. If all 16 assignment slots are used, choose **Manage assignments** to review them.
- To use a nine-direction modifier in another profile, first apply any preview and select **Save as reusable modifier**. In the other profile, select the button and stick, then **Use a saved modifier design → Saved reusable modifier**. This brings the positions into the profile. Archive a saved version under **My Profiles → Reusable modifiers** to hide it from future selections. Existing assignments keep working.
- Open **···** beside a modifier to **Rename**, **Duplicate** or **Delete** it. The menu opens beside the list on desktop or over the editor on smaller screens. Press Escape or click outside to close it. The two base sticks stay in the list.
- Review affected buttons before **Unassign and delete**. If Senscope lists dependent rules, change or remove those rules first.
