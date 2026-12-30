# Story Organiser

A browser-based organiser for long fiction. It manages your story structure while your manuscript prose stays in your Word files.

## What it does

- Organises Word documents and their chapters, with project-specific reading order and story-date order.
- Tracks arcs, nested sub-arcs, routes, variants, characters, locations, events, tags, notes and timelines.
- Builds arc reading sequences with title/front-matter pages, passages and illustrated pages.
- Exports chapter selections and whole arcs to Word, PDF and Markdown. Arc exports use one shared chapter/page selection across all three formats; Markdown is written to the connected GitHub repository under `arcs/`, preserving the existing versioned export workflow.
- Reads and updates .docx headings and chapter metadata. It writes into existing Word files only when you explicitly use a write tool; it creates a backup first.
- Supports real or custom calendars, character relationships, birthdays, world/sky details and a separate school-planner view.
- Offers local browser storage or OneDrive-backed project data, with backups, restore and undo.

## Run it

This is a static site. For local testing, serve the repository over HTTP:

```sh
python3 -m http.server 8080
```

Then open http://localhost:8080/.

For OneDrive sign-in, register a Microsoft Entra single-page application and configure its client ID in Settings or `config.js`. The app uses Microsoft Graph delegated permissions for profile and file access. See [Story Organiser Documentation](Story%20Organiser%20Documentation.md) for setup and workflow details. Never put a client secret in this browser app.

## Chapters and ordering

The Chapters view can be sorted by story date or reading order. In Story date mode, use the up/down controls beside chapters sharing a date to change their order within that day. This date tie-break order is separate from the manual reading sequence. In Reading order mode, drag a chapter grip or use its arrow keys to change the overall sequence. **Auto order by date** resets the project-wide reading sequence from chapter dates across all routes and variants, with undated items last and existing order preserved for ties.

On narrow screens, the bottom navigation is intentionally icon-only. Each icon retains an accessible name and tooltip.

## Characters and family relationships

Characters are Primary by default. In a character profile, use the Primary/Secondary control to move a character between tiers. Secondary characters appear in a smaller, subdued group at the bottom of the Characters list; existing characters remain Primary unless explicitly changed.

The Characters view includes a Family tree visualiser. Parent-child links are stored in a dedicated directional `familyEdges` collection, separate from ordinary social relationships. Add or remove them in a character profile's **Family relationships** section, choosing parent type and role. Siblings are inferred from shared recorded parents; partner and explicit sibling links remain in the social relationship collection. Legacy `rels` entries labelled as parent/child are migrated conservatively to edges with an unknown parent type, while the original records remain intact. The focused family view expands sideways through sibling branches, so a generation can include siblings, aunts/uncles and cousins rather than only the selected character's immediate family. Each generation is aligned on its own horizontal row. A heart (♥) marks a character with a recorded spouse or partner relationship; the connecting line is also highlighted. Select a character in the visualiser to open their profile. See [Family relationship model](docs/FAMILY_RELATIONSHIPS.md) for the data shape and interchange behaviour. The same Hollow-compatible character/family export can be merged into Currents V05 using its separate **Story** import action; that path adds characters and representable family links without replacing the rest of the world. Currents master exports can be imported into Story through Tools → Import → Restore backup; supported character fields, parent-child edges and social relationship records are read, and unrelated world data is ignored. Selecting a character automatically selects their direct social counterparts and imports those connections, without recursively importing the counterparts' wider networks. Currents IDs are retained for future matching. Ambiguous duplicate names are not selected automatically.

## Tests

Run the regression suites from the repository root:

```sh
node tests/calendar-regression.test.js
node tests/story-workflows.test.js
node tests/family-relationships.test.js
```

The suites cover calendar logic and core story workflows. They do not perform live Microsoft OneDrive or GitHub network operations, Word editing, or visual browser/device checks.

## Project maintenance

- [Developer guide](DEVELOPER_GUIDE.md)
- [Release checklist](RELEASE_CHECKLIST.md)
- [Audit plan and phase reports](PLAN_OF_ACTION.md)


### EPUB and PDF document imports

The document importer accepts `.docx`, `.epub` and `.pdf` files from the device and OneDrive. EPUB imports read the table of contents and estimate word count; PDF imports extract page count and word count. EPUB and PDF originals are stored in this browser's IndexedDB and can be opened in the reader. These files are not uploaded to OneDrive and are not included in JSON backups, so re-import them on another browser or device. PDF text extraction uses PDF.js from cdnjs and requires network access during import.


### EPUB and PDF document imports

The document importer accepts `.docx`, `.epub` and `.pdf` files from the device and OneDrive. EPUB imports read the table of contents and estimate word count; PDF imports extract page count and word count. EPUB and PDF originals are stored in this browser's IndexedDB and can be opened in the reader. These files are not uploaded to OneDrive and are not included in JSON backups, so re-import them on another browser or device. PDF text extraction uses PDF.js from cdnjs and requires network access during import.
