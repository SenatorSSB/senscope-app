# Use the technical workbench

Use this optional workbench to inspect why Senscope recommended a position or recover a saved modifier study. For an ordinary layout, start in [My Profiles](02-profiles.md) and use [Design](04-design.md).

## Open the tools

Save your profile first. Choose **Profile settings → Advanced authoring tools → Open authoring workbench in a new tab**. Your profile stays open in the original tab. The workbench starts with a separate study and does not send anything to Glyph.

## Recover a modifier study

1. Wait for **Ready**, then find **Import profile JSON** in the profile section. Paste the contents of the study, choose **Import JSON** and review the confirmation before replacing the current study.
2. Check the dataset and active modifier. In **Simplified**, open **Manual profile editor** to inspect the nine cells. In **Pro**, the editor is already visible.
3. Pick a cell and check its raw coordinate. These fields use **0 to 255** on each axis. Center is **128, 128**. Use **Apply raw coordinate** for a manual change. **Copy to pair**, **Mirror to pair** and **Swap pair** affect the paired direction. Check both cells afterward.
4. Review **Saved assignments**, **Export readiness** and **Modifier comparison**. Use **Local browser library → Save current profile** for a local record or **Download neutral Profile JSON** for a file.

A neutral study contains stick positions. It does not carry a complete Glyph layout, installation settings or controller history. For a reusable nine-direction modifier, fill every cell, including **5**, before capturing a revision.

### Keep a specific version

In **Reusable modifier revisions**, choose **Create new reusable lineage** to start a version history for the selected modifier. To add another version, choose the existing history and its predecessor, then **Publish immutable revision**. Here, **Publish** saves a version in this browser only. Earlier versions and projects using them stay unchanged.

Use **Refresh local revisions** and **Inspect locally known revision** to check the exact version. **Download inspected revision** saves that one record. If storage fails, keep the tab open and download the unstored revision or retry the same one.

## Investigate a recommendation

1. In **Simplified**, choose a preset under **Pick a common target** and select **Run selected target**. Check the destination modifier and direction before saving a candidate.
2. For finer control, switch to **Pro** and load a preset or set up **Single-slot query**. Raw, effective, scalar and outcome constraints filter positions. Soft objectives rank those that remain. The movement presets can combine requirements for the same position.
3. Check **Query preview**, choose **Run query** and inspect **Why this coordinate matches**. Changing the query can leave a previous result visible. Run it again before relying on the ranking.
4. Check **Save impact**, including the previous value if you are replacing one. Use the save button naming the intended destination. Review the saved assignment before exporting.

**Advanced inspection and maps** lets you compare controller coordinates with in-game outputs. Hover to inspect, click to lock, then use **Clear** to release the selection. **Map overlays** can show assignments and candidates. **Final outcomes** and **Movement outcome overlay** let you narrow the view to a situation or outcome. See **Source-backed details** for dataset scope.

**Smash Box parameter evaluation** accepts a parameter set. Try **Load example → Evaluate** and inspect the profile comparison. Evaluation and adapter capability reports describe compatibility. They do not install a configuration. **Developer/debug reports** in Pro contain experimental analysis. Use the regular Design goals for supported gameplay choices.
