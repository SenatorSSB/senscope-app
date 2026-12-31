# Connect Glyph and open a profile

Use **Download from Glyph** to read your profiles, their order and startup choices. Your saved profiles stay the same until you choose **Upload to Glyph**.

## Open your first profile from Glyph

![On the Glyph page, Download from Glyph (1) reads your list.](images/connect.png)

1. Connect your Glyph Mk6 running the matching **Glyph Ultimate Expanded** beta with a USB data cable. After startup, press **MB1** (the leftmost small menu button) and choose **Connect to Configurator**.
2. Open Senscope in desktop Chrome. Choose **Glyph** in the top bar, then **Download from Glyph**. Select your controller in the browser’s port picker.
3. Wait for **Glyph connected · Compatible** and **Your virtual Glyph**. For a backup, expand **Profile sets · backups and agent tools** and choose **Export saved set** before making changes.
4. To change the buttons, choose **Edit** beside a profile, [test your changes](08-testing.md) and choose **Save locally**. To [reorder, rename or delete profiles](10-apply.md), stay on the Glyph page.

> **Shortcut** · On Everything and Platform Fighter, hold **RT2** (the bottom button in the right thumb cluster) while plugging in USB. Release it when Configurator opens.

![A simulated first download with four starter profiles. Edit (1) opens a copy of Starter Full.](images/import.png)

To send your edits back, choose **Prepare for Glyph** in the profile. On the Glyph page, choose **Replace** followed by the original name to update that slot, or **Add as a copy** to keep both versions. [Review the complete list](10-apply.md), then choose **Upload to Glyph** once.

## When Glyph takes longer to connect

A long list can slow down startup, switching profiles and getting into Configurator. After you select the port, Senscope still needs to read the whole list. Keep the cable connected and wait for **Your virtual Glyph**.

For faster everyday use, export a backup and keep just the profiles you play regularly on Glyph.

## Keep a backup

| What you want to keep | Choose |
| --- | --- |
| The whole list as it was on Glyph, including order and defaults | **Profile sets · backups and agent tools → Export saved set** after the download, before making changes |
| The whole list with your pending changes | **Download working copy** under **Pending changes** |
| One editable profile with its custom names | **File / Share → Export project backup** in the [open profile](02-profiles.md) |

Keep the files somewhere private. To restore a complete backup, use [Replace entire set from file](10-apply.md).

## Update Glyph and keep your profiles

Open **About** to check your Senscope version. Senscope v0.1.0-beta.1.1 works with Glyph Ultimate Expanded Beta 1 and Beta 1, patch 1. Use **Update** only if your Mk6 already runs a public release of Glyph Ultimate Expanded. The original Senscope cannot connect to firmware with stick clicks. Open the new Senscope first.

1. Choose **Download from Glyph** and **Export saved set** as shown above. If you have an [interrupted upload](10-apply.md), finish it before updating. Choose **Disconnect**.
2. Get the **-update.uf2** file for your Mk6. **Fresh Install erases all profiles and settings.**
3. Unplug Glyph. Hold **MB1** while connecting USB and release it when **RPI-RP2** appears. Copy only the Update file to that drive. Keep the cable connected while Glyph restarts.
4. Check the build in **About**. Return to Configurator and choose **Download from Glyph**. Your profiles, order and startup choices should still be there. You can play without uploading anything.

## If Glyph does not connect

- **No port appears.** Check the data cable and Configurator mode. Start the Senscope launcher and use the desktop Chrome window it opens. Allow serial access when prompted.
- **Port busy.** Choose **Disconnect** in the other Senscope tab. Close other configurators or serial tools, then choose **Download from Glyph** again.
- **Firmware mismatch.** If you just updated Glyph, close the old launcher and open the matching Senscope. Senscope cannot manage profiles on official Limit Labs firmware or earlier development builds. Export your profiles with their matching tools before switching. Follow the firmware’s installation instructions. **Fresh Install erases profiles and settings.**
- **Storage unavailable.** Open Senscope in a regular Chrome window and allow site storage. Export a backup before clearing any data. Senscope needs space to keep your intended set during an upload.
- **Recovery or an interrupted upload.** Keep the same browser profile and site. Follow [the recovery steps](10-apply.md) before trying another upload.

You can still create and test profiles offline. If you prefer to work through the terminal without opening Chrome, see [the coding agent instructions](11-assistant.md).
