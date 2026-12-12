# EPUB reading and PDF export plan

**Status:** OneDrive EPUB discovery/registration and the integrated read-only reader implementation are committed. Phase 3 now has a production PDF export flow connected to the reader sequence, OneDrive DOCX/EPUB sources and arc pages. It supports content selection, a user-supplied embedded Unicode TTF, an in-app PDF preview, physical page selection and local download. Live browser verification against real OneDrive manuscripts and images remains outstanding.
**Product rule:** An EPUB is a read-only source document inside the existing Story Manager document system. It is not a separate imported library.

## Product decisions

### EPUB documents in OneDrive
- Discover .epub files through the existing OneDrive folder browser and recursive folder scan, alongside .docx files.
- Register an EPUB as an ordinary Story Manager document record in the existing documents collection. Reuse the existing project, arc, route, variant, status, tags, notes, character/location relationships, ordering and document metadata UI.
- Preserve the OneDrive item identity (drive and item IDs), name, URL, size, modified time and eTag using the same source-file reference pattern as existing OneDrive documents.
- Allow users to edit Story Manager metadata and relationships. Do not offer Word write-back, anchors, chapter extraction, or any action that modifies the EPUB binary.
- Open the source in an integrated read-only EPUB reader. Load EPUB bytes from OneDrive on demand through existing Microsoft Graph authentication and download helpers; do not copy it into a separate local book library or upload a converted copy.
- Bundle EPUB.js locally, reuse existing JSZip, disable scripted content and treat EPUB content as untrusted.
- Use the EPUB navigation document/table of contents for in-book navigation. Keep the Story Manager document record as the metadata/organisation unit; do not fabricate Word heading records or pretend EPUB chapters are editable Word headings.
- A missing, moved, renamed or inaccessible source file must be reported without deleting the user's Story Manager metadata.

### PDF export
PDF is an additional export format, alongside existing Word and Markdown exports. It should use the existing story/arc reading-order model rather than create a parallel ordering system.

Two selection stages are required:
1. **Content selection before rendering:** select chapters/documents and arc title pages, passages and illustrated pages. Support whole-story/whole-arc shortcuts and mixed selections. Preserve current reader sequence, same-date manual order and arc-page placement.
2. **Physical page selection after rendering:** generate a complete PDF preview, show its physical page count, then let the user keep individual pages or ranges (for example 1-8, 12-15). Validate malformed, duplicate, overlapping, descending and out-of-range input. The final PDF must retain selected pages in original order.

- Include readable text, headings, page breaks and available illustrations.
- Support Unicode manuscript text with locally embedded fonts.
- PDF generation and page selection happen in the browser. Do not upload generated PDFs or manuscript text to OneDrive or GitHub.
- Preserve existing DOCX and Markdown export behaviour. Do not replace existing export actions with a PDF-only flow.
- Existing browser print output is not equivalent to the required PDF workflow; add a dedicated PDF export path with content and physical-page selection.

### Local PDF destination
- Offer a normal browser download as the universal fallback.
- Where the browser supports a secure-context directory picker, allow an explicit save to a user-selected local folder.
- Label the destination accurately. Never silently send generated PDFs to OneDrive or GitHub.
- EPUB source files remain in their OneDrive folders; local saving applies to generated exports, not to an alternate EPUB library.

## Existing architecture to extend
- OneDrive authentication and Graph requests: existing MSAL/Graph helpers in index.html.
- OneDrive folder browser: odFilesList(), odFilesModal(), odFilesOpen().
- Recursive folder discovery and sync: odScan(), odCheck(), odSyncNow(), odSyncGo().
- Document records and metadata: existing documents collection, newDoc(), docCard(), docRow() and relationship/tag editors.
- Reader ordering and arc pages: rdItemsBase(), rdAttachPages(), rdItems(), rdSlice(), renderReader().
- Existing DOCX/Markdown export flows remain authoritative for their formats. PDF should reuse their selection/order semantics without changing them.

## Implementation phases

### Phase 0: Corrected architecture and regression baseline
- Replace the superseded device-local EPUB library design with the OneDrive-backed document design.
- Map OneDrive browse/scan/sync, document metadata, reader and export entry points.
- Define EPUB-specific source metadata and read-only action boundaries.
- Add pure extension/type helpers and source-contract tests.
- Keep pinned local EPUB.js and jsPDF dependencies; verify their licences and offline loading before production integration.
**Exit:** Documentation and tests agree on the OneDrive-backed model; no separate EPUB binary library or project-data binary storage remains in the design.

### Phase 1: OneDrive EPUB discovery and document registration

**Progress:** The OneDrive folder browser and recursive scan now include .epub files. Selected OneDrive EPUBs pass through the existing document-registration modal, receive a sourceType marker and OneDrive item reference, and are saved as normal document records. Existing metadata fields remain editable. EPUBs are excluded from Word heading parsing/fuzzy heading matching and the DOCX-only export/heading controls are hidden. Filename rename-following now recognises .epub. Automated source-contract coverage has been added. This is the first slice only: live OneDrive registration, duplicate/rename scenarios and the integrated reader still need implementation and browser verification.
- Include EPUB files in the OneDrive folder browser and recursive scan.
- Register selected EPUBs as ordinary document records with OneDrive source identity and existing metadata fields.
- Support refresh/relink and renamed/moved source handling without offering DOCX-only actions.
- Update counts, labels, empty states and sync reports to distinguish Word and EPUB sources.
**Exit:** EPUBs can be added from OneDrive and managed through the existing document UI; metadata survives reload and sync.

### Phase 2: Integrated read-only EPUB reader
**Implementation progress:** EPUB.js is loaded locally after JSZip and cached by the service worker. The existing reader now fetches the registered OneDrive EPUB on demand, renders it in an isolated EPUB.js rendition with scripted content disabled, exposes EPUB table-of-contents and spine navigation, and destroys the rendition when leaving/closing the book. Browser verification against a real OneDrive EPUB remains outstanding.
- Vendor and load EPUB.js locally after JSZip.
- Fetch EPUB bytes from the registered OneDrive item through Graph.
- Render in the existing reader surface or a dedicated reader pane consistent with its navigation and theme.
- Provide EPUB TOC navigation, previous/next spine navigation, text-size controls and clear loading/error states.
- Disable scripted content and keep the original file untouched.
- Ensure DOCX-only controls are hidden for EPUB documents.
**Exit:** Implementation and automated source-contract checks are in place. Final exit still requires a real OneDrive EPUB browser test covering load, TOC, spine navigation, text size, switching/closing and failure states; no binary upload/write path exists.

### Phase 3: PDF content selection and rendering
**Progress:** The renderer is now loaded in production and connected to document, whole-arc and whole-story export actions. The content-selection modal uses `rdItems()` so reader order and arc-page placement remain authoritative. DOCX and Markdown source text are extracted in memory; EPUB spine text is read from the registered OneDrive source; arc illustrations are fetched from the existing OneDrive illustration references. The user selects a local Unicode `.ttf` file, which is embedded in the generated PDF without being uploaded or stored. The app previews the complete PDF, accepts physical page numbers/ranges, applies the selection and downloads the final PDF locally. Automated source-contract and renderer tests cover the integration; live browser verification against real OneDrive content remains outstanding.
- Add PDF alongside Word and Markdown export actions.
- Reuse existing reader/arc sequence semantics.
- Add content selection for chapters/documents and arc page types.
- Read DOCX and EPUB source text locally in memory from their respective source readers; do not persist extracted manuscript prose.
- Render a complete PDF preview with Unicode font support and illustrations.
**Exit:** Mixed selected content renders in correct order and preview page count is visible.

### Phase 4: Physical page selection and local save
**Progress:** Physical page selection is now integrated after preview. It validates page numbers and ranges, removes unselected pages in descending order, checks the final page count and downloads the result locally. The current production flow uses the browser download path; explicit directory-picker saving remains outstanding.
- Add explicit local-folder saving where supported and ordinary download fallback.
- Keep output outside OneDrive and GitHub unless the user separately chooses an existing export workflow.
**Exit:** Page selection is validated, final page count/order is correct and local destination behaviour is accurately labelled.

### Phase 5: Regression, accessibility and documentation
- Test OneDrive browse/scan/registration, metadata preservation, source rename/move and permission failures.
- Test EPUB TOC, spine navigation, malformed/large EPUBs, script isolation and unsupported content.
- Test PDF content order, arc pages, mixed source types, Unicode, images and physical page ranges.
- Test desktop/mobile layouts, all themes, local save and download fallback.
- Update user and developer documentation to describe only verified behaviour.
**Exit:** Automated checks pass; live OneDrive and browser checks are recorded; docs match shipped behaviour.

## Regression matrix

| Area | Required cases |
| --- | --- |
| OneDrive discovery | EPUB in root, nested folder, shared folder, pagination, mixed DOCX/EPUB |
| Registration | Existing file, duplicate item ID, same filename in different folders, missing metadata |
| Metadata | Edit title, author, tags, status, arc, route, relationships, notes; reload and sync |
| Source lifecycle | Rename, move, delete, permission revoked, changed eTag |
| Reader | TOC, spine navigation, previous/next, font size, malformed EPUB, large EPUB |
| Read-only boundary | No Word write-back, anchor, extraction or source mutation controls |
| Safety | Scripted content disabled; no remote CDN dependency |
| PDF content | Single/multiple docs, whole arc/story, title page, passage, illustration, mixed EPUB/DOCX |
| Ordering | Manual read order, same-date order, date order, arc-page placement |
| Physical pages | Single page, multiple pages, ranges, disjoint ranges, invalid/overlapping/out-of-range input |
| Output | Correct final page count, original order, Unicode text, image handling |
| Destination | Direct local folder where supported; normal download fallback |
| Data boundary | No EPUB binary or generated PDF in project JSON, OneDrive project data or GitHub export |

## Explicit non-goals
- A separate device-local EPUB library or importing EPUB binaries from the user's device as the primary workflow.
- Copying EPUB binaries into IndexedDB, localStorage, project JSON or backups.
- Editing or writing back to EPUB source files.
- Treating EPUB navigation entries as editable Word headings.
- Uploading generated PDFs to OneDrive or GitHub as part of the PDF workflow.
- Changing existing DOCX, Markdown, arc export or reading-order semantics as a side effect.


### EPUB reader pagination correction

The reader now uses EPUB.js continuous scrolling across spine sections (`flow: 'scrolled'`, `manager: 'continuous'`) with a dedicated scrollable viewport. This addresses books where the reader appeared to stop after the first visible page of each section. The navigation controls and table of contents remain available. Verify against multi-page EPUBs in the live OneDrive browser session because the automated checks validate integration contracts, not actual EPUB rendering in a browser.
