# Phase 4 Integration and Data-Safety Audit

**Audit date:** 5 December 2026  
**Scope:** Project-scoped undo, local backup/restore, OneDrive save protection and conflict handling, Word file writes/exports, GitHub Markdown export, and deployment/cache verification.

## Executive summary

Phase 4 reviewed the integration boundaries and the safeguards around destructive or externally persisted operations. This work was performed against repository source and automated regression tests. No live Microsoft account, GitHub token, Word desktop session, or browser/device session was available, so this document distinguishes source-level findings from workflows that still require hands-on verification.

Two concrete data-safety issues were found and fixed in both application entry points:

1. Undo used `undoStack.pop()` before checking the project ID. A change made in another project could therefore be discarded from the global undo stack without being undone. Undo now searches backwards for the newest entry belonging to the active project and removes only that entry. Switching projects no longer blocks access to the other project's undo history.
2. The OneDrive library-shrink guard claimed that a backup had been made even when the backup call failed, returned false, or was not attempted. The warning now reports whether a new backup was confirmed, a recent backup is already recorded, or no additional backup could be confirmed. It also makes clear that the last saved OneDrive copy has not been overwritten.

## Changes implemented

### Project-scoped undo

Updated `undo()` in `index.html` and `calendar.html`:

- Find the newest undo entry whose snapshot belongs to the active project.
- Leave entries for other projects in the stack.
- Remove only the matching entry after it has been selected.
- Report that there is nothing to undo in the active project when no matching entry exists.

Regression coverage verifies both entry points retain the other project's history and that the newest matching entry is restored. GitHub Actions run [47569601394](https://github.com/LadyBuu/Story-Manager/actions/runs/47569601394) passed both regression suites.

### Honest OneDrive backup status

Updated the shrink-protection branch in `odPush()` in both entry points:

- Check the result returned by `odBackup()`.
- Do not claim a new backup was created unless the operation returned success.
- Distinguish a confirmed new backup from a recent backup already recorded.
- Explicitly state when an extra backup could not be confirmed or there is no previous snapshot available.
- Preserve the existing shrink guard and conflict behaviour; this change does not permit a risky save.

Regression coverage checks both entry points for the conditional success message and the failure/recent-backup branches.

## Integration inventory

| Area | Source review | Automated coverage | Live verification |
|---|---|---|---|
| Local persistence | Collection save, flush, bulk writes and local serialisation reviewed | Existing local backup serialisation/restore test | Browser reload and storage quota behaviour outstanding |
| Backup restore | JSON validation, supported backup shape, ID-based merge and project selection reviewed | Existing restore contract coverage | Restore into a disposable browser profile outstanding |
| Undo | Project snapshot and restore path reviewed; cross-project stack-loss bug fixed | Existing undo test plus new project-switch regression | Multi-tab and reload behaviour outstanding |
| OneDrive save | ETag conditional write, shrink guard, rolling backup path and retry behaviour reviewed | Existing source contract tests plus backup-status regression | Real account/network tests outstanding |
| OneDrive file scan | Recursive folder scan, deleted-folder detection, missing/revived files, rename matching reviewed | Existing source contract tests | Real folder, shared-folder and recycle-bin cases outstanding |
| Word write | DOCX XML transformation, bookmark selection, subtitle handling, stale-file and locked-file error paths reviewed | Existing source contract tests | Disposable DOCX and live Word/Graph tests outstanding |
| Word export | Chapter and whole-arc export paths reviewed, including source readiness and illustration retrieval | Existing workflow tests | Word compatibility and image fidelity outstanding |
| GitHub Markdown export | Stable arc path and Git tree/ref commit sequence reviewed | Existing workflow tests | Authenticated repository write and overwrite behaviour outstanding |
| Service worker | Shell list/versioning and cached entry points reviewed in earlier phases | Existing syntax/shell assertions | Deployed update and stale-cache recovery outstanding |

## Reproducible manual verification checklist

Use a disposable project and copies of test files. Do not run destructive tests against the only copy of a real manuscript.

### A. Local storage and restore

1. Open the app in a clean browser profile and create a disposable project.
2. Add a document, several headings, an arc, a character, a birthday and a calendar event.
3. Reload the page and verify all records and relationships remain.
4. Export a full backup and retain the file outside the browser profile.
5. Change and delete several records, then restore the backup.
6. Verify matching IDs are replaced, unrelated IDs remain, and the active project is selected as expected.
7. Import malformed JSON and an unrelated JSON file; verify neither changes current data.
8. Repeat with a backup containing multiple projects and all supported collections.

### B. Undo across projects

1. Make a change in Project A.
2. Switch to Project B and make a change there.
3. Undo in Project B and confirm only its latest change is reverted.
4. Switch to Project A and undo; confirm its earlier change is still available.
5. Repeat with create, edit and delete operations.
6. Confirm undo does not cross project boundaries or remove unrelated records.

### C. OneDrive sync and conflict safety

Use two browser profiles or devices signed into a test Microsoft account.

1. Connect Profile A and create a test project; wait for the sync indicator to report saved.
2. Open Profile B and confirm the same library loads.
3. Change a record in A, then sync B and confirm changed data is detected.
4. Rename and move a linked `.docx` file; run sync and verify the organiser updates the path/title without overwriting a custom title.
5. Move a linked file to the organiser's Deleted folder; sync and verify the document is trashed but recoverable.
6. Restore the file from Deleted; sync and verify the document revives.
7. Remove a linked file from the selected folder; verify the organiser marks it missing/trashed rather than silently deleting its record.
8. Edit the same library in both profiles before either saves. Confirm the ETag/412 conflict pauses saving and offers the explicit resolution actions.
9. Trigger the library-shrink guard using a disposable test library. Verify the warning accurately reports backup success or failure and that the existing remote copy remains intact until the user explicitly chooses an action.
10. Disconnect the network during a save, reconnect, and verify the retry state and final remote contents.
11. Inspect the backups folder and verify rolling backup retention does not remove recent/manual recovery points.

### D. Word file safety

Use disposable `.docx` files containing duplicate headings, nested headings, bookmarks, subtitles, tables, images and unusual filenames.

1. Extract headings and confirm duplicate headings are distinguished by stable IDs/occurrence selection.
2. Write anchors only, then reopen the document in Word and confirm the file remains valid.
3. Write chapter names and story-date subtitles; verify text, formatting and existing content.
4. Repeat with an existing subtitle, a removed date, and a missing heading.
5. Open the file in Word during a write attempt; verify a locked-file response does not produce a partial replacement.
6. Modify the file externally after it was read but before the write completes; verify the stale-file check prevents overwriting newer content.
7. Export a chapter and a whole arc with title pages, passages, illustrations and notes. Verify order, image embedding, page breaks and filename handling.
8. Confirm a backup exists before any in-place write and that it can be restored.

### E. GitHub Markdown export

1. Connect a disposable repository and export an arc.
2. Verify the expected `arcs/<slug>.md` path and reading order.
3. Export again after changing the arc; verify the intended file is updated rather than an unrelated path.
4. Test punctuation, non-Latin titles, empty titles and duplicate slugs.
5. Revoke or invalidate the token and verify the app reports failure without claiming the export succeeded.

### F. Deployment and service worker

1. Deploy a new shell version while an older version is open in another tab.
2. Verify the new service worker installs and activates according to the configured lifecycle.
3. Reload and confirm the updated HTML, CSS and JavaScript are used.
4. Simulate an unavailable network during an update and confirm the previously cached app remains usable.
5. Verify the standalone calendar page is available offline if that is an intended supported workflow.

## Known limitations and blockers

- The automated suite is Node-based and uses isolated VM contexts and source contracts. It does not prove Microsoft Graph, Word, GitHub or browser behaviour.
- A real Microsoft Entra/Graph session is required to verify ETag conflicts, file moves, deleted-folder behaviour, shared folders and network recovery.
- A real Word-compatible application and disposable DOCX files are required to verify XML output, layout and lock/stale-file handling.
- A GitHub token and disposable repository are required to verify authenticated commits and path collisions.
- Browser/device testing is required for storage persistence, service-worker activation, multiple tabs and offline recovery.

## Phase 4 result

**Source-level data-safety defects fixed; regression coverage added; automated verification passed.** GitHub Actions run [47569601394](https://github.com/LadyBuu/Story-Manager/actions/runs/47569601394) passed both the calendar and story-workflow regression suites. The manual checklist above remains open until the required accounts, test files and browser sessions are exercised. Passing CI must not be interpreted as proof that live integrations have been tested.
