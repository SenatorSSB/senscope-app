# Change buttons with sublayers

A **sublayer** changes selected buttons while you hold another button or combination. You can change one assignment, switch a whole row or give a modifier different angles for attacks and movement.

## Make RF1 switch from A to X

![Choose LT3 on the plate, then Done choosing hold buttons in the sidebar for the Thumb X sublayer.](images/layer.png)

Try this on a new Ultimate profile with the **Everything** plate and starter assignments. Turn on **Show button IDs** in **Controller → Inputs**. LT3 is in the left thumb cluster. RF1 is on the right, under RF5.

1. In **Layouts**, select **Base**. Check that RF1 shows A and LT3 is empty.
2. Select **New sublayer**. Enter **Thumb X** as the layer name and choose **Create sublayer**.
3. Click **LT3** on the layout, then **Done choosing hold buttons**. The sidebar should show LT3 under **Hold together**.
4. Select **RF1**. In **Assignment → Game buttons**, click **A** to turn it off, then click **X** to turn it on. Leaving A on would send both buttons.
5. Switch between **Base** and **Thumb X**. RF1 should change from A to X. Check that **Replaces** lists only RF1.
6. Select **Try holds**. Reset the scenario if needed. Click RF1, click LT3, then click LT3 again. With RF1 held throughout, the game button should read **A → X → A**.

![Press RF1 (1) and add LT3 (2). Digital X appears under Game buttons (3). The Active sublayers row confirms that Thumb X is in use.](images/test-layer.png)

> Selecting a layout picks what you edit. In play, the physical holds decide which assignments apply. A button can still send its own game input while activating a sublayer.

## Switch a row for B-Hop

This example uses a left thumb button to put **Jump (X)**, **↑** and **B** side by side. It assumes X is your jump button. The fourth button keeps its modifier.

1. Start a new **Everything** profile with GameCube enabled. Open **Controller → Inputs → Base** and turn on **Show button IDs**. The four lower right buttons are RF1 through RF4, left to right.
2. Start with **Z**, **B**, **X** and a modifier such as **Tilt1** on that row. Leave the left thumb button **LT5** empty. Use [the assignment controls](03-inputs.md) to set up any missing buttons.
3. From **Base**, create a **New sublayer** named **B-Hop**. Select LT5, then **Done choosing hold buttons**.
4. With **B-Hop** selected, change only the first three buttons. For RF1 and RF3, turn off the original game button before selecting the new one. For RF2, turn off **B** in **Game buttons** and select **↑** on the left stick under **Stick directions**. Leave RF4 on **Inherit**.

| Layout | RF1 | RF2 | RF3 | RF4 |
| --- | --- | --- | --- | --- |
| Base | Z | B | X | Tilt1 |
| B-Hop | X | Left stick ↑ | B | Tilt1 |

In **Try holds**, click LT5 to check the B-Hop row. Release it and check that all four buttons return to the Base row.

## Give one modifier different angles with A or B

Hold one thumb button and ↘ to aim down at about 60°. Add A for a shallower angle or B for a steeper one. Releasing A or B restores the original angle. In this example, each attack button activates a sublayer that changes only the thumb button.

Start with **Create a profile offline** (or **New profile**), choose **Everything** and leave **Start with button assignments** checked. Open **Controller → Inputs** and turn on **Show button IDs**. In this example LT5 is an empty left thumb button, RF1 is A and RF2 is B. On an existing profile, use an empty button and your own A and B positions.

![Full Inputs view after setup. The selected LT5 button shows Mod1. The three layouts are below the controller.](images/inputs-full.png)

### Set up Mod1 on the thumb button

1. Under **Layouts**, choose **Base**, then click **LT5** on the controller. In **Assignment → While held**, choose **Left stick → New modifier**.
2. Name it **Mod1** and keep **By direction** selected. Enter the Mod1 column below. Each pair is **X offset, Y offset**. Enter each number in its own box, including any minus sign. Leave the other rows unchanged.
3. Choose **Create and assign to LT5**. LT5 now shows Mod1.

| Direction | Mod1 | Mod1A | Mod1B |
| --- | --- | --- | --- |
| 6 → | 59, 0 | 59, 0 | 59, 0 |
| 4 ← | -59, 0 | -59, 0 | -59, 0 |
| 3 ↘ | 43, -63 | 59, -31 | 35, -70 |
| 1 ↙ | -43, -63 | -59, -31 | -35, -70 |
| 8 ↑ | 0, 40 | 0, 40 | 0, 40 |

The first two rows keep your walk input the same. The diagonals change with A and B. The last row gives you the shorter ↑ from the up tilt example. Each **New modifier** starts from the base stick. Enter the shared rows in every column if you want them to stay identical.

### Switch to Mod1A while holding A

1. From **Base**, choose **New sublayer**, name it **Hold A** and choose **Create sublayer**.
2. Click the button assigned to A (**RF1**), then **Done choosing hold buttons**. A activates this layout. Leave its game assignment alone.
3. With **Hold A** selected, click the same thumb button (**LT5**). Under **While held**, choose **Left stick → New modifier**. Name it **Mod1A**, keep **By direction**, enter the Mod1A column and choose **Create and assign to LT5**.
4. Check that **Hold together** shows RF1 and **Replaces** shows only LT5. If you see A in the replacement list, select that button and choose **Inherit**.

![Hold A selected in Inputs. RF1 activates the sublayer, and LT5 uses Mod1A instead of Mod1.](images/hold-a.png)

### Switch to Mod1B while holding B

1. Start from **Base** again so **Hold B** can activate independently of **Hold A**. Choose **New sublayer**, name it **Hold B** and choose **Create sublayer**.
2. Select B (**RF2**), then **Done choosing hold buttons**. Click **LT5** and create a **New modifier** named **Mod1B** with the Mod1B column. Choose **Create and assign to LT5**.
3. Select **Base**, **Hold A** and **Hold B** in turn. LT5 should show **Mod1**, **Mod1A** and **Mod1B**. These are three designs on one physical button. No extra stick rule is needed.

### Check the angles in Try holds

In **Base**, choose **Try holds**. Click LT5 and →, then add ↓. Leave all three held as you click A and B in the order below. Each click toggles that button in the simulator.

| Action | Left stick | Game buttons |
| --- | --- | --- |
| Hold Mod1 and → | Right 59 | None |
| Add ↓ to make ↘ | Right 43, Down 63 | None |
| Press A | Right 59, Down 31 | A |
| Release A | Right 43, Down 63 | None |
| Press B | Right 35, Down 70 | B |
| Release B | Right 43, Down 63 | None |

These steps check controller output. To try the moves in Ultimate, start each attack from rest with the stick centered. For a recovery, start Up B first and then aim. Choose **Back to editing** and **Save locally** to keep your profile.

Open **Design** and select **Mod1A → 3 ↘** to adjust just the attack angle. If you hold A and B together, **Controller → Priorities → Sublayers** determines which assignment wins on LT5. To add an X variation, start from **Base** and repeat with your X button and a new design called **Mod1X**.

![Design shows Mod1, Mod1A and Mod1B in the sidebar. Mod1A has down-right selected at X 59 and Y −31.](images/design-full.png)

## Keep, replace or silence a button

The winning sublayer supplies the button’s entire assignment, including game buttons, stick directions and its modifier. Start from the inherited assignment and turn individual functions on or off.

| What you want | What to do |
| --- | --- |
| Keep following the parent or Base | Leave the button alone. If you already changed it, choose **Inherit**. |
| Give the button its own settings | Change it while the sublayer is selected. An **Override** keeps its own assignment when you later change Base. |
| Make a button send nothing | Choose **Disable**. The empty assignment wins while this sublayer has priority. |
| Restore a disabled button | Choose **Inherit** or assign the functions you want. |

Disabling the assignment can still leave the physical button available to a hold rule. If a stick still moves, check **Edit rules** for that button. Lighting and the guided left-stick-to-D-pad assignment apply across layouts.

## Add a second level or a separate layout

Select the sublayer you want to start from and choose **New sublayer**. The choice depends on what should happen when you release the original hold.

- **Require parent** keeps the original hold as a requirement. For example, start from Thumb X, add RF2 as the new hold and change RF1 to Y. LT3 alone still gives RF1 its X assignment. LT3 and RF2 together give it Y if the child wins. RF2 alone cannot reach the child. Unchanged buttons follow future edits to the parent.
- **Independent copy** copies the current replacements once. Pick a separate hold. The new layout can activate without the original and keeps its copied assignments if you later change the original. Shared modifier designs still update wherever they are used.
- **New sublayer** from **Base** starts a separate set of changes. For example, use LT3 to change right-hand buttons and RT3 to change left-hand buttons. Both sets can work at once.

A hold checks what is currently down. A parent and child can become active together even if you pressed the child's button first. Test both press orders if order matters to your play.

## Make a hold more specific

Select a sublayer in **Inputs** and look at the sidebar. **Edit holds** changes which buttons must be down together. **Edit blockers** adds buttons that each prevent activation. Finish choosing buttons before returning to assignments.

For example, to activate Thumb X only with **LT3 and either RF3 or RF4, unless LF4 is held**, choose **Edit activation here**. Select each group in turn, then click the physical buttons on the layout.

| Group | Select | What must be true |
| --- | --- | --- |
| **Require all** | LT3 | Hold every item here. |
| **Require at least one** | RF3 and RF4 | Hold either or both. |
| **Block if any** | LF4 | Release every item here. |

Choose **Done editing activation**. In **Try this rule with other holds**, check LT3 alone, each alternative with LT3, and one matching hold with LF4 added. The last case should turn the sublayer off.

> A new sublayer with **No hold assigned** still needs a trigger. Check the activation summary after removing requirements. A rule with blockers alone can be active whenever all its blockers are released.

## Reuse one condition in several rules

A condition answers a yes-or-no question such as “Am I holding either partner button?” It can activate several layouts or stick rules without copying that list each time.

1. Open **Controller → Rules & conditions → Reusable conditions**. Choose **New condition**, name it **Either partner**, then choose **Create condition**.
2. In **Require at least one**, select **Choose buttons** and pick RF3 and RF4. Select **Close picker**.
3. Select the layout to change under **Condition to edit**. In its **Require all** row, select **Choose buttons**, then **Add a named condition** and select **Either partner**. Keep LT3 required. Remove duplicate requirements with **×**.
4. Select **Test these rules** and watch the condition change as you press and release the buttons.

You can also create a reusable condition inside **Edit activation here**. Choose the group it belongs in, then **New reusable condition**. Configure it, select **Back to sublayer**, then **Done editing activation**.

The editor allows up to four entries in **Require at least one** and nine in **Block if any**. For more alternatives, create named groups and select those groups under **Require at least one**. A condition cannot depend on itself. Check **Where this condition is used** before changing a shared condition.

## Decide which assignment wins

Two active sublayers may both change RF1. Glyph checks the replacements for RF1 in order and uses the first match. If neither matches, RF1 uses Base. The same two sublayers can have a different order on RF2.

1. Open **Controller → Priorities → Sublayers** and select the shared button.
2. Use **↑** and **↓** to put the assignment you want first. A disabled assignment can win too.
3. In **Inputs**, select one of the layers, choose **Try this rule with other holds**, and add the other hold. Check **Which assignment wins?** for the selected and actual assignments.

Only buttons with competing replacements need an order. Each button can have up to eight replacements. Check **Profile capacity** for the limits shared across the profile. For two rules competing over a stick's final position, use **Priorities → Stick outputs** instead.

## Find, rename or remove a sublayer

**Rules & conditions → Sublayers** lists what activates each layer and which buttons it replaces. Choose **Edit layout** to jump to it. In Inputs, clear the **Related to** filter if a layout seems to be missing.

Select the layout, then **Rename sublayer** or **Remove sublayer**. Review the affected buttons. If another rule depends on this layer, update that reference first. If offered, leave **Also remove** unchecked to keep the modifier in Design. Choose **Confirm removal**. Use **Undo** to reverse an accidental change.

For a reusable condition, use **Remove condition**. Follow the listed references and remove the condition from those rules before confirming.
