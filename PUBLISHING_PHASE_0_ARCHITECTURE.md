# EPUB and PDF publishing: Phase 0 architecture review

**Status:** Scope corrected. OneDrive EPUB discovery/registration and the initial integrated reader implementation are committed. Live browser verification and PDF export remain outstanding.

## 1. Corrected product model
The earlier Phase 0 draft incorrectly proposed a separate local EPUB library with imported binaries stored in IndexedDB. That design is superseded.

An EPUB is a source document in Story Manager, just like a DOCX for organisation purposes, but it is read-only:
- Its source file remains in the user's OneDrive folder.
- Its record belongs in the existing documents collection and uses existing project metadata and relationships.
- Story Manager can edit its own metadata, but never edits the EPUB binary.
- The reader fetches source bytes from OneDrive on demand and displays the book in-app.
- There is no separate EPUB import library and no persistent local copy of the EPUB binary.

The OneDrive item ID and drive ID are the source identity. Filename alone is insufficient because different folders can contain files with the same name.

## 2. Existing integration points

### OneDrive
- MSAL and Graph helpers are defined in the OneDrive section of index.html.
- odFilesList() and odFilesModal() implement the in-app folder browser.
- odScan() recursively discovers files under the configured OneDrive folder.
- odCheck(), odSyncNow() and odSyncGo() report new/changed/missing sources and register selected documents.
- Current filters only recognise .docx; EPUB support must be added deliberately to each relevant path, including reports and matching logic.

### Document metadata and actions
- Existing document records are created with newDoc() and stored in the documents collection.
- docCard() and docRow() render document information and actions.
- Existing metadata covers project organisation, arc, route, variant, status, tags, notes and character/location/event relationships.
- DOCX-only operations include heading refresh, Word anchor writing, chapter extraction and Word write-back. These must not appear for EPUB records.

### Reading and ordering
- rdItemsBase() builds the saved reader sequence and rdAttachPages() places arc title, passage and illustrated pages.
- rdItems() applies optional story-date ordering.
- renderReader() currently expects Word paragraphs or an arc page. EPUB needs a reader adapter that loads the OneDrive EPUB and uses its own navigation/spine model without inventing Word heading metadata.

### Exports
- Existing Word and Markdown export flows must remain unchanged.
- The existing PDF path uses a print window and browser print dialog. It does not provide the required PDF preview, post-render physical page selection or deterministic final page assembly.
- A new PDF path should reuse established content-selection and reading-order semantics, while allowing both DOCX-derived content and EPUB-derived content.
- Arc title pages, passages and illustrations are already part of the reader sequence and must remain in their existing positions.

## 3. Data boundaries
- EPUB binaries remain in OneDrive. Fetch bytes only when reading or exporting.
- Store only the OneDrive source reference and normal Story Manager metadata in the document record.
- Do not store EPUB binary data or extracted full prose in project state, IndexedDB, localStorage, OneDrive project data, GitHub export or project backups.
- Do not add a source write-back path for EPUB.
- Generated PDF content is assembled in the browser and is not uploaded automatically.
- Local folder saving is for generated output only; normal browser download is the fallback where directory picker support is absent.

## 4. Dependency review

### EPUB.js
- Pinned candidate: EPUB.js v0.3.88, BSD-2-Clause.
- Reuse existing JSZip 3.10.2, loaded before EPUB.js.
- Vendor the exact release bundle under vendor/; no runtime CDN.
- Keep scripted content disabled and isolate untrusted EPUB content.
- The upstream prebuilt release artifact still needs to be added and verified locally before reader integration can be tested offline.

### PDF
- Pinned bundle: jsPDF 4.2.1, MIT, already committed under vendor/jspdf.umd.min.js.
- Its page deletion API supports removing unselected physical pages after rendering.
- Keep manuscript prose as PDF text, not screenshots.
- Embed a locally bundled Unicode-capable font before production export.
- The existing browser-print flow is not sufficient for the agreed two-stage selection.

## 5. Existing prototype status
- publishing-core.js contains page-range parsing/formatting and capability detection.
- tests/publishing-core.test.js covers page ranges and existing reader-sequence hooks.
- tests/publishing-pdf-prototype.html demonstrates jsPDF page removal in a browser.
- The prototype is isolated and is not a production feature.
- The previous IndexedDB books/progress/settings database contract is obsolete and must not be used for EPUB binaries.

## 6. First integration slice now committed
- OneDrive recursive folder scanning and the manual OneDrive file browser accept .epub alongside .docx.
- Selected EPUBs are registered through the existing import flow as normal document records, with sourceType='epub' and the OneDrive item/drive identity.
- EPUB records retain the existing document metadata and relationships. Word heading parsing and fuzzy heading matching are bypassed.
- The document detail view hides Word export, Word open, Word anchor, chapter extraction and Word heading controls for EPUB sources, and labels the source as read-only.
- Filename rename-following recognises both .docx and .epub.
- Regression tests cover the source classification, OneDrive discovery filters and read-only UI contract. CI is being checked against the latest commit.

## 7. Reader implementation now committed
- EPUB.js is loaded locally after JSZip and included in the service-worker shell cache.
- The existing reader fetches the registered OneDrive source bytes on demand using the stored drive/item identity.
- EPUB.js renders in the existing reader surface with scripted content disabled; EPUB table-of-contents entries, previous/next spine controls and the saved reader text size are exposed. The book/rendition is destroyed on close or source switch.
- EPUB rendition/book resources are destroyed when the reader closes or switches to another source.
- The document detail view now exposes Read for EPUB records while retaining the read-only source boundary.
- Automated source-contract tests cover the reader integration and local cache entry; the publishing regression workflow passed on commit `2a20d3d` (11 checks, including inline application-script syntax). Real OneDrive/browser behaviour is not yet verified.

## 8. Phase 0 and Phase 1 remaining work
1. Verify the EPUB.js release bundle and local script loading.
2. Complete the DOCX-only UI/action audit, including global reader/export paths and all event handlers.
3. Complete OneDrive duplicate matching, renamed/moved file handling and report wording for EPUB records.
4. Implement the OneDrive-backed integrated EPUB reader and TOC/spine navigation.
5. Define a browser test fixture using a disposable OneDrive EPUB and test account.
6. Keep the PDF prototype, but update it to represent the actual export flow and verify it in a real browser.

**Exit criteria:** Architecture, tests and docs consistently describe OneDrive-backed EPUB source documents, read-only reader behaviour and additive two-stage PDF export. No production feature should depend on a separate local EPUB library.
