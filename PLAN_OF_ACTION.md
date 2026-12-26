# Story Organiser: Plan of Action

**Status:** Phases 0–6 documentation and source-level work recorded; browser/device and live integration release checks remain outstanding  
**Baseline reviewed:** `main` at `c968783787fbec20078b6a2cd13358bb973f8f8c`  
**Last reviewed:** 5 December 2026

## Purpose

Improve the reliability, usability, maintainability and mobile experience of Story Organiser without sacrificing the workflows that make it useful for managing a long-form manuscript.

This is a staged plan, not permission to rewrite the application wholesale. Each phase should leave the app usable, preserve existing project data, and finish with regression checks and updated documentation.

## Current baseline

The repository already has meaningful safeguards and functionality:

- Separate calendar and story-workflow regression suites, run by GitHub Actions.
- A dedicated calendar engine and holiday engine.
- Word document reading and writing workflows, including backups before writes.
- OneDrive-backed project data, local storage, backup/restore and undo.
- Document, chapter, arc, route and variant organisation, including project-wide reading order and same-date ordering.
- Whole-arc Word and Markdown exports, plus chapter exports.
- A service worker and installable/offline app shell.

The latest commit at the time of review is `c968783` (service-worker cache refresh). The earlier supplied baseline commit `9f67f07` is in its history, not the current branch tip. The latest deployment/build checks observed for the current tip completed successfully. The regression workflow at the supplied earlier commit also passed.

The largest maintainability concern is the amount of application code embedded in the two HTML entry points: approximately 583 KB in `index.html` and 510 KB in `calendar.html`. The two pages appear to carry overlapping application logic. This is a risk to future changes, but extracting it before mapping dependencies would be an excellent way to manufacture new bugs.

## Guardrails

These apply to every phase:

1. **Preserve user data.** Do not silently discard, rename or reinterpret stored fields. Any migration must be explicit, repeatable and covered by tests.
2. **Preserve Word safety.** Existing Word files must only be modified after an explicit user action. Keep the backup-before-write behaviour and stale-file protection.
3. **Preserve integrations.** Treat Microsoft sign-in, Microsoft Graph, OneDrive file selection/sync, Word read/write, GitHub Markdown export and image references as critical workflows.
4. **Preserve ordering semantics.** Keep manual reading order, story-date order, same-date tie-break order, route/variant filtering and arc-page placement distinct. A change to one must not accidentally mutate another.
5. **Keep the app usable between phases.** Prefer small, reversible commits over broad rewrites.
6. **Test real boundaries.** Unit/regression tests are necessary but do not prove that Microsoft Graph, Word files, browser storage, service-worker caching or mobile layouts work end to end.
7. **Document actual behaviour.** Update the README and user documentation when behaviour changes. Do not let documentation claim a mobile or ordering behaviour that the app does not implement.

## Phase 0: Establish a trustworthy baseline

**Goal:** Know what currently works and make failures reproducible before changing the interface or architecture.

Tasks:

- Record the current entry points, scripts, stylesheets, engines, tests, service-worker assets and external dependencies.
- Map which features are implemented in `index.html`, `calendar.html`, `calendar-engine.js` and `holiday-engine.js`.
- Run both existing regression suites and record their output.
- Inspect the current GitHub Actions workflow and deployment checks.
- Build a feature-to-test matrix for critical workflows: project load/save, local storage, OneDrive sync, Word read/write, backups, ordering, arc pages, exports, calendar calculations, birthdays and deletion.
- Identify which behaviours are covered only by source-text assertions and which are exercised as actual logic.
- Capture baseline screenshots at desktop, tablet and narrow mobile widths, across every available theme.

**Deliverable:** A concise audit checklist and a reliable baseline test run.

**Exit criteria:** Critical workflows and their current test coverage are mapped. Known gaps are listed rather than silently treated as passing.

## Phase 1: UI inventory and consistency audit

**Status:** Source inventory and targeted keyboard-focus fix completed; full browser/device verification remains outstanding. See [Phase 1 UI Audit](PHASE_1_UI_AUDIT.md).

**Goal:** Remove interface friction before changing the underlying structure.

Tasks:

- Inventory every view, toolbar, modal, menu, card, form, empty state and destructive action.
- Identify duplicate controls, unclear labels, inconsistent button hierarchy, excessive visual weight and actions hidden in surprising places.
- Establish shared rules for primary, secondary, quiet, destructive and icon-only actions.
- Make icon-only controls genuinely icon-only only where space requires it, while retaining accessible names and tooltips. Do not remove useful labels from desktop controls merely for visual uniformity.
- Preserve the intentionally icon-only mobile bottom navigation. Audit icon clarity, accessible names, tooltips, focus states and touch-target size; do not add visible section labels to mobile navigation.
- Check keyboard focus, tab order, escape/close behaviour, visible focus states and screen-reader labels.
- Audit dialogs for sensible sizing, scrolling, focus management and clear save/cancel behaviour.
- Check empty, loading, error, disabled and confirmation states, not just the happy path.
- Keep keyboard focus visible on shared text and title inputs across themes; regression coverage added.
- Preserve the icon-only mobile bottom navigation and its accessible names/tooltips.

**Deliverable:** [Phase 1 UI Audit](PHASE_1_UI_AUDIT.md), with a prioritised issue list, one targeted accessibility fix and the remaining browser verification matrix.

**Exit criteria:** No known high-severity navigation or interaction defects remain in the audited views. Core actions are visually consistent and accessible.

## Phase 2: Responsive layout and theme audit

**Status:** Shared source audit and dynamic-viewport/modal safeguards implemented; browser/device and theme contrast verification remain outstanding. See [Phase 2 Responsive Audit](PHASE_2_RESPONSIVE_AUDIT.md).

**Goal:** Make the same workflows practical on phones, tablets and desktop, regardless of selected theme.

Tasks:

- Test every major view at narrow phone, large phone, tablet and desktop widths.
- Fix horizontal overflow, clipped controls, overlapping cards, cramped forms, sticky elements covering content and modals extending beyond the viewport.
- Check long titles, long chapter names, large lists, nested arcs and dense metadata.
- Verify that touch targets are usable and that drag-only interactions have keyboard or button alternatives.
- Audit all themes for contrast, borders, muted text, form controls, selected states, focus states, dialogs, popovers and destructive actions.
- Consolidate repeated theme tokens where safe; avoid one-off overrides that fix one page while breaking another.
- Verify light/dark/system behaviour and theme persistence.
- Use dynamic viewport sizing for the app shell where supported, with a legacy viewport fallback.
- Constrain modal sheets to the dynamic viewport and contain their overscroll.

**Deliverable:** [Phase 2 Responsive Audit](PHASE_2_RESPONSIVE_AUDIT.md), responsive safeguards and a repeatable viewport/theme test matrix.

**Exit criteria:** No critical clipping, overlap, unreadable contrast or inaccessible interaction remains in the tested viewports and themes.

## Phase 3: Calendar, birthdays and lifecycle correctness

**Status:** Source lifecycle audit and character-deletion cleanup implemented in both entry points; regression added and GitHub Actions run 77 passed. Browser/undo/OneDrive round-trip checks remain for Phase 4. See [Phase 3 Calendar Lifecycle Audit](PHASE_3_CALENDAR_LIFECYCLE_AUDIT.md).

**Goal:** Treat dates and relationships as data-integrity features, not merely calendar decoration.

Recent commits show active work on birthday lifecycle and stale birthday-link cleanup. That work should be audited as a complete lifecycle, not assumed complete because individual deletion cases have tests.

Tasks:

- Trace birthday creation, editing, date changes, linking to a character/profile, unlinking, character deletion, restoration and legacy-record migration.
- Confirm that deleting or changing a source entity cannot leave stale references, orphaned calendar entries or links that reappear after sync.
- Verify both modern records and legacy records without stored profile pointers.
- Test leap days, missing dates, invalid dates, year transitions, recurring events and custom-calendar behaviour where applicable.
- Check that calendar calculations are consistent between the main app and calendar view.
- Confirm that event updates survive reload, backup/restore, undo and OneDrive sync.
- Expand regression tests around complete lifecycle sequences, not only isolated helper functions.
- When deleting a character, remove generated character-birthday entries (including legacy pointer-linked entries) and clear the deleted character ID from other calendar items without deleting those events.
- Keep the birthday lifecycle implementation in the main and standalone calendar entry points in sync.

**Deliverable:** [Phase 3 Calendar Lifecycle Audit](PHASE_3_CALENDAR_LIFECYCLE_AUDIT.md), birthday/event lifecycle inventory, character-deletion cleanup in both entry points and regression coverage for the deletion path.

**Exit criteria:** No stale birthday references or duplicate/orphaned events remain in the tested lifecycle paths; calendar behaviour is consistent across entry points. Live undo, restore and OneDrive round-trip verification is tracked in Phase 4.

## Phase 4: Integration and data-safety verification

**Status:** Source audit complete; project-scoped undo and OneDrive shrink-guard backup reporting fixed in both entry points. Both regression suites passed in [GitHub Actions run 47569601394](https://github.com/LadyBuu/Story-Manager/actions/runs/47569601394). Live browser, Microsoft Graph, Word and GitHub integration checks remain open. See [Phase 4 Integration Audit](PHASE_4_INTEGRATION_AUDIT.md).

**Goal:** Test the boundaries that source-level tests cannot prove.

Tasks:

- Exercise local project creation, editing, reload, export, backup and restore in a real browser.
- Test OneDrive sign-in, folder selection, initial import, changed-file detection, rename/move handling, deletion handling, sync conflicts and offline/reconnect behaviour.
- Test Word heading extraction, bookmark/anchor writing, chapter-name writing, adding chapters, moving/copying chapters and backup recovery against disposable .docx files.
- Verify that a stale or concurrently changed Word file is not overwritten.
- Test chapter and whole-arc Word exports, Markdown export to GitHub, image references and filename/path edge cases.
- Verify service-worker updates after deployment, including cache invalidation and recovery from an old cached shell.
- Record which tests require real credentials or manual verification; never claim mocked tests prove a live integration works.
- Keep undo history isolated by project when users switch between projects.
- Make OneDrive shrink-protection messages accurately reflect whether a safety backup was confirmed.

**Deliverable:** [Phase 4 Integration Audit](PHASE_4_INTEGRATION_AUDIT.md), reproducible local/OneDrive/Word/GitHub/service-worker checklists, two data-safety fixes and regression coverage.

**Exit criteria:** Source-level safeguards are covered by regression tests; critical live integration workflows pass in a real browser with test files/accounts, or have clearly documented blockers and safe fallbacks. Manual verification remains open until those external environments are available.

## Phase 5: Architecture and shared-code extraction

**Status:** First low-risk shared utility extraction completed; further dependency mapping and browser verification remain. See [Phase 5 Architecture Audit](PHASE_5_ARCHITECTURE_AUDIT.md).

**Goal:** Reduce duplication and make future changes safer without destabilising the working app.

This phase begins only after the UI and behaviour are mapped and the regression baseline is strong.

Tasks:

- Compare the duplicated code in `index.html` and `calendar.html`; identify exact shared functions, state models, constants and event handlers.
- Separate pure logic from DOM-dependent code.
- Extract the lowest-risk shared utilities first, with tests before moving each unit.
- Move calendar calculations into the existing calendar engine where appropriate; avoid creating a second competing source of truth.
- Establish clear module boundaries for storage/migrations, ordering, calendar logic, Word/Graph integration, exports and UI rendering.
- Keep page-specific UI and lifecycle code separate where it genuinely differs.
- Replace inline duplication incrementally and verify both entry points after every extraction.
- Update the service-worker shell list and cache version whenever new modules or assets are introduced.
- Avoid introducing a framework or build system unless the audit demonstrates a concrete benefit that outweighs deployment and maintenance costs.

**Deliverable:** A documented module map and a smaller, clearer shared-code surface.

**Exit criteria:** Both entry points behave as before, regression and integration checks pass, and shared logic has one authoritative implementation.

## Phase 6: Final documentation and release audit

**Status:** User guide, README, developer guide and release checklist updated; automated regression CI passed. Manual browser/device and live integration checks remain open. See [Phase 6 Final Audit](PHASE_6_FINAL_AUDIT.md), [Developer Guide](DEVELOPER_GUIDE.md) and [Release Checklist](RELEASE_CHECKLIST.md).

**Goal:** Ensure the repository describes the application that actually exists.

Tasks:

- Reconcile README and user documentation with current navigation, mobile behaviour, ordering, arc pages, birthday lifecycle, Word tools, exports, themes and offline behaviour.
- Remove contradictory or duplicated instructions.
- Document setup, local running, OneDrive configuration, GitHub export configuration, backups and recovery.
- Add a developer-facing architecture/testing guide once module boundaries are stable.
- Verify links, filenames, screenshots and command examples.
- Run the full test suite and complete the manual release checklist.
- Review the deployment and service-worker update path.

**Deliverable:** Consistent user and developer documentation plus a release checklist.

**Completed in this phase:**

- Corrected the guide's contradictory description of Find repeats: title grouping is separate from the optional real Word-text comparison.
- Clarified that `index.html` and `calendar.html` are separate entry points, and documented the current service-worker limitation: the shell caches the main organiser, not the standalone planner.
- Clarified Microsoft Entra SPA setup, redirect URI and delegated permissions; explicitly warned against putting a client secret in a browser app.
- Added `DEVELOPER_GUIDE.md` with repository structure, local run instructions, integration boundaries, data-safety constraints and test workflow.
- Added `RELEASE_CHECKLIST.md` separating automated checks from browser, device, Word, OneDrive and GitHub checks.
- Updated README maintenance links and clarified what the automated suites do not test.

**Still open:** The manual release checklist is intentionally not marked complete. This environment did not provide a real browser/device session, Microsoft account, disposable Word files or GitHub integration credentials for end-to-end verification. Both automated regression suites passed in [GitHub Actions run 47573145214](https://github.com/LadyBuu/Story-Manager/actions/runs/47573145214).

**Exit criteria:** Documentation matches observed behaviour and all automated checks pass.

## Priority order

Work should proceed in this order:

1. Phase 0: establish baseline and coverage.
2. Phase 1: fix high-impact UI friction.
3. Phase 2: responsive and theme consistency.
4. Phase 3: complete calendar/birthday lifecycle audit.
5. Phase 4: verify real integrations and data safety.
6. Phase 5: extract shared code incrementally.
7. Phase 6: final documentation and release audit.

A serious data-loss, Word-overwrite, broken-save or broken-sync defect discovered in any phase takes priority over this sequence.

## Explicit non-goals

- No wholesale rewrite of either HTML entry point.
- No replacement of the current storage or Microsoft Graph architecture without evidence that it is necessary.
- No removal of existing features simply to make the interface look cleaner.
- No changing the meaning of reading order, story-date order, routes, variants or arc-page placement as a side effect of refactoring.
- No claiming live integration coverage from mocked or source-text tests.
- No bulk migration of user data without backups, a rollback path and migration tests.

## Working method

Each implementation phase should be handled as a separate, reviewable set of commits:

1. Inspect the relevant code and existing tests.
2. Reproduce the issue or establish the current behaviour.
3. Add or update regression coverage.
4. Make the smallest safe change.
5. Run relevant tests and inspect the diff.
6. Update documentation if user-visible behaviour changed.
7. Commit the phase and record remaining risks here or in the relevant issue.

The plan is deliberately conservative about architecture and deliberately strict about data safety. The application is a manuscript organiser; breaking a user's manuscript workflow to achieve tidier source files would be spectacularly missing the point.


## Separate feature track: OneDrive EPUB reading and PDF export

The publishing track is defined in [PUBLISHING_FEATURE_PLAN.md](PUBLISHING_FEATURE_PLAN.md), with the corrected source integration documented in [PUBLISHING_PHASE_0_ARCHITECTURE.md](PUBLISHING_PHASE_0_ARCHITECTURE.md). EPUB files are read-only source documents discovered in OneDrive and registered in the existing documents collection. They use existing Story Manager metadata and organisation; their binaries remain in OneDrive and are fetched on demand for the integrated reader. There is no separate local EPUB library. PDF is an additional export format with content selection before rendering and physical page selection after preview generation. Generated PDFs stay local and use direct folder saving only where supported, otherwise normal browser download.

### Publishing track progress

The original local EPUB-library/IndexedDB design has been explicitly superseded. Phase 0 is being corrected around the existing OneDrive browser, recursive scan/sync, document metadata, reader ordering and export flows. Initial pure source-type helpers and regression coverage distinguish Word sources from read-only EPUB sources. The first OneDrive discovery/registration slice is now implemented: .epub files appear in the OneDrive browser and recursive scan, are registered as ordinary read-only document records, and retain existing metadata. The integrated reader and production PDF workflow remain outstanding; do not claim EPUB reading or deterministic PDF page selection is shipped until browser and live OneDrive tests pass.


## Phase 7: Canonical family relationships and cross-app interchange

**Status:** Story Organiser directional family-edge model and Hollow interchange are merged into main; Currents merge-only import is merged into Currents V05 main. Story's calendar, workflow, family and publishing regression suites passed (run 51972431223); Currents Node and Chromium browser-storage suites passed (run 51971889330). Live Story/Hollow round trips remain outstanding.

**Goal:** Give Story Organiser and Hollow a clear, loss-aware parentage model aligned with Currents, without collapsing ordinary social relationships into family data or risking a full-world overwrite during partial imports.

Completed source work:
- Add a project-scoped `familyEdges` collection to Story Organiser, with directional `parentId` / `childId` endpoints and parent type, role, dates, status, notes and source.
- Migrate legacy parent/child labels from character `rels` to directional edges idempotently. Preserve original `rels` records and mark parent type unknown when the old record does not establish it.
- Read parentage from family edges in the family-tree text and visualiser. Continue to derive siblings from shared parents and retain partner / explicit sibling relationships in the social graph.
- Add parent-child link controls to the character profile and clean up incident edges when a character is deleted.
- Include family edges in project backups, undo snapshots and Hollow export/import. Map edge endpoints through external character IDs instead of assuming Story and Hollow IDs match.
- Document the model and add focused regression tests.

Remaining work:
- Add a safe, merge-only Currents import path for Story character and family transfer data. The Character Manager's separate Story action uses character/family commands and does not call the full-envelope importer.
- Map biological/legal/adoptive/social/step/foster parent types explicitly; skip unknown types rather than guessing. Unique-name matching avoids overwriting existing records and ambiguous duplicates are skipped.
- Test repeated imports, duplicate names, partial character selection, missing edge endpoints, legacy projects, deletion, undo, backup/restore and OneDrive persistence.
- Verify the UI in a browser and confirm the Hollow and Currents round trips against disposable copies of real project data.

**Exit criteria:** Existing social relationships remain intact; family links round-trip with external-ID remapping; partial Currents imports cannot replace unrelated world data; automated tests pass. Live Story/Hollow/OneDrive round trips remain a release check and are not represented as completed.
