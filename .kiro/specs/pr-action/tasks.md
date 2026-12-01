# Tasks: Pull-request action

## Notes

Deviations and decisions (spec drift is recorded here):

- **Serving differs from the brief's wording.** The brief says to serve a file from its own directory and reuse `auditHtml`'s origin-scoped allow. `auditHtml` answers only the document, and the restrictive egress proxy refuses loopback, so a local HTTP server cannot work. Core got a small, optional `AuditOptions.resolveAsset` instead (`AssetResolver` type, `serveHtml` change, `tests/audit-html-assets.int.spec.ts`). Detectors, scores and the golden file are untouched.
- **Exit codes beyond the brief.** Requirement 8 keeps the exit code at 0 unless `--fail-on` matches. A usage error exits 2 and an unexpected crash exits 3, because a tool that cannot run must not look like a pass. A failed audit of one file is reported and does not set the exit code.
- **Checkout is in the workflow, not the composite action.** A local composite action (`uses: ./.github/actions/...`) only resolves after the repository is checked out, so the demo workflow runs `actions/checkout` (fetch-depth 0) first. The action does the rest of the brief's list.
- **Comment lookup is stricter than the marker alone.** It matches only comments by `github-actions[bot]`, so another user's comment containing the marker is never edited.
- **README has no "What's next" section** on this branch, so nothing could be moved out of it. The new "Pull-request comments" section and a repo-map row were added. The product lead's protected files were not touched.

## Tasks

- [x] 1. Steering: `pr-action` section in `structure.md`, security rules in `security.md`.
- [x] 2. Core: `AuditOptions.resolveAsset` with an integration test.
- [x] 3. Package `@the-unseen/action`: scaffold (package.json, tsconfigs, vitest configs).
- [x] 4. Pure modules with unit and property tests: `severity`, `changed-files`, `report`, `exit-code`.
- [x] 5. I/O modules: `audit-file` (confined asset resolver) and `cli`.
- [x] 6. Integration tests: CLI on the haunted and the exorcised checkout (score 70 and Cursed Loop; score 0 and "No hauntings found").
- [x] 7. Composite action, demo workflow.
- [x] 8. Docs: package README, root README section, "What's next" updated.
- [x] 9. Final run: build, typecheck, test, core integration, action integration, web e2e, cursed-shop verify.
