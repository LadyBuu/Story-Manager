# Full name history integration

The shared `CharacterNameHistory` helper is loaded by the application shell. It defines a versioned `nameHistory` record with complete before/after name snapshots and nullable year/date fields. It intentionally does not write current character-name fields: those remain owned by each application's existing character mutation pipeline.

## Compatibility and migration

`CharacterNameHistory.migrate(character)` is idempotent. It accepts an existing `nameHistory`, converts Currents-style `surnameHistory` entries into surname snapshots, and preserves flat `previousNames` as undated former-name records. Original legacy properties are not removed. Do not infer missing dates, full names, or reasons.

## Story Manager editor

Story Manager now exposes a dedicated full name-history editor in each character's Identity section. Each record stores editable before/after snapshots for first, middle, and last names, display names, nicknames, and aliases, plus year, exact date, reason, and notes. Records can be added, edited, and deleted through the existing character save pipeline. Editing history never changes the current character-name fields. Story Events remains the only timeline; name history is identity metadata, not a second event timeline.

Legacy `previousNames` and surname-history data are still migrated without inventing missing dates or reasons. Historical name parts remain searchable.

## Remaining integration work

Hollow's existing previous-name inputs remain backward compatible until replaced by the structured editor. Currents' existing surname-history commands remain authoritative for surname changes until their identity-tab UI is extended to use the general record.
