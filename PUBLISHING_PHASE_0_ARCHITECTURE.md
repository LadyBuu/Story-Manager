# Publishing feature track: Phase 0 architecture and dependency review

**Status:** Architecture decisions recorded; pure page-selection prototype and browser PDF proof-of-concept added. EPUB browser proof-of-concept and live browser verification remain open.  
**Reviewed:** 12 December 2026  
**Repository baseline:** `main` after the publishing roadmap commits.

## 1. Existing application findings

### Runtime and deployment

- Story Manager is a static browser application with no package manager or build step.
- The main application logic is still an inline script in `index.html` (about 596 KB at this review). New publishing logic should therefore live in separate files rather than further enlarging that script.
- The main service worker uses a versioned shell cache (`so-shell-31`) and explicitly lists local scripts and vendor assets. New runtime scripts must be added to that list and the cache version incremented when integrated.
- The app already vendors JSZip 3.10.2 and loads it before the main application. EPUB.js documents the same script order and depends on JSZip, so the existing copy is the preferred archive dependency. Do not add a second JSZip bundle without a demonstrated compatibility problem.
- Existing regression checks run under Node 20 in GitHub Actions. They include isolated logic tests and source-contract assertions, not browser automation.

### Existing reader and story sequence

The Word reader is not a general book reader:

- `rdParas(document, force)` obtains parsed paragraphs from the connected Word/Markdown source and caches them only in the current page session.
- `rdSlice(document, heading, paragraphs)` extracts a chapter using heading identity, validated bookmarks and title/occurrence fallback.
- `rdItemsBase()` builds the project sequence and honours the saved `readSeq` order before attaching arc pages.
- `rdAttachPages()` places title, passage and illustrated pages before or after their arc's chapters, and can use source anchors when an arc has no matching chapters.
- `rdItems()` applies the optional story-date ordering. In that mode it sorts chapter items and reattaches arc pages so their before/after placement remains meaningful.
- Arc Markdown and Word exports have their own arc collection/order helpers. Whole-arc Word export currently offers document order or story-date order; it reads Word paragraphs and downloads full illustration content from OneDrive.

This gives publishing two existing, meaningful sequence contracts:
- Whole-story export should use the project's reader sequence and current order mode.
- Whole-arc export should retain the existing arc export's explicit document/story-date choice and arc-page placement. It must not silently change existing Word export behaviour or the stored reading order.

### Existing storage and external boundaries

- Project structure is held in the app's `S` state and persisted locally / synchronised through OneDrive. Project backups and GitHub exports operate on project data.
- The current app does not use IndexedDB.
- `downloadBlob()` uses a host-specific downloads integration if present, then falls back to a normal browser download. `EXT.save()` is used by existing Word exports.
- OneDrive Graph is used to read connected Word content and arc illustration bytes. The new PDF output can be assembled locally from those source reads, but the resulting PDF must never be uploaded by the publishing workflow.
- No PDF-generation library or PDF page-selection workflow currently exists.

## 2. Dependency decisions

### EPUB reader: EPUB.js, pinned to the latest tagged release v0.3.88

Evidence reviewed:
- Upstream release metadata lists v0.3.88 and includes the prebuilt `epub.min.js` release asset.
- The v0.3.88 package metadata identifies the package as BSD-2-Clause.
- The upstream README says archived EPUB files use JSZip loaded before EPUB.js.
- The upstream README says scripted content is disabled by default because EPUB content is untrusted, and describes the iframe sandbox. The application must keep `allowScriptedContent` disabled and must not opt into interactive scripts.

Decision:
- Use the tagged v0.3.88 release rather than the newer-looking v0.3.93 value in the moving master package metadata. The latter is not the latest tagged GitHub release, so it is not the reproducible baseline for this project.
- Reuse the app's JSZip 3.10.2 bundle.
- Vendor the exact prebuilt EPUB.js release asset locally and retain the BSD-2-Clause licence, already added as `vendor/EPUBJS-LICENSE.txt`. Do not load it from a CDN at runtime.

Open dependency task:
- The GitHub source tree does not contain the generated `dist/epub.min.js`; it is attached to the v0.3.88 release. The current repository tooling can inspect the release metadata but cannot retrieve that binary asset into the repository. The licence text is already committed locally. The exact release artifact still needs to be added from a trusted release/package download before the EPUB proof-of-concept can be run offline. This is a tooling limitation, not permission to substitute a CDN.

### PDF generation and physical-page selection: jsPDF 4.2.1

Evidence reviewed:
- The official v4.2.1 release is dated 17 March 2026.
- Its package metadata identifies the licence as MIT.
- The pinned UMD distribution is available in the repository as `vendor/jspdf.umd.min.js` (420,088 bytes), with the corresponding licence at `vendor/JSPDF-LICENSE.txt`.
- The source documents `getNumberOfPages()` and `deletePage(targetPage)`. Page deletion operates on the PDF document's page structures; it does not require rendering the pages to images.

Decision:
- Use jsPDF for both preview generation and final physical-page selection. Generate the complete preview, parse the user's page ranges into zero-based page indices, then delete unselected pages in descending physical-page order before producing the final Blob.
- Do not add pdf-lib at this stage. The source review showed jsPDF already provides the page-deletion API required by the agreed two-stage selection workflow. A second PDF library would add bundle size and another dependency boundary without a demonstrated need.
- Keep generated text as actual PDF text. Do not use html2canvas or screenshot-based page rasterisation for manuscript prose.
- Embed local Unicode-capable fonts during the real exporter implementation. jsPDF's built-in standard fonts are not sufficient for the range of characters a manuscript may contain. Font selection/licensing and font embedding are Phase 2 prerequisites.
- Convert unsupported illustration formats to supported local image data before adding them to the PDF. Do not send images to a remote conversion service.

### Local folder saving: File System Access API with explicit fallback

Decision:
- Feature-detect `window.showDirectoryPicker` and secure-context availability.
- Use `FileSystemDirectoryHandle.getFileHandle()` and `createWritable()` for direct local saves when supported and authorised.
- Persist the handle only in the new local IndexedDB database. Re-check permission after reload and request it again from a user-initiated action when necessary.
- When the picker is absent, unavailable or denied, use a standard browser download and label it as a download, not a direct folder save.
- Do not imply this capability works in every browser or on mobile.

## 3. Local data design

Use a separate IndexedDB database, not the existing project state:

- Database: `story-organiser-publishing`
- Initial schema version: `1`
- Object store `books`: EPUB Blob plus local metadata (id, original filename, title, author, size, imported timestamp).
- Object store `progress`: per-book CFI/location and update timestamp.
- Object store `settings`: device-local settings, including an optional directory handle.

The schema contract is recorded in `publishing-core.js`. EPUB binary data, progress and directory handles must not enter:
- the `S` project state;
- local project JSON exports or full project backups;
- OneDrive `data.json` or its backup folder;
- GitHub Markdown export.

Removing a book must delete its binary and progress record. Storage quota and permission failures must be recoverable and must not damage project data.

## 4. Prototype work added

- `publishing-core.js` contains a pure page-range parser, range formatter, capability detection and the initial local database contract.
- `tests/publishing-core.test.js` covers page-range parsing, ordering, invalid/duplicate/overlapping ranges, capability detection and the reader-sequence source contract.
- `tests/publishing-pdf-prototype.html` is an isolated browser proof-of-concept. It creates a four-page PDF with selectable text, previews it, applies physical page selection using jsPDF's `deletePage()`, checks the final page count and downloads the result.
- `vendor/jspdf.umd.min.js` and `vendor/JSPDF-LICENSE.txt` pin the PDF dependency and its licence.
- GitHub Actions now runs the publishing architecture regression test.

The prototype is deliberately isolated and is not loaded by the production app. It does not read or alter project data.

## 5. Remaining Phase 0 verification

- Run the new GitHub Actions suite and fix any regression failure.
- Open `tests/publishing-pdf-prototype.html` through the local HTTP server in Edge/Chrome. Verify that the PDF preview opens, text is selectable, selecting pages `1, 3-4` leaves exactly three pages, and the final PDF downloads.
- Obtain and vendor the pinned EPUB.js v0.3.88 release asset and licence, then run a local EPUB rendering proof-of-concept with scripts disabled.
- Verify IndexedDB Blob persistence and directory-handle structured cloning/permission renewal in a real browser before committing to the production storage adapter.
- Verify the File System Access API in Edge/Chrome and record the ordinary-download fallback in a browser without directory-picker support.

**Phase 0 is not marked complete until the browser checks and EPUB asset verification above pass.** The current work establishes the source map, pinned PDF tool, pure selection contract and reproducible test harness without pretending that source inspection is the same thing as opening a browser.
