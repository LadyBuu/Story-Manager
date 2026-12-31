# Character and Family Relationship Integration Plan

**Status:** Story's canonical character/family model, Currents master-export importer, and Hollow character/family importer/exporter are merged into their respective `main` branches. Story imports are non-destructive; Hollow recognises Story's `hollow-blades` transfer separately from full backup restore. Currents V05 now has a dedicated merge-only Story importer and a separate character/family export. Both applications persist source identifiers for matching across transfers. Automated regression suites pass on the merged PR heads. Live browser and real-data round-trip verification remain outstanding.  
**Scope:** Story Manager and Hollow Manager 2  
**Reference format:** Currents V05  
**Currents V05:** Read-only reference. No changes are planned in that repository.

## 1. Goal

Make Story Manager the writing-focused hub for character profiles and family relationships, while allowing Hollow Manager 2 and Currents V05 to exchange character and family data with it.

The three applications should not be forced into one giant shared database format. Each application keeps its own domain data and native storage. Story Manager uses import/export adapters to translate between formats and ignores domains it does not manage.

The family relationship model should be based on the richer edge-based structure already used by Currents V05, rather than Hollow's current parentIds array or Story Manager's simple per-character rels list.

## 2. Scope and repository boundaries

| Repository | Planned work |
|---|---|
| Story Manager | Add the canonical character/family relationship model, Hollow and Currents adapters, safe import/merge/export workflows, and compatibility with existing Story data. |
| Hollow Manager 2 | Replace the clunky family-link representation with a first-class parent-child edge collection; migrate existing parentIds; update character editing, family display/queries, deletion behaviour, and character JSON import/export. |
| Currents V05 | Dedicated merge-only Story import and character/family export. The full-world master importer remains replacement-based and must not be used for partial Story payloads. |

Hollow's unrelated systems (academy, missions, teams, tournaments, departments, and so on) must remain intact. Story exports must never be treated as a replacement for Hollow's complete dataset.

## 3. Relationship model

### 3.1 Proposed shared edge shape

Use an edge record for each parent-child relationship. The shape deliberately stays close to Currents V05 so conversion is straightforward:

    {
      "id": "edge-id",
      "parentId": "parent-character-id",
      "childId": "child-character-id",
      "parentType": "biological",
      "parentRole": "mother",
      "startYear": null,
      "endYear": null,
      "status": "ongoing",
      "notes": "",
      "source": "story"
    }

Fields:

- id: stable unique edge identifier.
- parentId, childId: character IDs in the owning application.
- parentType: biological, adoptive, step, foster, guardian, or another preserved value. Unknown values must not be discarded.
- parentRole: mother, father, parent, or another preserved role.
- startYear, endYear: optional dates/years for the relationship.
- status: ongoing or ended, while preserving any source-specific status value that cannot be mapped safely.
- notes: optional explanatory context.
- source: optional provenance marker identifying the originating application.

The edge is directional: parent to child. Do not infer a biological relationship merely because two characters are linked. Do not infer missing parents, spouses, siblings, or other ties from names or shared family labels.

### 3.2 Why edges instead of arrays

Hollow currently stores parent links as parentIds on character records. This makes relationship metadata difficult to attach, requires coordination across multiple character records, and makes partial imports and exports awkward. Hollow also has a separate social.relationships system; that system must remain separate because general social relationships are not automatically family ties. The new family edge collection should replace parentIds as the family-tree source of truth without absorbing or damaging the wider social graph.

Story Manager currently stores simple rels entries on character records. Those can express labels, but they do not provide a reliable central record for relationship type, dates, status, provenance, or round-trip identity.

A dedicated edge collection gives each relationship its own ID and metadata. It also avoids duplicating the same relationship on both character records.

### 3.3 Backwards compatibility

- Existing Hollow parentIds data must be migrated into edge records without losing the original links.
- Existing Story rels must continue to render during the transition. A migration/normalisation layer should convert supported parent-child entries into edges.
- Do not delete legacy fields until the migration has been tested against real backups and a rollback path exists.
- Existing Currents parentChildEdges should map directly where possible. Preserve unknown fields or retain them in source metadata rather than silently dropping them.

## 4. Story Manager work

### 4.1 Canonical character identity

Keep Story's existing character profile model. Add per-source external identifiers so the same character can be matched across applications without assuming their local IDs are identical:

    {
      "externalIds": {
        "hollow": "hollow-character-id",
        "currents": "currents-character-id"
      }
    }

Do not use names as the sole identity key. Names can change, repeat, or be formatted differently.

### 4.2 Import adapters

Create separate adapters for Hollow and Currents. The current branch adds Currents master-export detection and import preview/merge support. Story now imports individual Hollow character JSON records, merges only supplied fields, and converts legacy `parentIds` into family edges. Hollow still needs a bulk import adapter because its current character JSON import is a form-level fragment workflow, not a bulk `hollow-blades` import.

**Hollow adapter**
- Recognise Hollow's character JSON export formats.
- Import supported identity, appearance, personality, life dates, notes, portrait, and family-edge data.
- Ignore Hollow-only fields that Story does not manage, such as academy/class, mission, team, and tournament data.
- Preserve Hollow IDs as external IDs.

**Currents adapter**
- Recognise the Currents masterData envelope and its data.characters and data.parentChildEdges collections.
- Import supported character profile fields and family edges.
- Ignore simulation and world-management domains such as industries, enterprises, settlements, government, education, religion/culture, disasters, and events.
- Preserve Currents IDs as `externalIds.currents`; do not reuse Hollow's legacy `extId` field.

### 4.3 Safe merge workflow

Imports must be previewed and merged deliberately:

1. Validate the JSON and identify its source format.
2. Extract only supported character and family fields.
3. Match incoming characters by external ID first, then offer manual matching for unresolved records.
4. Let the user add, update, or skip each matched character.
5. Merge relationships by stable edge ID or a carefully defined endpoint/type match.
6. Never interpret an omitted field or omitted edge in a partial export as a deletion.
7. Report additions, updates, skipped records, invalid records, and unresolved links.

Empty values should only clear existing values when the import explicitly represents a deliberate clear. Missing values must leave current data untouched.

### 4.4 Export adapters

- Export Hollow-compatible character records and parent-child links, excluding Story-only writing metadata, chapter associations, reading order, and document metadata.
- Export Currents-compatible character records and parentChildEdges, excluding Story-only fields and unrelated simulation domains.
- Preserve external IDs and stable edge IDs where possible.
- Allow export by project and selected characters.
- Clearly label these as character/family payloads, not full application backups.

## 5. Hollow Manager 2 work

### 5.1 Replace parentIds as the active relationship model

Introduce a dedicated parentChildEdges collection in Hollow's own data store, using the shared edge shape above and remaining compatible with Currents' field names. Keep Hollow's existing social.relationships graph as a separate domain; do not convert every social relationship into a family edge.

The collection should be the source of truth for family links. Character records should no longer need to carry the authoritative relationship list once migration is complete.

### 5.2 Migration

- On load, detect legacy parentIds arrays.
- Convert each parent reference into one edge with a generated stable ID.
- Avoid duplicate edges if migration runs more than once.
- Preserve the original data until the migration has been validated and backed up.
- Keep a compatibility reader for older backups and imports.
- Ensure deletion and character merge operations update edges safely.

### 5.3 UI and queries

- Update character forms/details to show and edit parent-child relationships using edge records.
- Support relationship type, parent role, start/end year, status, and notes.
- Update family-tree rendering and character queries to read from the edge collection.
- Keep the existing visual family-tree behaviour where possible; this is a data-model improvement, not a gratuitous redesign.
- Ensure deleting a character removes or explicitly resolves connected edges without leaving dangling references.

### 5.4 Import/export

- Extend Hollow character JSON import/export to include relationship edges when the export scope includes family data.
- Partial character imports must not overwrite unrelated Hollow fields.
- Importing a Story character/family payload must merge only the character and family domains.
- Do not route a partial Story payload through a full-dataset replacement importer.
- Preserve compatibility with existing single-character JSON files.

## 6. Currents compatibility constraint

Currents V05's full-world master importer remains replacement-based, so partial Story payloads must never be routed through it. Currents now provides a separate merge-only Story importer in Character Manager and a separate character/family export. The dedicated importer updates only explicitly supplied supported fields, merges family edges additively, and preserves unrelated simulation data.

Story's `hollow-blades` character/family export is accepted by Currents' dedicated additive **Story** importer. Currents matches incoming records by `externalIds.currents` first, then its stored `externalIds.storyOrganiser` reference, then cautious unique case-insensitive name matching for legacy transfers. It stores the Story ID in the canonical character's `externalIds.storyOrganiser` object and merges only supported, explicitly supplied, non-empty fields. Currents' separate Story export produces a master-shaped character/family/social payload recognised by Story's Currents adapter, which stores Currents character IDs as `externalIds.currents`. Both directions therefore have durable character source references; name matching is a legacy fallback, not the primary identity mechanism. Story's current `hollow-blades` export carries characters and family edges but not Story-native social relationships, so social relationship interchange is currently Currents-to-Story rather than fully symmetric. Do not feed partial Story payloads into Currents' full-world importer. Real-data browser round-trip verification is still outstanding, so do not claim lossless interchange yet.

Hollow is included in the implementation scope specifically so its importer can be made merge-aware without replacing academy, mission, team, or other data.

## 7. Suggested implementation structure

### Story Manager

    js/
      integrations/
        character-normalizer.js
        family-edge-normalizer.js
        import-matcher.js
        import-preview.js
        integration-utils.js
        hollow/
          hollow-import.js
          hollow-export.js
        currents/
          currents-import.js
          currents-export.js
    tests/
      integrations/
        hollow-roundtrip.test.js
        currents-roundtrip.test.js
        family-edge-migration.test.js
        import-merge-safety.test.js

Adapt this layout to the repository's existing structure rather than creating duplicate infrastructure.

### Hollow Manager 2

Place the edge schema, migration, queries, UI integration, and import/export changes within the existing character and import/export module boundaries. Avoid introducing a parallel relationship subsystem if an existing family/social module can be extended cleanly.

## 8. Implementation order

1. **Audit and schema:** verify current character storage, backup envelopes, family-tree queries, deletion cascades, and existing relationship UI in both Story and Hollow.
2. **Hollow foundation:** add the edge collection, idempotent migration from parentIds, edge queries, and tests. Keep legacy reads during transition.
3. **Hollow UI and JSON:** edit/display edge metadata and make character/family imports merge-only.
4. **Story foundation:** add canonical edge storage, external IDs, and legacy rels compatibility.
5. **Story adapters:** complete the Hollow non-destructive merge path; add Currents import preview/merge and stable source IDs; retain the Hollow-compatible export contract used by Currents' additive Story import.
6. **Round-trip validation:** test repeated imports, partial imports, changed names, duplicate names, deleted characters, ended relationships, unknown relationship values, and preservation of unrelated application data.
7. **Documentation and release notes:** document supported formats, migration behaviour, and the Currents import limitation.

## 9. Acceptance criteria

- Existing Hollow backups migrate without losing parent links or unrelated data.
- Migration is idempotent.
- Hollow family relationships can carry type, role, dates, status, and notes.
- Story can ingest individual or multi-selected Hollow character JSON records and migrate their `parentIds` into Story family edges. A full bulk Story-to-Hollow transfer remains outstanding until Hollow accepts the `hollow-blades` envelope.
- Story can import Currents character and family data from a native Currents master export, preserving Currents character and edge IDs as external identifiers.
- Story exports a Hollow-compatible character/family transfer accepted by Currents' dedicated additive Story import; current Currents-side name matching limitations are documented.
- Re-importing the same payload does not create duplicate characters or edges.
- Missing fields and missing edges in partial exports do not erase existing data.
- Legacy Story rels and Hollow parentIds remain readable during migration.
- Family trees in both applications remain correct after migration, edits, imports, and character deletion.
- Currents' full-dataset replacement import remains separate from its additive Story importer. Source IDs persist in both directions, and the replacement-import limitation is clearly documented.
