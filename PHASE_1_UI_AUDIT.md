# Phase 1 UI Inventory and Consistency Audit

**Audit date:** 5 December 2026  
**Repository:** `LadyBuu/Story-Manager`  
**Branch:** `main`  
**Scope:** Source-level inventory and targeted accessibility/interaction consistency work. No project data or storage formats were changed.

## Executive summary

The app already has a deliberate visual system: shared component classes, theme tokens, a central stylesheet, a desktop section rail, and an intentionally icon-only mobile bottom navigation. The correct response is to make the existing system more consistent, not flatten its visual identity or add mobile text labels.

Phase 1 confirms several strengths:

- Main organiser and School Planner share the same high-level shell: top bar, section rail, list pane, detail pane, mobile tabs, modal host and reader.
- Mobile navigation is icon-only below 960px. Each generated tab has an `aria-label`, a `title`, and a current-page state.
- Primary document actions are deliberately labelled and directly accessible rather than buried in a generic overflow menu.
- The stylesheet has shared tokens and a universal focus-visible rule, with additional focus styling for several themes.
- Mobile detail panes have contained scrolling, safe-area padding and larger targets for several common controls.
- Existing regression tests already protect icon-only navigation, document toolbar labels and same-date chapter controls.

The main weakness found and fixed in this pass was focus visibility for text inputs. Several shared input/title styles set `outline:none` on focus, while the theme-specific focus-visible coverage is uneven. The global fallback existed, but its lower specificity could lose to those component focus rules. A final, narrowly scoped rule now restores a visible keyboard outline for the shared `.in` and `.title-in` controls.

## Interface inventory

| Surface | Entry point / implementation | Phase 1 audit focus |
|---|---|---|
| Application shell | `index.html`, `calendar.html` | Header, rail, list/detail split, mobile tabs, safe-area layout |
| Main navigation | `NAV`, `renderTop()` and tab rendering in inline app script | Icon meaning, accessible name, current-page state, mobile icon-only rule |
| Documents | Main organiser views and document detail renderers | Add/read/sync/tools hierarchy, Word actions, empty and selected states |
| Chapters | Chapters/index view, chapter rows and detail renderers | Dense metadata, same-day ordering controls, drag/keyboard affordances |
| Arcs and routes | Arc, route and variant views/modals | Nested hierarchy, route/variant context, destructive actions |
| Characters and locations | Entity list/detail renderers | Long names, portraits, nested sections, edit/delete actions |
| Timeline and calendar | Timeline/calendar renderers and calendar engine | Dense controls, date navigation, labels, selected states |
| School planner | `calendar.html` planner-specific views | Schedule controls, filters, date selection, overlap states |
| Reader | `#reader` and `rd-*` components | Full-screen layout, close/navigation controls, metadata panel |
| Dialogs and pickers | `#modal`, `.sheet`, picker renderers | Scroll containment, clear actions, save/cancel hierarchy, focus handling |
| Feedback states | `.toast`, `#live`, banner host | Status announcement, errors, empty/loading states |
| Themes | `styles.css` theme tokens and overrides | Focus visibility, contrast, control consistency, reduced motion |
| Mobile navigation | `.tabs` / `.tab` | Icon-only layout, accessible names, touch targets, safe-area spacing |

This is a source inventory of the shared UI surfaces and feature families, not a claim that every dynamic modal and every state has been manually opened in a browser. The app builds many screens from JavaScript templates, so a complete interaction-by-interaction inventory still requires browser walkthroughs.

## Prioritised findings

### P1 — Keyboard focus can disappear on shared text inputs

**Finding:** The stylesheet contains a global `:focus-visible` fallback, but shared `.in:focus` and `.title-in:focus` rules suppress the outline. Theme-specific focus rules do not consistently cover every input style. Depending on the selector winning the cascade, keyboard users can be left with only a subtle border-colour change.

**Action taken:** Added a final focus-visible rule for `.in` and `.title-in` so keyboard focus has a visible outline across themes without changing pointer-focus styling.

**Verification:** A regression assertion checks that the shared fallback remains present. Browser verification across themes remains outstanding.

### P2 — Dialog lifecycle needs a real browser pass

The application has a central modal host and a separate reader dialog. Source inspection alone cannot establish that every dialog:
- moves focus into the dialog on open;
- traps focus where appropriate;
- returns focus to the invoking control on close;
- closes consistently with Escape and an explicit close/cancel action;
- keeps its action row reachable when content is long;
- exposes a useful accessible name and modal semantics.

This is carried forward as a manual test matrix. Do not add a generic focus trap until the existing modal lifecycle and nested picker behaviour have been traced; a careless global trap can break file pickers and nested dialogs.

### P2 — Large generated forms need targeted density review

World-building, character, chapter and schedule forms contain nested grids and dynamically added rows. Existing CSS contains responsive rules, but source inspection cannot reliably identify visual collisions, excessive scrolling or awkward button wrapping at real viewport sizes. Carry into Phase 2.

### P2 — Icon-only actions require a per-control naming audit

The mobile navigation contract is already explicit and tested. Other icon-only controls exist in chapter ordering, add/remove rows, calendar navigation and document actions. Their accessible names must describe the action and, where needed, the target item. The static HTML shell does not contain these generated controls, so they need to be checked from rendered DOM rather than inferred from a grep count.

### P3 — Theme consistency is partly deliberate, partly unverified

Themes intentionally change typography, shape, colour and art direction. Phase 1 should standardise interaction semantics and control metrics, not erase those differences. Focus, disabled, selected and destructive states still need a theme-by-theme browser pass. This remains in Phase 2.

## Existing strengths to preserve

- Mobile bottom navigation remains icon-only below 960px. Do not add visible section labels.
- Each mobile tab is generated with both `aria-label` and `title`; the active section uses `aria-current="page"`.
- Main document actions have direct accessible labels, including Add Word files, Read, Sync and Open document tools.
- Shared component metrics are centralised near the end of `styles.css`.
- Mobile detail scrolling and safe-area padding are explicitly handled.
- Reduced-motion handling exists for several theme-specific animations.

## Changes made in Phase 1

1. Added a final keyboard-focus fallback for shared text inputs and title inputs.
2. Added a regression test to prevent removal of that fallback.
3. Recorded the UI inventory, prioritised findings and remaining manual checks in this report.

No data model, storage, sync, Word, export or reading-order behaviour was changed.

## Browser verification still required

The current environment did not provide a running browser/device session. The following are therefore **not marked as passed**:

- keyboard-only traversal through every major view and dialog;
- Escape/close and focus-return behaviour for every modal and picker;
- touch-target measurement on a physical phone;
- long-form dialog scrolling and nested picker behaviour;
- screenshots at phone, tablet and desktop widths;
- theme-by-theme contrast and focus visibility;
- screen-reader announcement checks for generated icon-only controls;
- real user journeys through empty, loading, error, disabled and destructive-confirmation states.

These checks are not cosmetic. They are the difference between source code that appears accessible and an interface that is actually usable.

## Phase 1 exit status

**Source inventory and targeted fix: complete.**  
**Automated regression: pending CI for this commit.**  
**Full browser/device interaction audit: outstanding.**

Phase 2 should take the viewport and theme matrix forward, while any high-severity focus, modal or navigation defect discovered there takes priority over visual polish.
