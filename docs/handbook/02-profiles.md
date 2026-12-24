# Profiles, files and backups

Use **My Profiles** for projects saved in this browser. Use **Glyph** for the profiles installed on your controller. You can back up one project or the whole list, including its order and startup choices.

## Find a profile or start again

- **All profiles** lists local projects. Choose **Open profile** on a row. **Continue** or **Resume** can take you back to your last task. **Overview** is the starting page for the controller and modifier editors.
- **New profile** opens the setup form. Choose Everything, FGC, Split FGC or Platform Fighter to match the available physical keys. The picture updates with the plate. If a button is missing, check the plate before building rules around it.
- Clear **Start with button assignments** for an empty layout. The two base stick designs are still there. Assign direction buttons before testing movement.
- **Reusable modifiers** is a library of stick designs. Select **New reusable modifier design** or **Open Design** to work on one without a full layout. To use one in a profile, see [Design a stick modifier](04-design.md).

A reusable design opens on its own. Return to the profile to assign it to a button. If a change in **Design** cannot be applied, Senscope keeps the editor open so you can fix it before exporting. Use **Discard pending design changes** only if you want to lose those edits.

## Know which copy you are changing

| Action | What changes |
| --- | --- |
| Choose an assignment or apply an offset | Your open profile in Senscope |
| **Undo** or **Redo** | An available step in your editing history |
| **Save locally** | The saved revision in this browser |
| **Choose working folder** | An independent copy for a [coding agent](11-assistant.md). Its result becomes one undoable edit in the open draft. |
| **Export project backup** | A downloaded file |
| **Prepare for Glyph** | Saves and checks the profile so you can add or replace a slot in the working copy |
| **Upload to Glyph** | Replaces the complete profile list and startup defaults after checks |

When you see **Unsaved edits**, save before leaving. If prompted about a staged edit, finish it or discard that edit intentionally. Close a status message with its ×. Closing a message leaves the result in place.

On a Mac use **Command + S** to save. On Windows or Linux use **Ctrl + S**. Use **Command / Ctrl + Z** to undo and add **Shift** to redo. While typing in a field, undo can affect the text instead.

## Does this copy match Glyph?

These labels track local projects you queued or uploaded in this session. A new download can clear the link. To check a saved profile directly, choose **Download from Glyph** and open the slot with **Edit**.

| Label in My Profiles | What to do |
| --- | --- |
| **Local only** | Choose **Prepare for Glyph** if you want to install it. |
| **Queued for Glyph** | Review the pending copy in Glyph before applying. |
| **Edited since queuing** | Choose **Update queued copy** to include your latest edits. |
| **Verified on Glyph** | Senscope confirmed this version on the current connection. |
| **Last verified on Glyph** | An earlier check confirmed it. Connect and check the installed version if you need to be sure today. |
| **Edited since last Glyph save** | The saved local project has changed since the verified write. Review the differences before replacing the installed copy. |

## Import or export a project

![File / Share shows the file picker on the left and Export project backup on the right.](images/backup.png)

A **project backup** opens one editable profile. A [profile set](10-apply.md) opens on the **Glyph** page and can contain several profiles. Both files end in `.json`.

### Open one profile

1. In **My Profiles**, choose **Open or import a file** or **Open / Import**. From an open profile, use **File / Share**.
2. Under **Import a profile**, choose the project backup. Check the name and select **Open inspected project**.
3. Review the layout before saving. A backup keeps the original project’s identity even if you rename the file. If you have a newer version, export that version first.

### Make a project backup

1. Apply or discard any pending settings and choose **Save locally**.
2. Choose **File / Share → Export project backup**. Include the profile name and date in the filename so you can identify the copy later.

## Rename a profile or change its connections

1. Open **Profile settings**. Edit **Profile name** or **Where you’ll play**. Keep at least one connection selected.
2. Choose **Apply package settings** and **Save locally**. Use **Discard staged settings** to cancel an unfinished settings edit.
3. Check the labels in **Controller** and test again, especially if you changed between GameCube and USB. To update an installed copy, prepare it again and compare the pending changes.

The plate is shown here for reference. To build for a different plate, start a new profile with the appropriate layout. **Advanced settings** includes **Display rank** and exact JSON name editing. Use the Glyph page to change the actual [startup defaults and slot order](10-apply.md).

## Recover a save or remove a local item

- Under **Local files** or **File / Share**, look for **Previous local saves**. Select **Inspect** on the revision you need. Check the layout before saving it as current. Export anything you may need first.
- **Delete local copy** asks for confirmation. Stored revisions are retained for recovery. If that profile has pending Glyph changes, undo them on the Glyph page first. A local deletion leaves installed profiles alone.
- **Archive design** removes a reusable study from the library and new assignment choices. Existing copies already in profiles remain separate.
- A different browser, browser profile or site address can show a different library. Reopen the original site in the same browser profile. If the browser data was cleared, use a downloaded backup or import the installed copy from [Glyph](09-connect.md).

## Which download do I need?

| Download | Use it for |
| --- | --- |
| **Export project backup** | Keep one editable profile, including your custom names. |
| **Export saved set** | Back up every profile on your controller, in order, with startup defaults. See [Connect Glyph](09-connect.md). |
| **Original imported files** | When available, preserve the original bytes. An imported device profile may also offer its original Config and managed package. These do not include your subsequent edits. |
| **Download a compiled profile file** | Choose **Compile complete profile**, check the name and byte count, then **Download compiled package** for tools that specifically request a compiled package. This does not install it. |

If inspection fails, check that you have the project backup. A compiled package, recipe or file of test cases cannot be opened here. Keep the original file and ask its author for the backup if needed.
