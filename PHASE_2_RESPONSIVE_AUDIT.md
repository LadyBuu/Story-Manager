# Phase 2 Responsive Layout and Theme Audit

**Audit date:** 5 December 2026  
**Repository:** `LadyBuu/Story-Manager`  
**Scope:** Shared responsive stylesheet, both HTML entry points, mobile viewport sizing, modal scrolling and theme structure.

## Executive summary

Both `index.html` and `calendar.html` load the same `styles.css`, so responsive fixes in the shared stylesheet apply to both entry points. The layout has a clear desktop three-column shell and a deliberate single-pane mobile mode with a fixed icon-only bottom navigation.

The stylesheet defines 23 theme identifiers and uses multiple responsive breakpoints, including 959px, 800px, 768px, 700px, 620px, 600px, 560px, 480px and 420px. Themes intentionally vary typography, colour, borders, shadows and corner treatments. The responsive audit therefore prioritises shared layout behaviour rather than flattening the visual designs.

Two viewport-related safeguards have been implemented:

1. The application shell now uses `100vh` as a fallback and `100dvh` where supported. This lets the app track the dynamic mobile viewport as browser chrome expands or collapses.
2. Modal sheets now have a viewport-based maximum height, safe-area-aware sizing on dynamic-viewport browsers and contained overscroll. This reduces the chance of a sheet extending behind mobile browser controls or scrolling the page underneath it.

Regression coverage was added for both safeguards. The GitHub Actions run is the final automated verification gate.

## Responsive surface inventory

| Surface | Current behaviour | Audit result |
|---|---|---|
| Shared app shell | Three-column desktop grid; single-pane mobile layout below 960px | Shared rules confirmed in stylesheet |
| Navigation | Desktop rail hidden on mobile; fixed bottom tabs shown | Icon-only mobile design preserved |
| List/detail | List shown first; selected detail becomes a full-screen fixed pane | Existing mobile pattern retained |
| Detail scrolling | Detail pane scrolls independently on mobile | Existing contained scrolling retained |
| Forms | Two-column base grid with narrower-screen single-column rules | Source rules present; rendered checks outstanding |
| Date controls | Dedicated responsive grid rules at 700px and 480px | Source rules present; rendered checks outstanding |
| Modal sheets | Bottom sheet on narrow screens, centred at 600px and above | Dynamic viewport sizing and contained overscroll added |
| Reader | Full-screen reader; metadata panel becomes an overlay at 800px | Requires device testing for content obstruction and panel usability |
| Calendar grids | Seven-column calendar layout with constrained cell widths | Source rules present; rendered checks outstanding |
| Dense tables | Horizontal-scroll wrapper exists for schedule tables | Confirm each rendered table uses it during browser pass |
| Toasts | Fixed notification with safe-area-aware mobile offset | Existing handling retained |
| Theme picker | Two-column theme grid with truncation for long names | Existing responsive control retained |

## Prioritised findings

### P1 — Mobile viewport height depended on percentage sizing

**Finding:** The document and app shell used `height:100%`. On mobile browsers, the visible viewport changes as browser controls appear and disappear. Percentage sizing alone does not explicitly track that dynamic viewport.

**Fix:** Added a `100vh` fallback and a `100dvh` override to the app shell.

**Regression:** Added a test that checks both declarations remain in the shared stylesheet.

### P1 — Modal sheet height and scroll containment were underspecified

**Finding:** Modal sheets used `max-height:90%` and `overflow:auto`, but did not explicitly contain scroll chaining. A long sheet can therefore be awkward on short screens, particularly when browser chrome and safe areas reduce the usable space.

**Fix:** Added a `90vh` fallback, dynamic viewport maximum height with top safe-area allowance, and `overscroll-behavior:contain`. Existing bottom safe-area padding remains in place.

**Regression:** Added a test for the dynamic viewport calculation and contained overscroll.

### P2 — Responsive rules are spread across multiple layers

The stylesheet has multiple breakpoint blocks and repeated 959px rules. Some are legacy/base layout rules and others are later overrides. The final cascade is intentional in places, but it makes future changes harder to reason about.

**Action:** No bulk consolidation in this phase. Without rendered screenshots and a full set of representative states, merging these blocks risks changing specificity or silently undoing page-specific fixes. Consolidation should happen only after the viewport matrix is exercised.

### P2 — Reader metadata overlay needs real-device validation

At widths up to 800px, reader metadata becomes a bottom overlay with a maximum height of 55%. This is a sensible space-saving pattern, but source inspection cannot establish whether the panel obscures important reading content, whether it can be dismissed comfortably, or how it behaves with the on-screen keyboard and landscape orientation.

**Action:** Carried into the manual viewport matrix. No speculative layout change made.

### P2 — Theme contrast cannot be certified from token names

There are 23 theme identifiers with different palettes and selected-state treatments. The stylesheet includes shared focus rules and theme-specific overrides, but there is no automated contrast audit and no browser screenshot set in this environment.

**Action:** Preserve the theme art direction. Phase 2 does not claim WCAG contrast compliance. Each theme still needs contrast checks for body text, muted text, borders, selected controls, disabled controls, destructive actions and focus indicators.

### P3 — Long-content and narrow-width checks remain visual tasks

Long chapter titles, project names, arc nesting, dense metadata, large forms and schedule tables depend on their actual generated content. Some components already use `min-width:0`, wrapping, truncation or horizontal scrolling, but source declarations alone cannot prove every generated combination fits.

**Action:** Added representative cases to the manual test matrix below.

## Theme inventory

The shared stylesheet contains these 23 theme identifiers:

`light`, `vaporwave`, `maximal`, `gits`, `stained-glass`, `nouveau`, `ukiyo-e`, `nature`, `kmt`, `gaslight`, `grotesque`, `illuminated`, `discowing`, `choc-cake`, `dada`, `brutalist`, `orchestrion`, `rococo`, `gumball`, `caligari`, `nautical-tile`, `ulk`, `gabe`.

The themes should retain their individual visual identity. Shared metrics and interaction states should remain consistent, but typography, ornament, shadows and corner treatments are not defects merely because they differ.

## Changes made in Phase 2

1. Added dynamic viewport sizing for the app shell, with a legacy viewport fallback.
2. Added dynamic viewport and safe-area-aware maximum sizing for modal sheets.
3. Added overscroll containment to modal sheets.
4. Added regression coverage for the responsive viewport safeguards.
5. Documented the viewport/theme inventory and the outstanding manual test matrix.

No data, storage, calendar calculations, Word integration, sync behaviour, reading-order logic or theme palettes were changed.

## Manual viewport and theme matrix

These checks remain outstanding because no browser/device session was available during this audit. They must be recorded as pending, not passed.

| Viewport | Representative checks |
|---|---|
| 360 × 800 phone | Icon-only navigation; list/detail transition; long project and chapter names; form wrapping; sheet scrolling; safe-area padding |
| 390 × 844 phone | Same checks plus keyboard open, browser chrome collapse/expand, date picker and nested modal |
| 430 × 932 large phone | Detail pane, document action rows, dense metadata, reader controls and metadata overlay |
| 768 × 1024 tablet | Mobile navigation breakpoint; selected detail; calendar and schedule tables; reader metadata |
| 1024 × 768 small desktop | Desktop rail and three-column layout; modal centring; reader split view |
| 1366 × 768 desktop | Dense list/detail content; long titles; wide toolbars; theme picker and dialogs |

Theme sampling should include every theme for focus/selected/destructive states, then full screenshots for representative light, dark, high-decoration and high-contrast themes. A full theme audit cannot be inferred from testing only the default theme.

### Required interaction cases

- Long and unbroken project, document, chapter, character and arc names.
- Large lists and deeply nested arcs.
- Forms with optional fields, validation errors and multiple action buttons.
- Long modal content with the software keyboard open.
- Calendar/date pickers near viewport edges.
- Reader metadata open and closed, portrait and landscape.
- Schedule tables and any horizontally scrollable content.
- Selected, disabled, warning, destructive and keyboard-focus states.
- Light, dark and system theme persistence after reload.

## Phase 2 exit status

**Shared source audit: complete.**  
**Targeted responsive fixes: implemented.**  
**Regression coverage: added; both GitHub Actions regression suites passed.**  
**Physical browser/device and theme contrast verification: outstanding.**

Phase 3 can proceed with the calendar and birthday lifecycle source audit, but any critical viewport defect found during manual testing should be fixed before release.
