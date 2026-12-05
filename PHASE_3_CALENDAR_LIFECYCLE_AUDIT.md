# Phase 3 Calendar, Birthday and Lifecycle Audit

**Audit date:** 5 December 2026  
**Repository:** `LadyBuu/Story-Manager`  
**Scope:** Calendar date engine, generated holidays, character birthday links, character deletion, calendar references and the two application entry points.

## Executive summary

The calendar engine and holiday provider are shared files, but the birthday/profile integration is duplicated inside `index.html` and `calendar.html`. The two copies were checked and updated together.

The existing birthday workflow already handled profile-to-calendar creation and editing, calendar-to-profile edits, unlinking, duplicate cleanup, legacy records without a stored profile pointer, and protection against an old link clearing a newer birthday. The audit found one concrete lifecycle gap: deleting a character removed document/event/relationship references but did not clean up calendar items. Generated birthday entries could remain orphaned, and ordinary calendar items could retain the deleted character's `charId`.

That gap is now fixed in both entry points. Deleting a character removes every generated `character-birthday` item associated with that character, including a legacy item identified only by the character's `birthdayItemId`. Other calendar items are preserved, but their `charId` is cleared. The project is saved only when calendar data actually changes.

## Lifecycle inventory

| Operation | Existing behaviour | Audit result |
|---|---|---|
| Add a birthday to a character | Creates a yearly calendar item and stores its ID on the character | Covered by existing regression |
| Edit a character birthday | Updates the linked item instead of creating another | Covered |
| Clear a character birthday | Removes linked generated items and clears the pointer | Covered |
| Edit a linked calendar birthday | Updates the character profile | Covered |
| Reassign a linked birthday | Clears the previous character and links the new one | Covered |
| Change a linked item away from birthday/yearly | Clears the old profile link | Covered |
| Delete a linked birthday item | Clears the matching profile date | Covered |
| Delete a legacy linked item without a profile pointer | Clears the profile date when the legacy item is explicitly passed to cleanup | Covered |
| Attempt to clear an older link after a newer link exists | Leaves the newer profile date untouched | Covered |
| Delete a character | Previously left generated birthday items and calendar `charId` references behind | **Fixed in this phase** |
| Restore/undo | Uses the application's existing snapshot/undo path | Source path exists; full persistence round-trip requires browser verification |
| OneDrive sync/backup restore | Project and character records are included in the existing library payload | Live account round-trip not exercised in this source audit |

## Fix implemented

The character branch of `removeEntity(coll,id)` now:

1. Finds the character before the normal entity removal runs.
2. Removes calendar items marked `source: 'character-birthday'` when their `charId` matches the deleted character.
3. Also removes a generated birthday item whose ID matches the character's `birthdayItemId`, covering older or partially migrated records where the `charId` is absent.
4. Preserves unrelated calendar items, clearing only their `charId` when it points to the deleted character.
5. Saves the project only if the calendar collection changed.

The same logic is present in `index.html` and `calendar.html`. No data migration is required, and no unrelated event is deleted.

## Date and recurrence review

The shared `calendar-engine.js` was reviewed alongside the current regression suite. Existing coverage exercises:

- Gregorian parsing, canonicalisation and invalid dates.
- Gregorian leap-year century exceptions.
- Custom calendar month names, month lengths and inserted months.
- Fifth/last weekday calculations.
- Inclusive spans across leap day and year boundaries.
- Bounded yearly and nth-weekday recurrences.
- Cross-year recurring spans and explicit occurrence ranges.
- School-day traversal over leap day, rest days and breaks.
- Linked character schedules across overlapping terms.

The separate `holiday-engine.js` uses Gregorian Easter computus and marks Catholic liturgical observances as distinct from civil public holidays. Existing tests cover known Easter dates, movable observances, provider bounds and the explicit `publicHoliday: false` distinction.

No change was made to date calculation rules in this phase. The audit did not find evidence that changing calendar arithmetic was necessary to fix the lifecycle defect.

## Regression coverage

Added a regression test that executes the actual `removeEntity` implementation extracted from each entry point. It verifies that:

- Both app builds remove generated birthday items for the deleted character.
- A legacy generated item linked only by `birthdayItemId` is also removed.
- Ordinary calendar events survive deletion with an empty `charId`.
- Calendar items belonging to other characters remain unchanged.

The existing birthday lifecycle tests remain in place. GitHub Actions is the automated verification gate for the updated test suite.

## Remaining verification and risks

This is a source audit with executable regression tests, not a live browser or Microsoft Graph test. The following still require the Phase 4 integration pass:

- Create/edit/delete a character birthday in each entry point, reload, and confirm the same result.
- Undo a character deletion and confirm both the character and its generated birthday item return together.
- Export a backup before deletion, restore it, and verify the link and calendar item are restored.
- Exercise OneDrive sync with deletion on one device and sync on another, checking that the deleted character's birthday does not reappear.
- Test custom-calendar birthdays around leap-only months and inserted months using the rendered UI, not just engine helpers.
- Verify malformed legacy data and duplicate IDs against a disposable project backup.

Do not treat passing source-level tests as proof of live OneDrive consistency. No live credentials or browser session were used for this phase.

## Phase 3 result

**Source-level lifecycle defect fixed; regression added.** The automated workflow result is recorded in the plan after it completes. Phase 3 is ready to close once that run passes. Browser and live-sync verification remain explicitly assigned to Phase 4.
