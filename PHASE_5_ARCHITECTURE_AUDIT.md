# Phase 5: Architecture and shared-code audit

**Status:** First incremental extraction implemented; regression CI passing on the preceding test commit.  
**Scope:** Shared, dependency-free helpers used by both `index.html` and `calendar.html`.

## What the comparison found

The two inline application scripts still contain substantial overlap. A declaration-level comparison found 457 function names with byte-identical function bodies in the baseline reviewed for this phase. That number is a duplication signal, not a safe extraction list: many identical functions depend on page state, DOM structure, app constants, or external services.

The first extraction deliberately targets only pure helpers with no app-state or browser dependencies:

- `getPath`: safe nested-property lookup
- `slugOf`: normalise text into a slug
- `ordinal`: format ordinal numbers
- `dayWord`: format day counts
- `kY`, `kO`, `kD`: read year, month and day from a packed date key
- `inYrs`: check an item's inclusive year bounds

These eight functions now have one implementation in `shared-utils.js`, exposed as the frozen `window.StorySharedUtils` object. Each entry point assigns its local helper names from that object, so the existing application call sites remain unchanged.

## Integration

- Both HTML entry points load `shared-utils.js` after the calendar and holiday engines and before their inline application script.
- The service worker shell cache includes the new file.
- The service-worker cache identifier was incremented from `so-shell-21` to `so-shell-22`, preventing clients from retaining an app shell that lacks the new module.
- No framework, bundler, module loader, storage migration or data-shape change was introduced.

## Regression coverage

The story workflow suite now:
- Loads and executes `shared-utils.js` in an isolated Node VM.
- Checks representative normal and boundary cases for all eight helpers.
- Checks the exported API is frozen.
- Checks both entry points load the shared file before the inline app script.
- Checks the original duplicate function declarations are absent from both entry points.
- Checks the service worker caches the new file and uses the refreshed cache identifier.

The existing calendar and story workflow suites both passed in GitHub Actions on commit `f02870ca0979ff68467333d8b32ec58b4a73aa58`. The follow-up test additionally covers service-worker caching and is running separately: [latest regression run](https://github.com/LadyBuu/Story-Manager/actions/runs/47571865606).

## What was deliberately not extracted

The remaining identical functions include renderers, modal builders, calendar views, OneDrive operations, Word processing, state mutation and project lifecycle functions. Their identical text does not mean they are independent modules. Moving them without mapping dependencies and page-specific assumptions would create a high-risk refactor.

The next safe candidates should be chosen by dependency mapping, not by line count. In particular:
1. Map shared data access and project-state dependencies.
2. Identify pure ordering and date helpers that can be tested independently.
3. Move one cohesive group at a time, retaining stable call sites.
4. Only then consider storage, Word/Graph, export and rendering boundaries.

## Remaining verification

Automated tests do not establish browser runtime correctness. Both entry points still need live browser checks, including a cold load with the service worker, offline reload, and direct navigation to `calendar.html`. This phase does not claim those checks were performed.
