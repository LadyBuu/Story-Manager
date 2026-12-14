# Developer Guide

## Repository shape

This is a static browser application. There is no build step or package manager workflow.

| File | Responsibility |
| --- | --- |
| `index.html` | Main Story Organiser UI and application workflow |
| `calendar.html` | Standalone School Planner entry point |
| `styles.css` | Shared layout, responsive rules and theme styling |
| `calendar-engine.js` | Calendar/date calculation helpers |
| `holiday-engine.js` | Holiday and observance calculations |
| `shared-utils.js` | Pure helpers shared by both HTML entry points |
| `publishing-core.js` | Pure publishing helpers for source-file classification and physical PDF page ranges |
| `publishing-pdf.js` | jsPDF layout engine used by production PDF export; embeds a user-selected Unicode TTF and renders selectable text, images and page breaks |
| `vendor/jspdf.umd.min.js` | Pinned jsPDF 4.2.1 bundle loaded by the production PDF export flow |
| `config.js` | Browser-safe Microsoft Entra client configuration |
| `sw.js` | Main app service-worker shell cache and network fallback |
| `tests/calendar-regression.test.js` | Calendar and lifecycle regression suite |
| `tests/story-workflows.test.js` | Story workflow and source-contract regression suite |
| `tests/publishing-core.test.js` | Publishing source-type, page-selection, reader-sequence and PDF-renderer tests |
| `tests/publishing-pdf-prototype.html` | Isolated browser proof-of-concept for PDF preview and physical-page removal |

The Story Manager entry point loads jsPDF, `publishing-core.js` and `publishing-pdf.js` locally. PDF exports are generated in-browser from the reader sequence and can be launched for a document, whole arc or whole story. The user supplies a local Unicode TTF; it is embedded for the export only. The generated preview supports physical page selection. Final PDFs are downloaded locally and are not uploaded to OneDrive or GitHub. Both HTML entry points load the shared engines and utilities before their inline application code. The application scripts are still large inline blocks. Do not move functions merely because their text is duplicated: first map their state, DOM, storage and integration dependencies.

## Run locally

Serve the repository root over HTTP:

```sh
python3 -m http.server 8080
```

Open `http://localhost:8080/`. Do not use `file://`; browser storage and service-worker behaviour require an HTTP origin. Service workers require HTTPS in deployment, with localhost treated specially by browsers.

## Configuration and integrations

### Microsoft OneDrive

- Register a Microsoft Entra application as a Single-page application (SPA).
- Add the exact redirect URI generated from the deployed origin and page path.
- Configure the Application (client) ID in Settings or `config.js`.
- The current client requests delegated `User.Read` and `Files.ReadWrite` permissions.
- Never add a client secret to this repository. A browser-delivered client cannot keep secrets.
- Use a test OneDrive account and disposable .docx files for integration testing. Do not test destructive Word actions against a real manuscript.

### GitHub Markdown export

GitHub export is an optional integration used for arc Markdown output. Configure it through the app's GitHub setup flow and use a test repository for validation. Never commit personal access tokens or other credentials. Verify the resulting path, update behaviour and repository permissions with a disposable arc before using a production repository.

## Word chapter identity and reading

- The Word document's current heading sequence is the source of truth for chapter order.
- On refresh, unchanged heading level/title pairs are matched before bookmarks. Bookmarks remain a secondary identity hint for genuine heading renames, because Word can leave a bookmark at an old position when paragraphs are moved.
- A bookmark is valid for reading, extraction or writing only when it is attached to a heading with the expected level and title. If it points elsewhere, ignore it and use the exact heading title and occurrence as the fallback.
- Refreshing a Word document's headings must invalidate its cached parsed paragraphs. Otherwise the organiser can show current heading names over text read from an older version of the file.
- Regression coverage for stale bookmarks and reordered headings lives in `tests/story-workflows.test.js`.
- The document-level **Remove Story Manager anchors** action strips only bookmarks whose names begin with `so_` (including chapter and date anchors). It removes matching bookmark ends by ID, preserves unrelated Word bookmarks and leaves visible date subtitle paragraphs untouched. It does not modify Story Manager's stored chapter data. OneDrive writes retain the normal backup and stale-file checks; local files produce a cleaned download.

## Data and safety boundaries

- Project structure is stored locally in the browser or in the user's OneDrive project data file.
- Manuscript prose remains in Word files. Features that inspect prose read it for the requested operation; do not add manuscript text to persistent project data.
- Word write operations must preserve the existing backup-before-write and stale-file protection behaviour.
- Data migrations require a backup path, a migration test and a rollback story.
- Keep undo scoped to the correct project.
- Deleting a character must not leave generated birthday items or stale character references.
- Treat OneDrive and GitHub responses as external data. Never assume a successful request means a subsequent write is safe without checking the current remote version.

## Tests

Run both suites from the repository root:

```sh
node tests/calendar-regression.test.js
node tests/story-workflows.test.js
node tests/publishing-core.test.js
```

CI runs these commands on Node 20 for pushes and pull requests. The tests include source-contract assertions and isolated VM tests. They are useful regression guards, but they are not browser automation and do not prove live Microsoft Graph, Word or GitHub behaviour.

## Safe change procedure

1. Inspect both entry points if a shared workflow is involved.
2. Identify state, DOM, storage and external integration dependencies before extracting code.
3. Add a regression test that fails before the fix.
4. Make the smallest change that preserves existing data and call sites.
5. Run both test suites.
6. Inspect the final diff and check script load order, service-worker cache entries and cache version when adding a new asset.
7. Update user documentation only for behaviour that actually changed.
8. Test the changed workflow in a browser with disposable data when the required environment is available.

## Current architectural constraints

- The main and standalone planner scripts remain large and substantially duplicated.
- `shared-utils.js` contains only the first low-risk extraction of pure helpers.
- The service worker currently caches the main organiser shell, not the standalone `calendar.html` entry point.
- Responsive, focus, touch, theme contrast and offline behaviour still need real browser/device verification.

## Research document reading

- Documents marked Research or Notes can be opened directly from the Research section using the integrated reader, even when they are excluded from the main story reading order.
- The reader creates a temporary, document-scoped sequence for that file (using its chapter headings when available). It does not add the document to story order, change its kind/status, or alter chronology. The temporary sequence is cleared when the reader closes.
- Manuscript text is still read on demand and is not saved into project metadata.

## EPUB and PDF publishing feature track (in progress)

See PUBLISHING_FEATURE_PLAN.md and PUBLISHING_PHASE_0_ARCHITECTURE.md.

- EPUB files are discovered through the existing OneDrive folder browser and recursive scan, then registered as ordinary records in the existing documents collection. The initial discovery/registration slice is committed; live OneDrive verification and reader integration remain outstanding.
- EPUB source binaries remain in OneDrive and are fetched on demand through Microsoft Graph. They are read-only: metadata can be edited in Story Manager, but no EPUB write-back, Word anchors or chapter extraction actions are allowed.
- EPUB.js v0.3.88 is the pinned reader candidate; reuse JSZip 3.10.2, bundle locally and keep scripted content disabled. The release bundle still needs to be vendored and browser-tested.
- PDF is an additional export format. Reuse the existing reader sequence and arc-page placement. `publishing-pdf.js` now supplies the tested layout engine and embedded-font registration hook, but production selection, source extraction, font asset and preview UI are not yet integrated. Select content before rendering, then select physical PDF pages after preview generation.
- Generated PDFs stay local. Use the File System Access API only when supported and authorised; otherwise use the normal browser download.
- Do not store EPUB binaries or extracted manuscript prose in project state, IndexedDB, localStorage, backups, OneDrive project metadata or GitHub export.
- Existing Word and Markdown export behaviour remains unchanged.


### EPUB continuous reading flow

The integrated EPUB reader uses EPUB.js continuous scrolling mode (`flow: 'scrolled'` with the continuous manager) rather than rendering a single spine section at a time. This allows the reader to load subsequent sections as the reader scrolls, instead of making each section appear to contain only its first screen/page. The reader remains read-only and continues to use the OneDrive source on demand.


## Project trackers

Projects can contain a `trackers` array of standalone reference entries. Each entry has an ID, title, body text, and last-updated timestamp. Trackers are edited in place and are intentionally separate from document, chapter, arc, and project revision notes: they have no status, revision-pass participation, or chapter association. The Trackers navigation view provides title/body search and a dedicated editor. Because the array is stored on the project record, existing project persistence and JSON backup/restore include it without a separate migration or collection.


## Arc visualizer

The Arcs view has a list/visualizer switch. The visualizer renders arc containers in a wrapping grid, so they flow into additional rows instead of forcing a single horizontal strip. Each container keeps its chapter list vertically scrollable. Chapter summaries are collapsed by default and expand on click. It includes chapter-level headings from story documents (excluding research and note documents), displays story dates, and supports HTML drag-and-drop between columns and within a column. Dragging preserves the board, page and per-container scroll positions after the board rerenders. Moving a chapter to Unassigned overrides any document-level arc assignment using the explicit `__unassigned__` chapter value. A drop updates the chapter's `arcId`, brings an out-of-order document into the reading order if needed, and reorders the project's `readSeq` through the same `rdMoveTo` path used by the reader. The chapter detail pane edits the chapter title and story date in place. The Word action opens the existing anchor/date/name synchronisation flow, which backs up OneDrive files before writing or downloads a changed copy for local files. Summary text is displayed as reference and is not modified by the visualizer.
