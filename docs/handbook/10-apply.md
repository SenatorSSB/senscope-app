# Review changes and save to Glyph

[Download from Glyph](09-connect.md), arrange the list you want and choose **Upload to Glyph** once. Even a single edit replaces the entire list, its order and startup defaults. You can do this without opening or saving a file.

## Add a profile or replace one

1. In the profile, apply or discard any pending settings and choose **Prepare for Glyph**. Senscope saves and checks the profile. If you haven’t connected yet, choose **Download from Glyph** and select your controller.
2. Choose where the profile goes using the table below. Changes stay in your **Working copy** until you upload.
3. Use **Choose another profile** to add more. If you edit a queued design in My Profiles, choose **Update queued copy** to include your latest edits.

| What you want | Choose |
| --- | --- |
| Update the profile you opened from Glyph | **Replace** followed by its original name |
| Keep the old version and the edited one | **Add as a copy** |
| Install a new local profile | **Add to list** |
| Replace a different profile | **Replace a slot**, pick the slot, then **Replace selected slot** |

Keep your editable originals. If the names of controls, modifiers and other design elements exceed the available space, Glyph stores the program with standard names. You can still see the custom names in the original project.

Keep between 1 and 30 profiles. At 30, replace or remove one before adding another. To keep pending changes across a reload, choose **Download working copy** before leaving. Saving a local project alone does not save the slot order.

**Using L3 or R3?** The original Beta 1 firmware can’t read stick clicks. Senscope tells you which slot needs them before writing anything. [Update the firmware](09-connect.md) or remove the clicks from that profile, including its sublayers. Before going back to the original Beta 1, use the newer firmware and Senscope to upload a set without stick clicks.

## Rename or remove an installed profile

- **Rename** changes the displayed name. Enter the new name and choose **Stage rename**. Up to 17 plain English letters fit. Accents and symbols can use more space.
- **Delete** removes a profile from the working copy. Check **Removed** on the original side. Saved local projects stay in My Profiles.
- **Undo last change** reverses one step. **Discard pending changes** restores the last download. Neither writes to Glyph.

## Change the order and startup defaults

![The working copy moves Starter Plat first, renames Starter Full to Omega and removes Starter FGC. XInput will start with Starter Plat.](images/compare.png)

Use the up and down arrows to move a profile. With five or more profiles you can also choose **Move to position**. Compare **Last read from Glyph** with **Working copy**. Check any rows marked **Added**, **Removed**, **Moved**, **Renamed**, **Design changed** or **Settings changed**.

Under **Startup defaults**, choose a compatible profile for each connection. **No saved default** leaves the choice to you on Glyph. When you remove or replace a startup profile, check every affected connection and resolve any **Choose a new default** prompt.

## Upload to Glyph

![Four pending changes and one removal. Upload to Glyph (1) sends the complete list.](images/pending.png)

1. Check the working copy and startup choices. **Review pending changes** jumps to the summary.
2. Choose **Upload to Glyph** once. Keep the controller connected and the page open. Senscope keeps a recovery copy in this browser, checks the current version and sends the complete set.
3. Wait for **Saved to Glyph**. Senscope has read back and verified the profiles, order and startup choices. Choose **Disconnect** and restart Glyph before playing.

A full list of 30 profiles can take over a minute to upload and verify.

![This simulated upload verified all three profiles and startup defaults.](images/verified.png)

If **Download from Glyph** reports that Glyph changed while you have pending edits, choose **Download working copy** to keep them in a file. Then choose **Discard pending changes** and **Download from Glyph** again. Compare the new list with your saved copy before replacing anything.

## If an upload stops

The upload may have finished even if you missed the confirmation. Reconnect and check the saved set first. If Glyph shows **Recovery required**, you may need to upload again before you can play.

![Download retained copy (1) saves the complete intended set outside this browser.](images/recovery.png)

1. Return to Senscope using the same Chrome profile and address. If **Download retained copy** appears, choose it to save the intended set as a file. Keep the browser data intact.
2. If the app closed while Glyph stayed powered, wait for the transfer to end before unplugging and reconnecting USB. Return to Configurator mode and choose **Download from Glyph**. If Senscope finds the intended set, it reports success without sending it again.
3. If **Review retained set** appears, select it. Check the profiles, order and startup defaults. Choose **Upload again** to retry that complete set.
4. If Glyph needs recovery and the browser no longer has the copy, open **Profile sets · backups and agent tools → Replace entire set from file**. Choose the exact interrupted set and select **Upload to Glyph**. Only the same set can restart an interrupted upload.
Use **Forget upload…** and **Remove retained copy** only if you have another copy or no longer need this one. This removes the browser’s recovery copy. It cannot undo writes already sent to Glyph.

### If Configurator cannot restart the transfer

**Did you go back to older firmware?** A saved set with L3 or R3 can put the original Beta 1 into recovery even when you selected a different profile. Reinstall the version that last saved the set using its **Update UF2**. In the matching Senscope, choose **Download from Glyph**. Once you can see your profiles, export a backup. To return to the original Beta 1, upload a set without stick clicks and wait for **Saved to Glyph** before changing firmware again.

**Fresh Install erases all profiles and settings.** Save your recovery file first. Follow the matching Glyph Ultimate Expanded installation instructions. Hold **MB1** while plugging in USB to open the **RPI-RP2** drive. Use the recessed **BOOTSEL** button only if MB1 fails.

Once Glyph restarts, reconnect in Configurator mode, download the starters and choose **Replace entire set from file**. Open your backup, review the complete list and choose **Upload to Glyph**.

## Back up or open a profile set

![Export saved set (1) saves the downloaded list. Open profile set (2) merges a file. Share set with agent (3) uses a private working folder.](images/profile-set.png)

Expand **Profile sets · backups and agent tools** after downloading, before making changes.

- **Export saved set** downloads the list read from Glyph.
- **Open profile set** places the file’s profiles first, updates matching project IDs and keeps unlisted profiles and unspecified defaults. A file from another saved version can add duplicates even when names match.
- **Replace entire set from file** stages exactly the file’s list and startup defaults. Use this for a full restore. Profiles missing from the file will be removed and omitted defaults cleared.
- **Share set with agent** is an optional way to [prepare a set together](11-assistant.md). It shares the complete downloaded set with an agent who can access that folder.

Opening a file only changes your working copy. Review the list before choosing **Upload to Glyph**.
