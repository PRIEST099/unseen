# Design: Pull-request action

## Modules (`packages/action/src/`)

| File | Kind | Job |
|------|------|-----|
| `changed-files.ts` | pure | `parseChangedList(text)`: trim, drop blanks and duplicates. `classifyFiles(paths)`: split into `.html` candidates and skipped-with-reason (not HTML, absolute, `..` escape). |
| `report.ts` | pure | `buildReport(results, skipped, minSeverity)`; `escapeText` (Markdown and HTML escape); `MARKER`. |
| `exit-code.ts` | pure | `exitCodeFor(results, failOn)`. |
| `severity.ts` | pure | Severity names, rank, `parseSeverity`. |
| `audit-file.ts` | I/O | Resolve the file inside the root (symlinks resolved), build the asset resolver, call `auditHtmlAndClassify`, map to `FileResult`. |
| `cli.ts` | I/O | Arguments, input, output, summary file, exit code. |

## Decisions

- **Serving.** The page is answered on core's synthetic origin through `route.fulfill`, and the restrictive proxy refuses loopback, so a real local server cannot be used with the restrictive policy. Core gained one optional `AuditOptions.resolveAsset(pathname)`: `auditHtml` calls it for paths other than `/` and `/index.html`. The action's resolver reads only inside the file's directory (symlinks resolved, 10 MB cap) and answers nothing else. Without the option nothing changes (404, as before).
- **Escaping.** `escapeText` backslash-escapes Markdown punctuation and turns `& < > @ :` into numeric entities, so no tag, link, autolink, mention or table cell can form. The report's only `<` is the marker, so the property "no `<` outside the marker" is checkable.
- **Report shape.** One heading per file and a list of hauntings (no tables for untrusted text beyond escaped cells). At most 25 hauntings are listed per file, then "and N more".
- **Failures.** A file whose audit throws is listed as "audit failed (ErrorName)"; the run continues and does not set the exit code.
- **Comment upsert** lives in the composite action (`gh api`): list the PR's comments, find the one containing the marker, PATCH it or POST a new one. Fork PRs skip it.
