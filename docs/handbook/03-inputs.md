# Buttons, sticks and lighting

Open **Controller → Inputs → Base** to see your usual layout. Turn on **Show button IDs** to match the button names in the examples.

## Read the controller

![LT6 is selected on the left. The right panel shows its assigned A button. Try holds is above the layout.](images/assign.png)

- **Find the physical button.** LF and RF are left and right finger buttons. LT and RT are thumb buttons. MB is the small menu row. LT6 is the large left thumb button. MB1 has a permanent menu symbol.
- **Look inside the circle.** A letter, icon, stick arrow or modifier name describes the assignment. A blank button can still participate in a hold. Select it to see its rules.
- **Read the rings.** The selection outline marks the input being edited. The outer color shows button lighting. In the simulator a highlighted button is held down.
- **Check the stripes.** These help you find buttons that activate a layout change. The small linked squares identify a stick combination. Use **Preview holds** to check what two buttons do together. For longer holds use **Try holds**.

## Assign or clear a function

1. Select the physical button. Check the input name and the layout shown at the top of the right panel. Choose **Assignment**.
2. Select a tile in **Game buttons**. Select it again to remove it. More than one tile can be active. To change A to X, turn off A as well as turning on X.
3. In **Stick directions**, select arrows on the left stick, right stick or both. Two perpendicular arrows on one stick give a diagonal. To replace a direction with its opposite, clear the original arrow first.
4. To remove an ordinary assignment, turn off the selected functions and clear **Use modifier** if assigned. In a sublayer, **Inherit** and **Disable** have different effects. See [Sublayers](06-layers.md).
5. Check the plate and test the result. Changes here apply to the open local profile immediately. Use **Undo** if you changed the wrong button.

**L3 and R3** press the left or right stick without moving it. Use them with Switch USB, XInput or DInput. A GameCube adapter ignores stick clicks. If your profile uses both GameCube and USB, any other buttons assigned alongside a click still work on GameCube.

To finish this layout with a coding agent, open **File / Share** and [share your current draft](11-assistant.md). The copy includes unsaved button edits.

## Assign a modifier

1. Select the button. Under **While held**, choose the left or right stick. Switching sticks changes which modifiers you can browse. Your current assignment stays in place.
2. Select a modifier from the list or choose **New modifier** to [design one](04-design.md).
3. In **Try holds**, press a direction, add your modifier and release it again. Check the result for that stick.

A modifier describes a stick output. A button can activate it directly or through a hold rule. For example, a fixed center design called Nuller can control both sticks through one hold. In that case **Edit hold** changes the trigger and **Design** changes the shared position. **No additional modifier** means there is no second, direct assignment.

Use **Edit rules** to find a rule behind an output. **Preview holds → Test** only simulates the press. [See the testing walkthrough](08-testing.md).

## Route the left stick to the D-pad

Select the stick-and-cross icon in **Game buttons**. Hover to confirm **Left stick → D-pad**. Hold that button and press a left-stick direction in the simulator. Check the **D-pad** and **Left stick** rows. Select the same icon again to remove the routing.

One button controls this across Base and every sublayer. Assigning it elsewhere moves it for the whole profile. If a custom condition controls it, inspect **D-pad routing condition** before editing. The standard tile routes the left stick only.

## Check the connection labels

If GameCube and Switch USB are both selected, the same saved assignment can have different names on those connections. Hover a tile to see the full label. In-game bindings decide which action that input performs.

| Tile with GameCube enabled | GameCube | Switch USB |
| --- | --- | --- |
| Z | Z | R |
| L and R | L and R | ZL and ZR |
| Lₛ | No corresponding output | L |
| Minus, Home and Capture | No corresponding output | System buttons where supported |

## Choose how opposites work

Open **Controller → Opposite directions (SOCD)** to decide what happens when you hold **← and →** or **↑ and ↓** together. Each stick has a separate setting for horizontal (X) and vertical (Y) inputs.

![Left stick X and Y control horizontal and vertical conflicts. The right stick has its own pair of settings.](images/socd.png)

Try pressing Left, adding Right and then releasing Right while still holding Left. On the Everything starter, click **LF3 → LF1 → LF1** in **Try holds**.

| Left stick X setting | Both held after pressing Left first | Release Right |
| --- | --- | --- |
| **Neutral** | Center | Left |
| **Left wins** | Left | Left |
| **Right wins** | Right | Left |
| **Second input priority (2IP)** | Right | Left |
| **Second input priority without reactivation** | Right | Neutral until you release and press Left again |

New profiles and all four starters use **Second input priority (2IP)** with reactivation on both axes of both sticks. Only the two 2IP options remember press order.

With 2IP, opposite directions first detected in the same frame give neutral. Use the simulator’s simultaneous input controls to test a tie. Try with no active modifier or stick rule first. A rule can force a different final coordinate even when SOCD resolves an axis to neutral.

> When an imported Ultimate profile uses **No cleaning**, Senscope changes the affected stick axes to **Neutral** and lists them in a notice. Check those axes before saving. For 2IP on both right-stick axes, set it separately for Right stick X and Right stick Y.

If you choose **Off** in **Advanced authoring → Axis policies**, you can test it in the current draft. Senscope switches that axis to **Neutral** on reopening or import. Choose **Neutral** now to preview the result you will see after reopening.

## Set button lighting

In **Inputs**, look below the input controls for **Button lighting**. All sublayers share the same lighting. On updated firmware, set **RGB Brightness** on Glyph and press **MB4** to save it. **MB1** leaves the change temporary. The original Beta 1 can lose brightness changes when you enter Configurator. Your profile’s button colours are saved separately.

![For a steady color, choose Static (1), check the selected key (2) and choose a color. No light (3) turns off this key.](images/lighting.png)

- **Static** · Select a key on the plate or use **Lighting button**. Choose a color and check its outer ring. **No light** sets that key to black. **Apply color to all supported lights** replaces individual colors with the selected one.
- **Reactive** · Colored buttons glow dimly until you press them. Hold a button to light it at your chosen brightness.
- **Breathe** · Colored buttons brighten and dim together over about four seconds.
- **Rainbow shift** or **Rainbow wave** · Set **Animation speed**. Turn on **Edit lights on layout**, click eligible buttons to toggle participation, then turn it off to resume selecting inputs. **Include all** and **Exclude all** change the whole selection.
- **Off** · Turn off lighting for this profile. MB2 through MB7 have no per-button lights. MB1 can have a light while keeping its menu symbol.

For an exact color, type a hex value such as `#ff0000` in **Button color**. The sliders start from that color. Drag a slider and release to commit one change, or focus it and use the arrow keys to adjust one step at a time. Press Escape to close the color picker. **Undo** reverses the last change.

Reactive and Breathe need the [firmware update](09-connect.md). The original Beta 1 saves those colours but leaves the buttons dark. Set button colors as for Static. Black buttons stay off. Button colors and rainbow membership share stored values. Export a backup before experimenting if you want to keep a detailed set of colors.

## Output settings and capacity

**Digital stick directions** includes the directions left after SOCD in digital output. Stick coordinates stay the same. A gate controlled by a condition is shown here and edited in **Advanced authoring**. Left-stick digital directions can be suppressed during D-pad routing.

**GameCube trigger strength** appears for GameCube profiles. Assign L or R first. Each digital press can send an analog value too. The usual value is 254. To change it for every layout, enter a whole number from 1 to 254 and choose **Set L value** or **Set R value**. Independent imported trigger rules require advanced editing. If a profile read from Glyph uses a digital L or R press without an analog value, editing other controls keeps it that way.

If a GameCube trigger already follows L or R, moving that button keeps the linked press strength and priority, even while GameCube is turned off. When you reopen an older profile, check any independent analog rules before you play.

Open **Profile capacity** to see which limits you are approaching. A modifier design can be reused by several buttons. A linked hold can use a design without using a direct modifier slot. If a limit is reached, look for unused assignments or repeated designs before removing anything. Check [which rules win](07-stick-rules.md) after changing them.
