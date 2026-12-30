# Story Organiser: Documentation

Dec 5, 2026

## Overview

Story Organiser is a private planning app for long fiction. It keeps the structure of your book (files, chapters, arcs, routes, characters, places, events, a calendar) while the prose stays in your Word files.

The main organiser and the standalone School Planner are separate page entry points (`index.html` and `calendar.html`). You open either in a browser or install it from the browser. Project data runs in the browser and, if you sign in, syncs through your own OneDrive. There is no application server in between.

**What it stores**

- Names, headings and word counts read from your Word files.
- Everything you add around them: dates, point of view, characters, locations, tags, summaries, notes, arcs, routes, variants, events, calendar items, cover pictures, the world settings.

**What it never stores**

- Your manuscript text. When the app reads a chapter (Reader, Find repeats, Copy chapter) it holds the text in memory only and forgets it when you close the tab.

**When it writes into your Word files**

Only when you ask. Tools that change an existing Word file include **Write anchors and chapter names to Word**, **Remove Story Manager anchors**, **Add a chapter to Word**, and **Move or copy to another file**. Each saves a backup first. Other actions such as Extract chapters, Chapters export, and whole-arc Word export create a separate file and leave the source document unchanged.

**The main places**

| Place | What it is for |
| --- | --- |
| Documents | Your Word files in reading order, grouped by arc |\n| Research | Notes, outlines and research documents kept outside the main story sequence |
| Arcs | Storylines and sub arcs, with cover, summary, notes |
| Chapters | Every chapter on its own, by story date or reading order; export to Word, PDF or Markdown |
| Timeline | Events and documents in story order |
| Calendar | Dated chapters, calendar items, relationships, colours, world and sky |
| Characters, Locations | Cards linked to the chapters they appear in |

Tools (a menu in Documents) holds Routes, Find repeats, date ordering, Checks, Revision pass, Export, Schedules and whole-folder import. Revision notes can also be attached to an arc or the whole project: arc notes are on the arc card, and project notes are in Settings under This project. The Revision pass includes notes from documents, arcs and the project. The Documents list itself is draggable for file order; the reader's **Order** control handles chapter and arc-page order. Search is `Ctrl/Cmd + K` or `/`.

## Getting started

You can use the app with no account, or sign in with Microsoft so your library follows you across devices.

### Two ways to run it

|  | Local | OneDrive edition |
| --- | --- | --- |
| Where the library lives | In this browser only (`story-organiser-v1`) | In your OneDrive at `Story Organiser/data.json`, shared by every device |
| Reading Word files | You pick the files each time | The app reads your manuscript folder directly |
| Writing into Word | Downloads a changed copy | Writes into the file, with a backup |
| Safety net | Backup to a JSON file by hand | Hourly backups, restore, shrink guard |

OneDrive needs a Microsoft Entra app registration configured as a **Single-page application (SPA)**. Add the exact redirect URI shown by the app for the address where it is hosted. Configure the Application (client) ID in Settings, OneDrive, or in `config.js`. The app requests the delegated `User.Read` and `Files.ReadWrite` permissions. A browser app must not contain a client secret. After registration and configuration, use **Sign in with Microsoft**.

### First steps

1. Create a project from the Projects menu. Everything below belongs to one project.
2. Add your Word files: Tools, Whole folder (OneDrive) or Add documents. Put them in reading order.
3. Open a file and press Read this (or Refresh) so the app reads its headings. Chapters are the headings at the chapter level you set in Settings (default Heading 2).
4. Give chapters a story date, a point of view, characters, locations and an arc.

### Project settings

Settings has a section for the current project:

- **Name** and an optional **OneDrive folder link** (adds an OneDrive button to Documents).
- **Timeline date sorting**: real calendar (understands 12 August 1248, August 1248, 1248, 1248-08-12) or sort numbers for a made-up calendar.
- **Calendar**: Edit calendar opens the months, weeks and leap-year editor.
- **Chapter heading level** and **names for each heading level**.
- **Versions**: your own variants beside Canon and Alternate (for example Draft 1 or Cut).
- **Theme**: 27 themes, including System. The additional styles are Caligari (German Expressionist cinema), Spreadsheet (light grid and workbook styling), Scandal (pale cream-yellow newsprint with bold tabloid headlines), and Dating Sim (lavender gingham and retro game chrome). Gumball uses a deep-purple starfield.
- **Backup**: export or restore your library as JSON.

### Install it as an app

On a phone, open the site in Chrome and use Install app (or Add to Home screen). It opens full screen with its own icon. The service worker caches the main organiser shell and its local dependencies. The standalone planner page is not currently included in that shell cache, and the offline fallback points to `index.html`; do not rely on offline launch of `calendar.html` until this is addressed. Sign-in and OneDrive requests are never saved. On narrow screens the bottom navigation is icon-only; each icon keeps its accessible name and tooltip.

## Documents

A document is one Word file. The Documents list is your book in reading order, and its numbers are reading positions.

### The document card

| Field | What it does |
| --- | --- |
| Kind | Draft, Outline, Notes, Research, Front matter or Back matter. Outline, Notes and Research sit outside the reading order by default |
| Variant | Canon, Alternate, or one of your own versions |
| Route | Which branch of the story the file belongs to |
| Replaces | Marks this file as a rewrite of another one. With one route selected, the replacement is shown and the original is hidden. With all routes shown, both appear |
| Include in reading order and timeline | Overrides the kind. Turn it off for anything that is not part of the story |
| Arc, status, tags, POV, characters, locations | File-level details. Chapters inside the file can override the arc and carry their own details |

### The list

- **Reading order.** Drag the grip, or use the arrow keys on the focused grip, to reorder. `[` and `]` move the selection to the previous or next document.
- **Grouped by arc.** Each arc appears once, with its sub arcs as `Year 1 › Investigation`. A file shows under its own arc and again, as a read-only row, under every arc that one of its chapters is assigned to. Files with no arc come last.
- **Outside the reading order.** Notes, outlines and anything switched off sit in their own group at the bottom.
- **Order by date.** One button rearranges every chapter by story date. Undated ones go last in their current order. You are asked first and it can be undone.
- **Filters.** Variant (Canon by default, then Alternate, your versions, All variants, Trash), status, arc, tag, kind, and search. Filtering by a parent arc includes its sub arcs.
- **Route buttons.** Shown when the project has more than one route. They filter the list, and All is the default. See Arcs, routes and variants.
- **Find repeats.** Lists chapters with the same name, and, if you press Compare the text, chapters whose text is identical or very similar (chapters of 25 words or more).

### Removing documents

- **Trash.** Moves a document to the Trash view. Restore brings it back; Delete permanently removes it. Undo works straight after.
- **A Deleted folder in OneDrive.** A Word file inside any folder in your manuscript folder whose name contains Deleted or Trash counts as deleted. The app trashes its document and sync does not bring it back. Move the file back out and the document returns.
- **Permanently deleted files** are remembered so sync skips them. Settings, OneDrive lists them with Allow again.
- **New files picker.** When sync finds Word files that are not in the organiser, it asks which to add. Unticked ones are remembered and left alone.

## Word anchors

In a document's Word file controls, **Remove Story Manager anchors** removes the invisible bookmarks Story Manager has written into the Word file. It removes only Story Manager bookmarks, not unrelated Word bookmarks. Visible chapter headings and date subtitle lines are left in place.

This operation changes the Word file only. It does **not** delete or reset anything in Story Manager: chapter records and IDs, story dates, reading order, notes, arc assignments, character/location links and other metadata remain saved. OneDrive makes a backup before replacing the file; in local mode, the app downloads a cleaned copy for you to replace manually. Once removed, the organiser can no longer use those bookmarks to identify renamed or moved headings, so it will fall back to matching heading names and their occurrence.

## Chapters

Chapters are the headings inside your Word files at the chapter level you chose in Settings (default Heading 2). Use real Heading styles in Word so the app can read them.

### What a chapter carries

- Story date, point of view, characters, locations, tags and a summary.
- An arc, which can differ from the file's arc.
- A variant (Canon, Alternate or your own).
- Notes with a status of Open, In progress or Done.

Open a file in Documents and expand a chapter to edit these. The Chapters view edits the same fields.

### Keeping headings in step with Word

- **Read this / Refresh** reads the file again and updates headings and word counts. Only heading text and counts are saved, never prose.
- Each heading is matched by its Word bookmark, or failing that by level, title and position. A heading you renamed in Word shows as not found.
- **Move the info** lets you pick the heading a renamed chapter now corresponds to. Dates, POV, characters, locations, tags, summary and notes are carried over.
- **Write anchors and chapter names to Word** (see Word and OneDrive) adds invisible bookmarks so renames are tracked from then on.

### The Chapters view

Every chapter on its own row, with the same fields as Documents.

- **Story date** orders chapters by their date; undated chapters follow their file. Chapters sharing a date have their own tie-break order. Use the up/down controls beside a chapter to move it earlier or later within that day. This does not change its story date or the manual reading sequence.
- **Reading order** follows your book and can be dragged. Dragging here changes the overall manual sequence.
- **Auto order by date** (Chapters toolbar) resets the reading order for every in-order story item in the project using its story date, across all routes and variants regardless of the current filters. Trashed and out-of-order material is excluded. Undated items go last; items on the same date keep their existing relative order.\n- When the chapter list is sorted by story date, use the up/down controls on the chapter row to change its position among chapters on that same date. The same controls are available in the arc's date-sorted chapter view. They do not change story dates or reorder chapters outside the current document or arc.
- **From and To** limit the list to a date range. Try a year, a month and year, or a full date.
- **Arc and Route** dropdowns show only the chapters of one arc (sub arcs included) or one route (plus the main story it branches from). Clear filters resets everything. Dragging is off while a filter is active.
- **Unused titles.** Keep possible chapter names at the bottom of the view. Use **Copy names** to copy them to the clipboard, or **Download .txt** to save them as a plain-text list with one name per line. These names are not chapters and do not enter the reading order.
- **Export to Word.** Tick chapters and export them, in story-date order, to one new Word file saved next to your files. You get headings and text only, with an option to put the story date above each chapter. The originals are not changed.

### Arc pages and whole-arc exports

An arc can contain pages as well as chapters. Add an arc title/front-matter page, insert passage text into a page, or add an illustrated page. Pages belong to the arc and appear in its reading sequence, either before its first chapter or after its final chapter. Illustrations can be selected from the configured OneDrive images folder; the app stores the image reference rather than manuscript prose.

From an arc, choose **Export arc…** to select the exact chapters and arc pages to include. The same selection is available in Word, PDF and Markdown. You can select all or none, change between document order and story-date order, and optionally include notes in the Word or Markdown output. Word creates a new document; PDF offers a preview, Unicode font embedding and physical-page selection; Markdown writes the selected content to the connected GitHub repository under `arcs/`, updating the matching arc file for versioned diffs. The source chapters and files are not changed unless you explicitly choose to mark the selected chapters as extracted in the Word export.

### Other ways to work with chapters

| Tool | What it does |
| --- | --- |
| Chapter order | Your own reading order across files. Chapters from different files can be mixed. Move a chapter anywhere; the document list follows |
| Reading path | Follow one route in order |
| Extract chapters | Copies chosen chapters (heading and text) into a new Word file. Formatting is not kept |
| Checks | Scenes in reading order whose dates or point of view do not add up. Ignore the ones you meant |
| Revision pass | Every open note, in reading order |
| Find repeats | Same names and same or similar text |

## Word and OneDrive

The app reads your Word files to learn their headings and word counts. It changes them only through the tools below, and only when you press the button.

### Reading and syncing

- **Manuscript folder.** Choose it once (Settings, OneDrive). The app scans it, including subfolders, and links each file by its OneDrive id, so renaming or moving a file does not break the link. The working folder named `sefeito` is excluded completely, including its contents. Folder-name matching is case-insensitive.
- **Syncing.** While you work, the app checks the folder. Files that changed are read again; files it does not know are offered in the New files picker; files in a Deleted or Trash folder are recognised as deleted rather than offered as new documents. The `sefeito` folder is not scanned and cannot affect document status.
- **What the app sees.** The Settings, OneDrive scan shows what is new, renamed, changed, missing, skipped or up to date, with a button to add and refresh.
- **Portraits folder.** Images named after a character (for example `Danielle Stewart.jpg`) become that character's portrait. An image named after an arc becomes the arc's cover.

### Tools that write into Word

Each of these saves a copy of the file first in a hidden `.so-backups` folder next to it, and writes nothing if the file changed in OneDrive meanwhile. Close the file in Word first. Without a OneDrive link, they produce a changed copy in your downloads instead.

| Tool | Where | What it does |
| --- | --- | --- |
| Write anchors and chapter names to Word | Document card | Hidden bookmarks on chapter headings, the story date as a Subtitle line under each heading, and optionally renaming Word headings to match the app |
| Add a chapter to Word | Document card | Inserts plain text into the file at the end or after a chapter. Paste text, or copy a chapter from another document. Italics, images and footnotes are not carried over |
| Move or copy to another file | Chapter row | Sends a chapter, with its formatting, into another OneDrive file at a chosen position. Copy keeps it in the original; Move removes it once it is safely in the other file. The chapter's arc, date, point of view, characters, locations and tags go with it. It stops if the chapter has images, footnotes or comments |

### Tools that create a new file

- **Extract chapters** copies the heading and text of ticked chapters into a new Word file next to the original. Formatting is not kept, and the original is not changed. The source then shows a warning that the text is still in it, so you can delete it there and read the headings again.
- **Export to Word** (Chapters view) writes the ticked chapters, in story-date order, to one new file.

### If something goes wrong

| Message | Meaning |
| --- | --- |
| File changed in OneDrive meanwhile | Someone or something saved the file while the app was working. Nothing was written. Try again |
| Word has the file open | OneDrive would not let the app write. Close it in Word |
| Could not find the chapter or position | The file no longer matches the app. Refresh the document, then retry |

The backup copy of any file the app changed sits in `.so-backups` beside it.

## Arcs, sub arcs, routes and variants

Four separate ideas that are easy to mix up. Arcs say what a chapter is about. Variants say how official it is. Routes say which branch of the story it belongs to. Replaces says which document it stands in for.

### Arcs and sub arcs

- **Arc.** A named storyline or period (Year 1, The Investigation). Each has a colour, a summary, notes and an optional cover picture.
- **Sub arc.** An arc inside another arc. Make one with **Add a sub arc** on the parent, or set **Part of** on any arc. Year 1 can hold Investigation 1 and Investigation 2, and so on to any depth.
- **Where arcs are set.** On a whole document, which then groups under that arc in the Documents view, and on single chapters. A document can show under several arcs when its chapters belong to different ones.
- **Cover and summary.** Open the arc to add a picture and a summary. Covers are kept inside the app's data (resized to be small). **Save to portraits folder** puts a copy in OneDrive, and **Download** gives you the file. A picture named after the arc in the portraits folder is picked up automatically.
- **Arcs or events?** Use sub arcs for containment (this belongs inside that). Use events and tags for threads that cut across arcs, such as Investigation 1, 2 and 3 scattered through several years.

### Variants

A document's **Variant** says its status in your story.

| Variant | Meaning |
| --- | --- |
| Canon | The real version of events. Shown by default, whatever its route |
| Alternate | A what-if, draft or discarded version. Hidden until you ask for it |
| Custom | Any variant name you type, for your own categories |

The old AU variant no longer exists; it was the same as Alternate and was converted.

### Routes

A route is a branch of the story, for when canon splits and you have not chosen which branch wins.

- **Route.** Give documents a route (Route 1, Route 2). Documents with no route are shared trunk and appear on every route.
- **Filter, not gatekeeper.** Routes are only a filter. All routes is the default, so nothing disappears just because the story forks. Pick one or more routes to see those branches plus the trunk.
- **Where it applies.** The Documents, Chapters, Timeline and Reader views use the route filter.
- **Two branches, no canon.** If both branches are still undecided, leave both as Canon on their own routes. Both show under All routes, and you can look at one at a time. When you choose, set the loser to Alternate.

### Replaces

**Replaces** (on a document) names another document this one is a rewrite or substitute for. Use it for a second draft of a chapter set or a branch that takes over from a point. The replaced document stays in the app but is left out of the reading order and timeline, so you do not count the same events twice. It is separate from variant and route, and optional.

**Include in reading order and timeline** is a simple switch. Untick it for notes, outlines or anything that is not part of the story proper. Such documents go to the bottom of the Documents view.

## Characters, locations, events and the timeline

These hold the facts of your story. Chapters link to them, and the timeline is built from the links.

### Characters

- **Profile.** Name, portrait, aliases, notes and any fields you add. The old student/instructor Mode field is no longer part of the character form.
- **Primary and secondary.** Characters are Primary by default. Use the control in a character profile to mark a character Secondary. Secondary characters appear in a smaller, subdued group at the bottom of the Characters list. Existing characters stay Primary until changed.
- **Family tree.** Use the Family tree control in the Characters view to switch from the list to a generation view. It reads family links from each character's existing Relationships section; it does not create a separate family database. When a character and a recorded spouse share recorded children, those children are grouped beneath the couple and connected from a shared centre branch, rather than drawing separate crossing lines from each parent.
  When the tree view is open, **Export .txt** downloads a plain-text family tree. From **All characters**, it includes every character and their recorded parents, partners, siblings and children; siblings inferred from shared recorded parents are included. With a character selected, the export is limited to that character's direct family connections. Exporting is read-only and does not change character records.
- **Family relationship labels.** Enter labels such as `mother`, `father`, `parent`, `child`, `son`, `daughter`, `sibling`, `brother`, `sister`, `partner`, `spouse`, `husband` or `wife`. Parent/child labels place characters into generations; sibling and partner links appear in a separate list. Other labels remain ordinary relationships. Labels can be edited directly in either character's Relationships section; save the changed label without deleting and recreating the link.
- **Chapter links.** Tick characters on a chapter to say who appears. Each character page then lists their chapters in story order.
- **Point of view.** A chapter can also name its POV character, so you can see whose eyes carry each stretch.

### Locations

Same idea as characters: a name, notes and a picture, plus the chapters set there. A location can sit inside another (a room in a house in a town).

### Events and tags

An event is a thread or happening that you link chapters to, for example the Investigation 1, 2 and 3 threads. Chapters from any arc or file can share one. Use events for things that cut across arcs, and sub arcs for things that sit inside them.

### Timeline

- **Order.** Chapters sort by story date. Chapters with no date keep their place in the reading order, beside their neighbours.
- **Order by date.** In the Documents view, this button re-sorts everything by story date in one go. Undo brings the old order back.
- **Filters.** The route filter and variant choice apply here as well. Documents switched out of the reading order and timeline are skipped.
- **Story dates.** Dates follow your calendar (see the next section). The date can be set on a chapter, and the app can fill dates from headings if they hold one.

### Finding repeats

**Find repeats** (Documents Tools menu) first groups matching titles. Its optional **Compare the text** action reads linked Word files and compares chapter text using overlapping five-word phrases. It includes chapters with at least 25 words and reports unreadable files as skipped. This is a real text comparison, not a title or word-count estimate; the prose is read for the comparison and is not saved in project data.

## Calendar

The calendar turns story dates into something you can see. It works for a real-world calendar or one you invent, and nothing about any particular world is built in.

### Custom calendars

- **Months, weeks and days.** Define your own month names and lengths, days per week, and which days are work or rest days.
- **Years.** Story years must have three or four digits (100 to 9999). Years below 100 are not accepted.
- **Eras and numbering.** Name the era and choose the start year.
- **Day length.** The hours in a day can differ from 24.

### Items and relationships

- **Items.** Put chapters, events, birthdays or anything else on a day. Click a day to add or open one.
- **Relationships.** Link items to characters and locations, and the links show on both sides.
- **Ages.** Birth dates give each character's age on any day you view.
- **Linked birthdays.** A character's Birthday field and their yearly birthday calendar item stay synchronised in both directions. Editing either side updates the same item. Clearing the profile date removes its linked calendar item; deleting the calendar item clears the profile date. Reassigning a linked birthday to another character clears the old profile and updates the new one. Duplicate generated links are consolidated.

### Painting days

Pick a colour in the paint bar and click days, or drag across several, to colour them however you like, for any reason or none. Colours are saved with your project and shown inline, so they show up in every theme. Choose the eraser to clear them.

### World and sky

A generic system for the physical world of your story. Open **World and sky** and add only what your world has.

| Part | What it holds |
| --- | --- |
| Day | Hours per day, and names for parts of the day (dawn, dusk, your own terms) |
| Bodies | Suns, moons, stars or anything that crosses the sky |
| Cycles | A repeating cycle of any length, with named phases, for example a moon with eight phases, or a ten year cycle with two states |
| Terms | Your own vocabulary (types of light, names for hours) |
| Seasons | Named seasons with start dates, which can follow a cycle |
| Festivals | Named days that repeat yearly, with optional nicknames |

The calendar day then shows the phases, season and festivals that apply, and the month header shows the season. Leave it empty and nothing extra appears.

### School terms and character timetables

Open **School terms** to define school years, terms, breaks and rest days. A term can belong to a named school, so overlapping terms from different schools remain independent. When editing a term, select any saved timetable under the relevant character. The timetable stays on the character; the term stores only a reference, so you do not need to import it again.

Click a calendar day to see the active school terms and the linked character timetables for that weekday. The daily view shows each character's classes inline, including the discipline and time. A timetable is shown only on teaching days: breaks and rest days do not display ordinary classes. If two schools overlap, their linked timetables are both included, while the same character timetable is not duplicated.

The main Calendar and standalone School Planner use the same term and timetable data. The standalone build (`calendar.html`) includes term schedule linking and daily timetable details, but omits the Documents list and World and sky section. Its offline shell behaviour is not equivalent to the main organiser: see the install/offline note above.

### Installing as an app

Both builds can be installed as a web app from the browser menu (Install or Add to Home Screen). They work as normal pages in the browser; the install gives an icon and a window of their own. There is no Android APK. On narrow screens, the main organiser's bottom navigation uses centred, icon-only controls with accessible labels.

## Reader, data safety, backups and export

### Reader

Open any chapter to read it inside the app. Prose is read from your Word file on demand and is never stored by the app.

- **Copy chapter.** Copies the whole chapter text to the clipboard.
- **Open file.** Opens the Word file in OneDrive.
- **Navigation.** Move to the previous or next chapter in reading order. The route filter applies.

### Where your data lives

- **Project data.** Structure only (documents, headings, arcs, characters, dates, notes, colours, covers). It is saved as `data.json` in the `Story Organiser` folder in OneDrive, or in the browser if you are not signed in.
- **Your prose.** Stays in your Word files. The app keeps no copy.
- **Conflicts.** The app checks the file's version before each save. If it changed elsewhere, it stops and asks instead of overwriting.

### Backups

- **Automatic.** Backups of the project data go to `Story Organiser/backups`.
- **Before Word writes.** A copy of each Word file is kept in a hidden `.so-backups` folder beside it before the app changes it.
- **Undo.** Most edits can be undone from the toast that appears after them.

### Restore

Open Settings, Backups, pick a backup by date and restore it. The current state is backed up first, so a restore can itself be reversed.

### Import and export

| Action | Result |
| --- | --- |
| Export project | A JSON file with all structure data |
| Import project | Loads a JSON file. Choose to replace everything or merge |
| Export to Word | Chosen chapters in story-date order, as a new .docx |
| Whole-arc Word export | An arc's title/front-matter pages, passages, illustrated pages and chapters in reading order |
| Arc Markdown export | Writes or updates the arc Markdown file under `arcs/` in the connected GitHub repository |
| Download cover | An arc picture as an image file |

### Settings note

Word files are read when you refresh headings. The app only writes to an existing Word file when you explicitly run one of the documented Word actions; each action explains what it changes and creates a backup first.

## Limits, troubleshooting and glossary

### Known limits

- **Word only.** The app reads .docx files. Other formats are not read.
- **Add a chapter** inserts plain text. Italics, images and footnotes are not carried over. **Extract** to a new file also drops formatting.
- **Move or copy** keeps formatting but stops on chapters with images, footnotes or comments.
- **Calendar years** must be 100 or above.
- **No APK.** Install as a web app instead.
- **Not yet proven on your real OneDrive and Word.** Tested against stand-ins only: the Deleted folder fix, arc cover upload, Move or copy, and Add a chapter. If one misbehaves, note the exact message and folder name and report it.

### Troubleshooting

| Problem | Try this |
| --- | --- |
| Deleted files come back | Check the folder is named Deleted or Trash and report its exact name if they persist |
| A write was refused | Close the file in Word and retry |
| Headings out of date | Refresh the document, or run the OneDrive scan |
| Colours or covers not showing | Reload the page; covers must be http, https or app-stored images |
| App out of date after an update | Reload twice, since the installed web app caches pages briefly |
| Something broke | Restore the last backup (Settings, Backups) |

### Glossary

| Term | Meaning |
| --- | --- |
| Arc | A named storyline or period, with optional sub arcs |
| Sub arc | An arc inside another arc |
| Canon | The real version of events |
| Alternate | A what-if or discarded version |
| Route | A branch of the story, used as a filter |
| Replaces | Marks a document as standing in for another |
| Anchor | A hidden bookmark on a Word heading that lets the app find the chapter |
| Event | A thread chapters are linked to across arcs |
| Story date | The date within your world, not the real one |
| World and sky | Optional description of days, bodies, cycles, seasons and festivals |


### Document editor refinements
- Chapter end dates use the calendar picker in both date modes. Duration and end date stay synchronised, and invalid or earlier end dates clear the calculated duration.
- Characters and locations are added at file level from the **Whole file** section. The separate bulk action that also copied them into every chapter has been removed; chapter-specific assignments remain available inside each chapter.
- Nicknames are shown without surrounding quotation marks in character references.
- The document card keeps heading refresh, **Write anchors and chapter names to Word**, **Extract chapters**, and **Add chapter** directly accessible. The Word-writing dialog lets you choose bookmarks, story-date subtitles, and whether to update Word heading names.


### Repairing missing POV characters

Continuity Checks now flags a POV reference whose character record no longer exists. Use **Create character** on that warning to enter the character's name. The organiser creates the character, replaces the stale POV reference in documents and chapter headings, and adds the new character to the affected scene character lists. Existing POV warnings for characters who are already in the character list still offer **Add to scene**.


## Settings and Tools

**Settings** holds choices that configure how the project behaves or connects to other services. This includes the theme, project name and OneDrive folder link, date-sorting mode and calendar, Word heading structure, custom versions, portrait display, GitHub and OneDrive connections, sync preferences, and project-wide notes. Project deletion remains in Settings.

**Tools** holds actions performed on the project's content:

| Group | Actions |
| --- | --- |
| Create | Blank document |
| Import | Whole folder of Word files, Markdown files from the connected GitHub repository, restore a backup or import characters/calendar/world |
| Planning | Character schedules and timetables |
| Order | Routes and order chapters by story date |
| Review | Add and manage document revision notes, find repeats, continuity checks, revision pass |
| Export | Document export, Hollow-format character export, project backup, full backup, calendar and world export |
| Housekeeping | Trash all documents and restore the most recent bulk clear |

The same actions are used as before; this is an organisational change, not a change to how imports, exports, backups or restores work. Project-wide notes stay in Settings with the project, and arc notes stay with their arcs. Document revision notes are managed in Tools → Review → Revision (add notes).

## Document revision notes

Document-level revision notes are managed from **Documents → Tools → Review → Revision (add notes)**. Choose a document, select Revision, Continuity or Ideas, and add notes there. Existing notes can be edited, marked in progress or done, and deleted from the same tool. These notes also appear in the **Revision pass**, which remains the place to work through outstanding notes in reading order. The Reader displays relevant notes alongside the chapter as read-only context; adding, editing and changing their status happens in the Tools manager. Document-level notes are no longer shown in the document details panel; project-wide and arc notes remain with their respective project and arc details.


### Opening original Word files from arcs and Reader
- Each arc shows **Open in Word** when at least one document assigned to that arc has a saved Word link.
- If exactly one linked document is available, the button opens that original file directly. If several are available, it opens a picker listing the linked files in document order.
- **Export whole arc to Word** remains separate: it creates a combined export rather than opening an original source file.
- Reader has an **Open in Word** action in its toolbar for the source document currently being read. Arc title, passage and illustration pages do not show this action because they are not source Word files.


## Character ages
- Character list cards and family-tree nodes can show an age when a birth year is known.
- The reference year is the year on the last dated chapter in the main reading order. Chapters without a usable story date are skipped; manual sort numbers are never mistaken for calendar years.
- Birth-year sources are checked in this order: the character's **Birth year** field, the year in the character's **Birthday** date, then the **Born in year** value (`y0`) on a linked birthday calendar item. A birthday containing only a day and month does not imply a birth year.
- For deceased characters, the card shows the recorded **Age at death**, or calculates it from **Death year** and the known birth year. It does not keep ageing a dead character as the story progresses.
- If either the reference year or a usable birth year is unavailable, no age is shown. No character data is rewritten to calculate ages.


## Character list ordering and main characters
- The regular character list sorts names alphabetically, case-insensitively, with numeric-aware ordering. Main characters are promoted above the other entries; secondary characters remain in their separate section unless marked as a main character.
- The **Main character** checkbox is in the character Identity section. It is independent of the existing Primary/Secondary classification. Checking it promotes that character to the top group without changing their Primary/Secondary status. If several characters are marked, they appear together at the top in alphabetical order.
- Ages in the regular list use a fixed right-aligned column. Names with a nickname enclosed in straight or curly quotation marks display the nickname without those surrounding quotation marks; the stored name is not rewritten.
