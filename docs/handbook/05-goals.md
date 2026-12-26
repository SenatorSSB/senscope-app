# Find a position for a Smash goal

Choose a move and a starting situation. Senscope finds stick positions that work for that goal. Add more goals to find a position you can reuse. The maps use **Ultimate 13.0.1 with the GameCube adapter**.

## Find an up tilt from rest

![Attacks opens Standing and Neutral stick. U-Tilt is selected and Find coordinates returns 1,564 positions.](images/neutral-goals.png)

In **Design**, [create a left-stick modifier](04-design.md) named **Up tilt**. Select **8 ↑** to change what happens when you hold the modifier and Up.

1. Under **Design from a Smash goal**, select **Attacks**. Senscope starts at **Standing → Neutral stick**. Choose **U-Tilt**. The map highlights the positions that produce an up tilt from rest.
2. Select **Find coordinates**. The current left-stick data gives **1,564** matches. Check **Preview**, then select **Apply to Up tilt · 8** to use that position.
3. Choose **Assign to a button** and pick an unused button in **Inputs**. In **Try holds**, compare ↑ + A with and without the modifier. Look for the new position in the **Left stick** row.

> **Neutral stick** describes where the stick starts before the attack. You can save the result to any modifier direction. If you’re facing right and already holding forward before attacking, switch to **6 - Forward** and pick the move again. The same move can require different positions.

## Find a Crouching Weak Side-B

![Special attacks, Crouching and Weak Side-B selected. Find coordinates returns 2,348 matches.](images/goals.png)

Use this example if you want a Weak Side-B while already crouching.

1. In **Design**, add a left-stick modifier named **Crouching special**. Select **5** so you can test the position by holding just the modifier. Choose **6** instead if you want to press Right as well.
2. In **Design from a Smash goal**, choose **Special attacks → Crouching → Weak Side-B**. Look for the highlighted area in **Selected goals**.
3. Select **Find coordinates**. With the current left-stick data, the direction 5 example finds **2,348** matching raw positions. The first recommendation appears in **Preview**.
4. Open **Compare candidates** to inspect another option. Check that the point says **Matches**, then select **Apply to Crouching special · 5** if you chose direction 5.
5. Choose **Assign to a button** and assign it to an unused button in **Inputs**. In **Try holds**, press that button and check the left-stick position. Release it and check that the usual output returns.

> In Ultimate, crouch first, then press B with the chosen stick input. Selecting **Crouching** in Senscope sets the starting situation for the search.

![The two blue strips show matching Weak Side-B positions. The small reticle marks a candidate on the right.](images/map.png)

## Pick the right situation

The **Color map** controls let you browse what different positions do. The **Goal** controls choose what the search must find. You can inspect another map without replacing the goals. Use **Remove** on a goal to drop it from the search. Removing the last goal resets the picker and keeps the position you applied.

Set **Tap Jump** beside the directions to match Ultimate. It starts off and applies to movement maps and goals on both sticks. For example, **Walk** stays selected when you change the setting. If a goal needs the previous setting, goal colors and the search pause. Switch back, choose another goal or select **Remove**. Changing the setting with movement goals selected clears comparison pins and previous results. Run **Find coordinates** again.

| Category | What to check before using a result |
| --- | --- |
| Attacks | Choose **Standing → Neutral stick** for an attack from rest. **6 - Forward** assumes you are facing right and already holding forward. |
| Grounded movement | Match standing, crouching, walking, dashing or running. Choose the surface, edge or dash stage when offered. Edge variants require **Tap Jump** on. An edge map cannot predict whether you will grab the ledge. |
| Aerial movement | Match the airborne situation and Tap Jump setting. **Run Off First 4F** covers the first four frames after running off. It has no separate Tap Jump variants. |
| Special attacks | Pick Standing, Crouching or Airborne. Pick **Side-B (either strength)** to accept both Weak Side-B and Strong Side-B. Pick one strength when the distinction matters. |
| Aerial attacks | Pick the fighter. Mario and Richter have separate data. Richter distinguishes straight and angled forward or back aerials. |
| Shield | Start with shield held and the left stick centered. Pick the action you want or the one you want to avoid. |
| Numeric targets | Set limits on the effective output or choose how to rank results. |

For the aerial attack maps, start already falling, able to act, with the stick centered and A released. Press the direction and A together on the same frame. Either facing is supported. **Fair/Bair** groups forward and back aerials. Richter’s angled cutoffs are inferred. Check the move in your actual setup.

## Avoid a roll or spot dodge from standing neutral

Start on the **left stick** in Design. Choose the modifier direction you want to test. Choose **5** to try the position by holding the modifier alone.

![The six Shield goals appear together. Avoid both is marked 1 and Find coordinates is marked 2.](images/shield-goals.png)

1. Under **Design from a Smash goal**, choose **Shield → Avoid both**. To avoid just one action, choose **No roll** or **No spot dodge**. The other zone can still match.
2. Select **Find coordinates**. With all positions available, **Avoid both** finds **22,563**. To narrow that down, leave **Tap Jump** off and add **Grounded movement → Standing → Ground → Walk** and **Attacks → Standing → Neutral stick → F-Tilt**. The same position now has three separate uses. The search finds **2,448** matches.
3. Choose **Shield** in **Color map category** to inspect your candidate. This switches the picture and keeps your goals. Choose **Selected goals → Selected goals together** to go back to the overlap.

To see a point **outside** the search results, type **54** in X offset and **−60** in Y offset. This point is in the overlap between spot dodge and roll. Run **Find coordinates** again to restore a matching preview before applying.

![Shield in the color map controls is marked 1. The preview has effective X 84 and Y −97, which puts it in the violet overlap.](images/shield-map.png)

Read the zone name under **Assigned**, **Preview** or **Hover**. The **Roll** goal selects blue and **Spot dodge** selects amber. **Spot dodge and roll** selects violet, where both coordinate checks match. **Avoid both** selects the gray **Neither** zone.

> The priority tip assumes both actions are available. The map only checks the position you selected. It cannot tell which action happens first or guarantee avoidance during movement to that position.

## Fall through a platform and still grab the ledge

**Platform fallthrough** is for passing through a platform as you fall onto it. **Platform drop** starts with your fighter standing on the platform.

1. In **Design**, choose a left-stick direction. Under **Aerial movement → Airborne → General**, select **Platform fallthrough**.
2. Select **Add goal**. In the same menu, choose **Allow ledge grab**. Select **Find coordinates**. With all positions available, **2,402** match. Try X **0** and Y **−45**.
3. To keep the same input from dropping you through a platform while standing, choose **Grounded movement → Standing → Platform → No platform drop** as a goal.

A deeper input such as **[0, −50]** also matches **Don't catch ledge** and **Fast fall eligible**. Holding down keeps you from grabbing the ledge. To fast-fall, flick down while falling. **Avoid fast fall** keeps the position outside that range even if you flick.

The **Platform fallthrough** boundary is inferred from the GameCube maps. Check your chosen input in Training Mode.

## Avoid a dash or a jump

- For **No dash**, start at **Grounded movement → Standing**, choose the surface, then select **No dash**. This excludes the Dash result. You can still get a crouch or another result. Choose **Walk** if you specifically need to walk.
- For **No jump**, check **Tap Jump** beside the directions and choose a movement situation. Select **Dashing** and the dash stage or **Running** for movement already underway. Check the excluded jump types under the selected goal. Add another goal to check the same position in a second situation.
- For **No coyote jump**, choose an edge situation that has a buffered coyote jump, or **Aerial movement → Airborne → 3 - Run Off First 4F**. The **F15 · Edge** and **F16 Onward · Edge** dash maps include a buffered coyote jump below the normal tap-jump range. **No coyote jump** excludes only the coyote jump. Other jumps remain possible. A held direction during shield has no Tap Jump prediction here.

Right-stick goals use the selected setting’s projections. Airborne **No jump** excludes the Aerial Jump threshold. A goal can be absent if the setting can never reach the excluded result.

## Combine moves and maximize a component

Suppose you want the same position for Mario’s down aerial and a standing Down-B, with as much movement to the right as the two goals allow.

1. Select **3 ↘** on a left-stick design. In the first goal, choose **Aerial attacks → Mario → Dair**.
2. Select **Add goal**, then **Special attacks → Standing → Down-B**. Select **Find coordinates**.
3. Select **Add goal** again. Choose **Numeric targets → Horizontal (X) → Maximize**. Leave **Use absolute value** off. Run **Find coordinates** again.
4. Compare the results. With the current data, both searches have **11,014** matching positions. The second recommends an effective X of **+71**.
5. To restrict the positions instead, select **Within a range** and enter **66** and **71**. Search again. Positions with a smaller X now drop out.

**Selected goals together** colors the regions where each requirement, or combination of requirements, is met. Read the legend and the **Matches** or **Outside zone** lines for a point. Maximizing a value changes the order of the matches, so it adds no colored region. A range adds a requirement and can shrink the overlap.

## Choose a numeric target

Numeric targets use **effective output** in the selected setup. Use the X and Y offset fields when you already know the raw position you want to store.

| Measure | How to use it |
| --- | --- |
| Horizontal (X) | Maximize to favor right. Minimize to favor left. Turn on **Use absolute value** to compare distance from the vertical center line regardless of side. |
| Vertical (Y) | Maximize to favor up. Minimize to favor down. Minimize the absolute value to stay near horizontal. |
| Angle | Degrees above or below horizontal. Up is positive and down is negative. Left and right share the same angle. Add a signed X range if the side matters. |
| Magnitude | Length of the effective stick vector, capped at 120. Several points can tie at the cap. |

Use **Maximize** or **Minimize** once per search. You can add further **Within a range** goals. Enter both bounds, with the lower first. Both endpoints count. Equal bounds request an exact value. Angles can have decimals.

Without a ranking preference, the finder normally favors the left side for directions 1, 4 and 7, and the right side for the others, then larger stick output. A preference can still return a point on the other side. Use a range to require a side.

## Compare matches or resolve a conflict

**Compare candidates** shows up to 20 results. **Pin for comparison** keeps a snapshot of a candidate and its goal checks while you try another search here. Use **Preview offset** to bring it back or **Remove** to drop the pin. Apply the one you want to keep before leaving this direction.

When you change a goal, its checks follow the point you are inspecting. Move the pointer off the map to check **Preview** or, if there is no preview, **Assigned**. Run **Find coordinates** again for an updated recommendation.

If there is no match, read the overlap message. Two goals can work together even if no position meets all three. **Preview without** or **Preview only** shows an alternative on the map without editing your goals. Use **Return to previous map** to go back.

- If **Find coordinates** is disabled, finish every goal row, check both range bounds and look for a data warning.
- If the message mentions X −128, turn on **Edit all nine independently** only if you can use different values on each side.
- If you need incompatible positions, put them on separate directions or modifiers. The finder works on one direction at a time. It does not choose how many modifiers to create or which buttons should activate them.

## Use the right stick

Choose **Base right stick** or set **Preview stick → Right stick** on a modifier. Set **In-game right-stick setting** to the option you use in Ultimate. **Tilt** has its own conversion. **Smash** and **Special** share a conversion. This selector changes the calculation in Senscope. Set the actual control separately in Ultimate.

The setting and the move you want to investigate are separate choices. For instance, you can inspect a special under Tilt or an aerial under Special. Read the label below the map to see how much the result tells you.

- **Gameplay outcome** is available for **Smash → Grounded attacks → Standing → Mario C-Smash gameplay**. Use Mario on flat ground facing right, free to act, with standard bindings. Start with both sticks centered, then move C-Smash with no buttons pressed and the left stick still centered.
- **Projected outcome** checks the converted position against the original left-stick rules. This estimates which zone the position reaches. Whether your right-stick input actually triggers the action still needs checking in the game.
- **Matching thresholds** can show several airborne movement checks at once. Meeting a threshold alone does not establish which action happens.

Changing the setting clears comparison pins and can remove goals specific to the previous setting. Check the remaining goals and search again. For a right-stick modifier, choose **Right stick** under **Assign to stick** before assigning it.

## Check the limits of the data

The maps describe Super Smash Bros. Ultimate 13.0.1 with the GameCube adapter setup shown in Design. A result for one input situation does not predict every later frame of a held input.

- Use **Goal requirements and sources** to check assumptions. Aerial attack goals also offer **Download source details**.
- For a left-stick point, open **Modifier tools → Coordinate details**. **Equivalent stick positions** lists raw values that produce the same effective X and Y. **What this position can do** compares movement outcomes across situations.
- For a right-stick map, open **Color map source** for its scope and, where available, a count of the raw positions meeting each threshold.

If a map fails to load, use its retry button. You can still enter X and Y offsets by hand, then check the position against your goals once the map loads.
