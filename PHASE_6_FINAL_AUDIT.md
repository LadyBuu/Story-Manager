# Phase 6: Final documentation and release audit

**Status:** Documentation updates complete; automated regression CI passed. Manual release verification remains open.

## Documentation reconciled

- README setup instructions now clarify Microsoft Entra client ID configuration and warn against embedding a client secret in a browser app.
- README links the developer guide, release checklist and audit plan.
- The user guide now distinguishes the main organiser (`index.html`) from the standalone School Planner (`calendar.html`).
- The contradictory Find repeats descriptions were corrected. Matching titles are grouped first; optional text comparison reads linked Word files and compares overlapping five-word phrases. It includes chapters of at least 25 words and reports files it cannot read.
- The user guide now documents the current offline limitation: the service worker caches the main organiser shell, not `calendar.html`, and its offline fallback points to `index.html`.
- Microsoft Entra SPA setup, redirect URI and delegated permissions are described more precisely.

## New maintenance documents

- `DEVELOPER_GUIDE.md`: repository structure, local serving, configuration, integration boundaries, data-safety rules and safe change procedure.
- `RELEASE_CHECKLIST.md`: automated checks separated from browser/device, data safety, Microsoft/Word, GitHub and offline verification.

## Automated verification

GitHub Actions run [47573145214](https://github.com/LadyBuu/Story-Manager/actions/runs/47573145214) completed successfully on the final plan commit. Both `Run calendar regressions` and `Run story workflow regressions` passed.

## Release risks still open

- No live browser or mobile-device verification was available for this audit.
- Microsoft Graph, Word read/write, OneDrive conflict handling and GitHub export have not been end-to-end tested here with real accounts and disposable files.
- The standalone planner's offline shell behaviour remains a known limitation, not a verified feature.
- Theme contrast, touch targets, keyboard traversal, modal focus management and responsive layouts still require manual checks across supported browsers.

## Release conclusion

Source-level audit and documentation work for phases 0–6 is recorded, and automated regression tests pass. This is **not** a fully signed-off release: complete the manual items in `RELEASE_CHECKLIST.md` before treating browser, device or live integration behaviour as verified.
