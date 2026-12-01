# Requirements: Pull-request action

A CLI and a GitHub Action that audit the HTML files a pull request changes and comment the hauntings on the PR. Steering: `structure.md` ("`packages/action`") and `security.md` ("Pull-request action").

## Requirements

1. **Input.** The CLI `unseen-pr-audit` reads a newline-separated list of changed files (from `--changed-files <file>` or stdin), a repo root (`--root`, default the working directory), `--min-severity` (`Wraith`, `Restless` or `Banished`, default `Restless`) and an optional `--fail-on <severity>`.
2. **File filter.** Only `.html` files (case-insensitive) that exist inside the repo root are audited. Every other file is skipped, and the report names each skipped file with its reason (not HTML, missing or deleted, outside the repo).
3. **Audit.** Each file is audited with `auditHtmlAndClassify` from `@the-unseen/core`, restrictive policy, served from its own directory so relative assets load.
4. **Report.** Markdown with, per file, the score and each haunting at or above `--min-severity`: severity, type, WCAG criteria, element and suggested fix. Order is by file path, then severity, then type precedence, then document order. A file with nothing to show says "No hauntings found" (score 0) or how many fell below the minimum.
5. **Caveat.** The report ends with a note that automated checks find only about 30–40% of WCAG issues, and it never claims a page is compliant or accessible.
6. **One comment.** The report holds the marker `<!-- the-unseen-pr-audit -->` exactly once, so the action updates its comment instead of adding another.
7. **Output.** The report goes to stdout, and is appended to `$GITHUB_STEP_SUMMARY` when that is set.
8. **Exit code.** The exit code is non-zero only when `--fail-on` is given and a haunting at or above that severity exists. A usage error exits 2.
9. **Safety.** The security rules in `security.md` ("Pull-request action") hold: local files only, escaped comment text, no `pull_request_target`, least permissions.
10. **Composite action and workflow.** `.github/actions/unseen-pr-audit/action.yml` checks out, installs, builds, lists the changed files, runs the CLI and creates or updates one comment. `.github/workflows/unseen-pr-audit.yml` runs it on `pull_request` for `apps/cursed-shop/**` and `demo/**`; on fork PRs it writes only the step summary and does not fail.
