# EPUB, PDF and local-file publishing plan

**Status:** Phase 0 architecture/prototype work recorded; browser and EPUB verification remain open  
**Scope:** Add EPUB import/reading, PDF export with two-stage selection, and local-folder saving without routing files through OneDrive or GitHub.

## Product decisions

### EPUB library and reader

- Import standard EPUB files from the user's device.
- Keep imported EPUB binaries and book-specific reading state in browser IndexedDB. Do not put EPUB binaries in `localStorage`, project JSON, OneDrive sync, GitHub export or ordinary project backups.
- Provide a library view with book title/author, import date, remove action and reading progress.
- Read EPUB content in-app with table-of-contents navigation, previous/next navigation, adjustable text size and readable light/dark presentation.
- Preserve progress locally per book. Removing a book must remove its stored binary and associated local reading state.
- Bundle the reader dependency locally in `vendor/` so reading does not depend on a third-party CDN at runtime.
- Treat imported EPUB content as untrusted input. Validate the file/container, avoid executing scripts or active content, and handle malformed archives and unsupported features without breaking the organiser.

### PDF export

PDF export must support two distinct selection stages, in this order:

1. **Content selection before rendering.** Select story units such as chapters, arc title/front-matter pages, passages and illustrated pages. The whole arc or whole story can be selected as a shortcut. Keep the existing reading-order semantics, including manually ordered same-date items, story-date order when explicitly selected, and arc-page placement.
2. **Physical PDF page selection after rendering.** Generate a complete preview PDF from the selected content, determine its actual physical page count, then allow the user to keep individual page numbers or ranges (for example `1-8, 12-15`). Validate and normalise the range input, reject out-of-range pages, and make it possible to return to content selection without losing the previous choices.

The final output must be a new PDF containing only the selected physical pages, in their original order. Physical page numbers refer to the rendered preview, not chapter numbers or source-document pages.

- Provide a preview and show the total physical page count before finalising.
- Include headings, readable typography, page breaks and available illustrations.
- Handle long chapters, image sizing, missing illustrations and page overflow deliberately.
- PDF generation and page extraction must happen locally in the browser. Do not upload manuscript text or generated PDFs to OneDrive or GitHub.
- Use locally bundled libraries. Evaluate page-rendering fidelity and physical-page extraction before choosing the final PDF toolchain; do not assume a single PDF library handles both jobs well.

### Local folder saving

- Add a local destination option for supported desktop browsers using the File System Access API directory picker.
- Save generated EPUB/PDF/export files directly into the chosen local folder when the browser supports it and permission is granted.
- Store a directory handle locally in IndexedDB only when supported; re-check permission and recover cleanly when the browser requires the user to grant it again.
- Provide a normal browser download fallback when directory access is unavailable, denied or unsupported.
- Clearly label the destination used. A browser download fallback must not be described as a direct folder save.
- This is local-device functionality. It must not silently use OneDrive, GitHub or another cloud destination. Do not promise arbitrary folder access on browsers that do not expose it.

## Architecture and data boundaries

- Keep the existing static-site/no-build deployment model.
- Add focused modules rather than expanding the already large inline application script further, subject to a dependency review before implementation.
- Use IndexedDB for binary EPUB storage, book metadata/progress and optional directory handles. Use separate object stores and versioned schema upgrades.
- Keep EPUB library records separate from `S`, the synchronised project structure. They are device-local assets, not story entities.
- Do not include local EPUB binaries, reading progress or directory handles in OneDrive project sync, GitHub Markdown export, project JSON export or cloud backups.
- Reuse the existing arc/reader ordering model for story exports, but do not alter or repurpose the existing Word export behaviour.
- Add any new local scripts to `sw.js` shell caching and increment its cache version. Keep vendor libraries pinned and committed locally.
- Preserve accessibility, keyboard navigation, focus handling, responsive layouts and all existing themes.

## Implementation phases

### Phase 0: Architecture and dependency decision

- Map the current reader item model, arc-page image retrieval, document text retrieval and export helpers.
- Select an EPUB reader library that can be bundled locally and configured to avoid active content.
- Map the current Word reader, arc-page placement, document text retrieval and export helpers.
- Select EPUB.js v0.3.88 (latest tagged release reviewed) with scripted content disabled; reuse the existing JSZip 3.10.2 bundle. The prebuilt EPUB.js release asset still needs to be added locally before the offline EPUB prototype can be verified.
- Select and vendor jsPDF 4.2.1 (MIT). Its `deletePage()` API supports post-render physical-page selection, so a separate PDF page-copy library is not currently justified.
- Add a browser proof-of-concept that generates a multi-page PDF, previews it, removes unselected pages without rasterising text and checks the resulting page count.
- Define the separate IndexedDB database contract: `books`, `progress` and `settings` stores in `story-organiser-publishing` v1.
- Define secure-context capability detection and the File System Access API / ordinary-download fallback.
- Add pure range parsing and source-contract regression tests to CI.

**Deliverable:** [Phase 0 Architecture Review](PUBLISHING_PHASE_0_ARCHITECTURE.md), `publishing-core.js`, `tests/publishing-core.test.js`, `tests/publishing-pdf-prototype.html`, and the pinned jsPDF bundle/licence.

**Exit criteria:** Source map, data boundaries and dependency decisions are documented; PDF prototype and CI checks pass; EPUB.js release artifact and live browser storage/folder-picker checks are verified. Phase 0 is not yet complete.

### Phase 1: Local EPUB library and reader

- Add EPUB import and validation.
- Store files and metadata in IndexedDB.
- Add library list, open/read, contents navigation, typography controls and local progress.
- Add remove-book and storage-error handling.
- Add unit/source regression tests and update service-worker assets.

**Exit criteria:** Multiple EPUBs can be imported, reopened after reload, read and removed without affecting project sync or manuscript data.

### Phase 2: PDF content selection and rendering

- Add PDF export entry points for the whole story and whole arc.
- Reuse the established story reading sequence.
- Add content selection for chapters and all arc page types.
- Render a complete preview PDF locally with page count and preview.
- Preserve text as selectable text where the chosen toolchain permits.

**Exit criteria:** Selected content appears in the correct order, illustrations are handled, and the preview's page count is stable and visible.

### Phase 3: Physical page selection and final PDF

- Add individual-page selection and range input against the generated preview.
- Validate empty, malformed, duplicate, descending and out-of-range ranges.
- Rebuild the final PDF from the selected physical pages in original order.
- Allow users to go back to content selection and regenerate the preview.

**Exit criteria:** Final PDF contains exactly the requested physical pages, with no silent off-by-one errors.

### Phase 4: Local folder destination

- Add directory selection and local save.
- Persist and revalidate the directory handle where supported.
- Add browser-download fallback and clear destination feedback.
- Verify that the local-save path never calls OneDrive or GitHub functions.

**Exit criteria:** Supported browsers save to the chosen folder; unsupported or denied cases fall back safely without data loss.

### Phase 5: Regression, accessibility and documentation

- Test EPUB import failures, large files, reload persistence, removal and storage quota errors.
- Test PDF content ordering, arc pages, images, physical-page ranges and final page count.
- Test local save, permission revocation, unsupported browsers and download fallback.
- Test desktop and mobile layouts and all available themes.
- Update the user guide, README, developer guide and release checklist to describe only verified behaviour.

**Exit criteria:** Automated checks pass; manual browser checks and limitations are recorded; user documentation matches the shipped feature.

## Regression and manual test matrix

| Area | Required cases |
| --- | --- |
| EPUB import | Valid EPUB, invalid ZIP, non-EPUB ZIP, malformed metadata, large file, duplicate import |
| EPUB persistence | Reload, close/reopen book, progress persistence, remove book, quota failure |
| EPUB safety | No execution of embedded scripts; unsupported remote resources fail safely |
| PDF content selection | Single chapter, multiple chapters, whole arc, title page, passage, illustration, mixed selection |
| Reading order | Document order, date order, same-date manual order, arc pages before/after chapters |
| PDF rendering | Long text, headings, special characters, missing image, large image, page overflow |
| Physical page selection | Single page, multiple pages, contiguous range, disjoint ranges, invalid syntax, out-of-range page |
| Final PDF | Correct page count, order preserved, text remains selectable where supported |
| Local destination | Directory picker, write success, permission revoked, browser unsupported, download fallback |
| Data isolation | EPUB/PDF files and directory handles absent from project sync, JSON backup and GitHub export |

## Explicit non-goals

- Uploading imported EPUBs or generated PDFs to OneDrive or GitHub.
- Treating EPUB books as editable Story Manager Word documents.
- Modifying existing Word files as part of PDF export.
- Claiming direct arbitrary-folder access on browsers that only support ordinary downloads.
- Changing existing chapter/arc reading order or Word export semantics to accommodate publishing features.
