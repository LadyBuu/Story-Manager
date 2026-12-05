# Phase 0 Audit: Baseline and Test Coverage

**Audit date:** 5 December 2026  
**Repository:** `LadyBuu/Story-Manager`  
**Branch:** `main`  
**Audit baseline:** `937f9de29f8cd4bb3d84e3a31cfc980c8051c2e9`  
**Scope:** Repository/source inspection and GitHub Actions verification. No application behaviour or user data was changed during this audit.

## Executive summary

The repository has a useful automated regression baseline, but it is not an end-to-end test suite. It exercises calendar logic and selected story workflows in Node.js virtual-machine contexts, and it checks several important source contracts. It does not prove that the rendered interface works in a browser or that Microsoft, OneDrive, Word and GitHub integrations succeed against live services.

The largest maintainability concern is confirmed: both HTML entry points contain a very large inline application script and share a substantial set of function names. This is a strong reason to map and reduce duplication eventually, but not a reason to begin extracting code before behaviour and dependencies are understood.

**Mobile navigation is intentionally icon-only.** The README had incorrectly described visible labels and horizontal scrolling. That wording has been corrected. The user documentation already described icon-only mobile navigation with accessible labels.

## Repository structure and baseline

| Area | Observed state |
|---|---|
| Main organiser | `index.html`, approximately 582.5 KB / 6,374 lines |
| Standalone School Planner | `calendar.html`, approximately 509.3 KB / 5,884 lines |
| Shared stylesheet | `styles.css`, approximately 131.3 KB / 1,987 lines |
| Calendar engine | `calendar-engine.js`, loaded by both HTML entry points |
| Holiday engine | `holiday-engine.js`, loaded by both HTML entry points |
| Configuration | `config.js`, contains the Microsoft application client ID and tenant setting |
| Local vendor libraries | `vendor/jszip.min.js`, `vendor/msal-browser.min.js` |
| Offline/install support | `manifest.webmanifest`, icons and `sw.js` |
| Automated tests | `tests/calendar-regression.test.js`, `tests/story-workflows.test.js` |
| CI | `.github/workflows/regression.yml`, Node.js 20 on pushes and pull requests |

Both HTML entry points load the same stylesheet, configuration, JSZip, MSAL, calendar engine and holiday engine. Each also contains one very large inline application script.

### Inline application overlap

A source-level inventory found:

- Main organiser inline script: approximately 580 KB, with 573 function declarations (571 unique names).
- School Planner inline script: approximately 507 KB, with 538 function declarations (536 unique names).
- 535 function names appear in both scripts.

This is a name-overlap measurement, not proof that all 535 function bodies are identical. It does demonstrate a very large shared application surface and makes the two pages vulnerable to drift when common behaviour is changed in only one place.

The main organiser also contains distinct story features such as arc Markdown/Word exports, chapter ordering, document selection and reading-order logic. The School Planner has at least one page-specific function. Any future extraction must preserve those differences.

## Automated regression baseline

The GitHub Actions workflow uses Node.js 20 and runs:

1. `node tests/calendar-regression.test.js`
2. `node tests/story-workflows.test.js`

The workflow triggered by the plan-of-action commit completed successfully:

- [Regression workflow run](https://github.com/LadyBuu/Story-Manager/actions/runs/47558713850)
- Job result: **success**
- Both test steps: **completed successfully**

The test inventory contains 20 named calendar tests and 42 named story-workflow tests. The files contain 101 and 163 assertion calls respectively. These counts describe the current test source, not a claim that every assertion is an independent integration scenario.

### Calendar regression coverage

The calendar suite loads `calendar-engine.js` and `holiday-engine.js` into a Node VM and exercises date and calendar behaviour. Coverage includes:

- Gregorian parsing, canonicalisation, leap years and invalid dates.
- Custom calendar month names, month lengths and leap-month behaviour.
- Weekday calculations, date spans and recurrence matching.
- School-day traversal, breaks and overlapping school schedules.
- Character timetable integration in both HTML builds.
- Easter and movable observances, provider bounds and public-holiday distinction.
- Birthday-link lifecycle and synchronisation in both calendar builds.
- Calendar kit import/export and offline-shell source checks.

The suite also parses inline scripts and checks selected integration points. It does not launch a browser.

### Story workflow regression coverage

The story suite extracts selected pure application functions from the main inline script and runs them in an isolated VM. It also checks source patterns and integration contracts.

Coverage includes:

- Document and chapter creation/deletion scoping.
- Chapter-level arc assignment and legacy arc-page handling.
- Manual reading order, same-day ordering and automatic date ordering.
- Reading-order and arc exports, including Markdown and Word generation logic.
- Word anchor selection/writing options and chapter-name writing controls.
- GitHub Markdown export through the commit helper contract.
- Undo snapshots and project backup/restore serialisation.
- OneDrive sync logic for changed, missing, deleted, restored and conflicting files.
- Filename rename handling and custom-title preservation.
- Toolbar/navigation structure, mobile icon-only navigation and selected documentation contracts.
- Continuity checks and POV repair flows.

The test file explicitly notes that external services are contract-checked rather than represented as live OneDrive or GitHub operations.

## Feature-to-test matrix

| Critical workflow | Existing automated coverage | Remaining verification |
|---|---|---|
| Calendar parsing and custom calendars | Strong engine-level regression coverage | Browser rendering and unusual user-created calendar data |
| Recurrences, school schedules and breaks | Engine-level tests | Full UI workflows and persistence |
| Birthday link synchronisation | Lifecycle helper tests in both builds | Full create/edit/unlink/delete/restore sequence through UI, backup and sync |
| Manual reading order | Pure-function and source-contract tests | Browser drag/keyboard interaction and large projects |
| Same-date chapter ordering | Ordering logic and source-contract tests | UI behaviour in document and arc views, reload and persistence |
| Automatic project-wide date ordering | Logic/source-contract tests | Browser workflow across filters, routes, variants and large projects |
| Arc pages and exports | Export logic tests | Real .docx output inspection and image/path edge cases |
| Word anchors and chapter names | Selection/writer contract tests | Real Word files, backup recovery, stale-file and concurrent-edit safety |
| Local storage and project restore | Serialisation/restore logic tests | Browser quota, corrupt storage and real-device recovery |
| OneDrive sync | Sync logic tests for multiple state transitions | Live sign-in, Graph permissions, file picker, conflict and offline/reconnect tests |
| GitHub Markdown export | Commit-helper contract test | Live authentication, repository permissions and actual remote commit |
| Mobile navigation | Source assertion for icon-only structure and accessible labels | Touch-target, tooltip, screen-reader and real-device verification |
| Themes and responsive layouts | No screenshot or browser visual suite identified | Manual viewport/theme matrix |
| Service worker | Syntax and shell-content assertions | Real install, update, stale-cache and offline navigation tests |

## Integration and offline observations

### External dependencies and services

The entry points load:

- JSZip and MSAL from repository-local vendor files.
- Google Fonts from the Google Fonts stylesheet service.
- Microsoft Graph through the MSAL authentication flow.
- GitHub through the export integration.

The repository's automated workflow does not provision Microsoft or GitHub credentials and does not execute live network operations. Those paths remain unverified by CI.

### Service-worker shell

The current service-worker shell caches the main organiser entry point, stylesheet, configuration, manifest, icons, vendor libraries and both calendar engines. It deliberately does not cache Microsoft sign-in, Graph or fonts.

**Verification item:** `calendar.html` is a standalone School Planner entry point but is not listed in the current service-worker shell. Confirm whether the School Planner is expected to open offline when visited directly. If yes, add it and test the complete offline navigation path; do not change the cache list based on assumption alone.

### Browser and device verification not performed

This repository inspection did not run a real browser session. Therefore the following remain unverified:

- Desktop, tablet and phone rendering.
- Icon-only navigation touch targets, accessible names, tooltips and focus behaviour.
- All theme combinations and contrast.
- Modal sizing, scroll behaviour and keyboard focus.
- Word .docx file round-trips and backup restoration.
- Live Microsoft sign-in, OneDrive sync and GitHub export.
- Service-worker install/update/offline behaviour on a physical device.

These are explicit gaps, not passing tests.

## Findings and risks

### High priority

1. **Shared inline code is very large.** More than 500 function names are present in both entry points. This increases the chance of behavioural drift and makes review difficult. Do not extract blindly; build a dependency map first.
2. **Live integrations are not covered by CI.** OneDrive, Word and GitHub workflows need a manual or credentialed integration test plan.
3. **No browser-level UI suite was identified.** The current tests cannot catch visual overflow, broken click handlers, inaccessible controls or mobile layout regressions.
4. **Standalone planner offline behaviour is uncertain.** `calendar.html` is not in the service-worker shell.

### Medium priority

5. **The two entry points need an explicit shared/page-specific responsibility map.** The shared function-name inventory is a starting point, not a safe extraction list.
6. **Theme and responsive coverage is manual.** The stylesheet advertises a large theme system, but there is no automated visual regression baseline.
7. **Some tests are source-shape assertions.** They are useful guardrails against accidental removal, but can pass while runtime behaviour is broken. Prefer testing extracted pure logic and browser-observable behaviour where practical.

## Phase 0 exit checklist

- [x] Record main entry points, shared assets, engines, tests and CI workflow.
- [x] Inspect the existing regression suites and map their coverage.
- [x] Verify the regression workflow on the audit baseline.
- [x] Identify the largest architectural duplication risk.
- [x] Record external integration and browser-testing gaps.
- [x] Correct README wording to reflect icon-only mobile navigation.
- [ ] Capture desktop, tablet and phone screenshots across themes.
- [ ] Run real-browser smoke tests for the critical user journeys.
- [ ] Verify whether the standalone School Planner must work offline.

The final three items require browser/device interaction or a product decision that cannot be established from repository source and GitHub Actions alone.

## Recommendation

Phase 0 is complete for repository inspection and automated-test baseline. The visual/browser and live-integration checks remain outstanding and should be carried into the relevant later phases rather than being reported as passed.

Proceed to Phase 1 with the icon-only mobile navigation treated as intentional. Audit its usability and accessibility without reintroducing visible mobile labels. Keep architecture extraction out of scope until the UI inventory and critical workflow map are complete.
