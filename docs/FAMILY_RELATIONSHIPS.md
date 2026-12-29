# Story Organiser family relationships

## Canonical model

Story Organiser stores parentage in a project-scoped `familyEdges` collection. Each record is directional:

```js
{
  id,
  pid,
  parentId,
  childId,
  parentType,  // biological, adoptive/legal, step/social, foster/social, unknown
  parentRole,  // mother, father, parent
  startYear,
  endYear,
  status,      // ongoing or ended
  notes,
  source
}
```

The parent and child are never inferred from array position. Siblings are derived from shared recorded parents; an explicit sibling label remains a social relationship record for compatibility.

## Separation from the social graph

Character `rels` remains the general social relationship collection. Friendship, rivalry, romance, professional relationships and other non-parentage links stay there. Parent-child links are read from `familyEdges` by the family-tree renderer and family export.

Legacy `rels` entries whose labels clearly describe a parent or child are migrated to directional edges on load. The migration is idempotent and conservative: legacy records do not contain enough information to invent a biological/adoptive classification, so the migrated edge uses `parentType: 'unknown'`. The original `rels` record is retained during the compatibility period.

## Editing and lifecycle

Open a character profile and use **Family relationships** to add or remove a parent-child edge. The editor records parent type and role. Deleting a character removes every incident family edge. Full project and all-project JSON backups include the collection; undo snapshots include it as well.

## Hollow Manager exchange

Story can import one or multiple individual Hollow character JSON records. It matches by the saved Hollow source ID first, then by a unique exact name; ambiguous names are left unchecked. Legacy `parentIds` on imported child records are converted into directional Story family edges with `parentType: 'unknown'`, and only fields actually present in the source are merged into existing characters. This preserves Story-only fields and the other source IDs.

Hollow Manager now recognises Story's `hollow-blades` export as a character/family transfer and routes it through a dedicated additive preview, not the full-dataset restore flow. Selected characters are matched by Hollow ID, saved Story ID, then unique exact name. Source IDs are retained in `externalIds.story`, and family edges are imported only when both endpoint characters were selected and resolved. Hollow-only domains remain untouched.

The application-level adapter is implemented in both directions. A real browser/data round trip is still required before calling the exchange fully verified.

## Currents V05 exchange

Story can import a native Currents master export (`type: "master"`) through **Tools → Import → Restore backup or import data**. It reads only `data.characters` and `data.parentChildEdges`; unrelated simulation and world-management collections are ignored. Currents character IDs are stored in `externalIds.currents`, and family-edge IDs are stored on each Story edge in the same source-specific map. Matching uses the Currents ID first, then a unique exact name. Ambiguous names are left unchecked. Updates merge only fields actually supplied by Currents, preserve unrelated Story fields, and record imported name changes in name history.

The existing Hollow-compatible export is the transfer format accepted by Currents' dedicated **Story** import action. That Currents-side action is additive, but currently matches by exact name and does not persist the source ID or update matched records. As a result, renaming a character in Story and exporting it to Currents may create a second Currents character rather than update the original. The full-world Currents importer must never be used for a character-only transfer.

## Current limitations

- Existing family relationships in `rels` are retained as compatibility records; the migration does not delete or rewrite them.
- The editor currently exposes parent type and role. The edge schema also carries dates, status and notes for interchange and future editing.
- The Story-to-Currents transfer format is separate from Currents' full-world backup format. Do not feed a partial character transfer into Currents' destructive full-dataset restore/import flow.
- Browser, OneDrive and multi-device round trips still require manual verification. Automated tests cover the pure migration and family-tree data path, not live integrations.


## Currents social relationship exchange

Currents master imports also read the non-family `data.relationships` collection. When a character is selected in the import preview, Story automatically selects every character directly connected to that selected character and imports all of those direct social relationship records. This includes spouses/partners, friendships, rivalries and other recorded social archetypes. Both sides receive a reciprocal Story `rels` entry, with the Currents relationship ID retained in `externalIds.currents` and the source type, status, dates, attributes and metadata retained in `currentsRelationship`.

Automatic selection is deliberately one relationship step: selecting A brings in A's connected characters, but does not then pull in every other person connected to those newly included characters. The preview distinguishes manually selected characters from automatically selected counterparts. **All** selects every source character as a manual root; **None** clears the roots and their automatic counterparts. Family parent-child edges remain a separate collection and are imported only when both endpoint characters are selected or automatically included.
