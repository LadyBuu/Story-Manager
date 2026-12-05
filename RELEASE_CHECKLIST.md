# Release Checklist

This checklist distinguishes automated checks from manual checks requiring a real browser, account or file. Do not mark the release fully verified until the manual items have been completed.

## Automated checks

- [ ] Run `node tests/calendar-regression.test.js`.
- [ ] Run `node tests/story-workflows.test.js`.
- [ ] Confirm the GitHub Actions regression workflow passes on the release commit.
- [ ] Review the diff for accidental changes to user data formats, ordering semantics or integrations.
- [ ] If a script or asset was added/renamed, confirm both HTML entry points load it in the correct order.
- [ ] If a cached asset changed, increment the service-worker cache identifier and verify the shell list.

## Browser and responsive checks

- [ ] Load `index.html` from a clean browser profile.
- [ ] Load `calendar.html` directly and confirm its standalone planner workflow.
- [ ] Check 360x800, 390x844, 430x932, 768x1024, 1024x768 and 1366x768 viewports.
- [ ] Check icon-only mobile navigation, accessible names, tooltips and touch targets.
- [ ] Traverse the app using keyboard only; verify visible focus and sensible focus return after dialogs.
- [ ] Check modal scrolling, Escape/close behaviour, long forms and mobile keyboard interaction.
- [ ] Check all theme options for legibility, focus visibility, selected states and destructive controls.
- [ ] Check calendar, chapter ordering, arc pages, date tie-break ordering and reading sequence.

## Data safety

- [ ] Export a project JSON backup before testing.
- [ ] Test import, merge, replace, restore and undo using disposable data.
- [ ] Test undo across two projects and confirm an undo from one project remains available after switching projects.
- [ ] Delete a test character with a generated birthday and verify the generated item is removed.
- [ ] Verify ordinary calendar events survive character deletion and stale character links are cleared.
- [ ] Verify local data survives reload and browser restart.

## Microsoft and Word integration

- [ ] Sign in using a test Microsoft account.
- [ ] Verify the redirect URI and delegated permissions on the deployed origin.
- [ ] Test OneDrive initial sync, changed files, renamed files, missing files and conflict handling.
- [ ] Test backup creation and restore.
- [ ] Test Word read/refresh against disposable .docx files.
- [ ] Test each Word-writing operation with a disposable file and confirm a backup exists before the write.
- [ ] Confirm a stale remote file is not overwritten.
- [ ] Confirm manuscript prose is not persisted in project JSON.

## GitHub integration

- [ ] Connect a disposable GitHub repository.
- [ ] Export an arc to Markdown.
- [ ] Export the same arc again and confirm the intended file is updated rather than duplicated.
- [ ] Confirm the resulting path and repository permissions are correct.
- [ ] Confirm credentials are not present in repository files or logs.

## Install and offline behaviour

- [ ] Install the main organiser from a supported browser and verify its icon, start URL and standalone display.
- [ ] Update the deployed app and verify clients receive the new service-worker shell.
- [ ] Test offline reload of the main organiser after a successful online install.
- [ ] Test direct offline launch of `calendar.html`. **Known limitation:** the current service-worker shell does not cache `calendar.html` and falls back to `index.html`; do not mark this item passed unless the implementation has been changed and verified.

## Release decision

- [ ] All automated checks pass.
- [ ] All applicable manual checks above are complete.
- [ ] Known limitations are documented in the user guide.
- [ ] A backup exists and rollback steps are understood.
- [ ] No unverified live integration is described as tested.

**Current audit status:** Automated regression coverage is available. Browser/device, live Microsoft Graph, Word and GitHub checks remain unverified in this repository audit.
