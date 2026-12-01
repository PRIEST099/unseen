# @the-unseen/action

Pull-request audit for THE UNSEEN. The CLI `unseen-pr-audit` audits the HTML files a pull request changes and prints a Markdown report. The composite action `.github/actions/unseen-pr-audit` runs it in CI and keeps **one** pull-request comment up to date.

Automated checks find only about 30–40% of WCAG issues. The report says so, and it never calls a page accessible or compliant.

## CLI

```bash
git diff --name-only origin/main...HEAD | unseen-pr-audit --min-severity Restless --fail-on Wraith
```

| Option | Meaning |
|---|---|
| `--changed-files <file>` | Newline-separated changed paths. Without it, the list is read from stdin. |
| `--root <dir>` | Repository root. Default: the working directory. |
| `--min-severity <s>` | Lowest severity shown: `Wraith`, `Restless` or `Banished`. Default `Restless`. |
| `--fail-on <s>` | Exit 1 when a haunting at or above this severity exists. Without it the exit code is 0 for any finding. |

Exit codes: 0 (done, or findings without `--fail-on`), 1 (`--fail-on` matched), 2 (usage error), 3 (unexpected failure).

Behaviour:

- Only `.html` files are audited. Other files, missing or deleted files, and paths outside the repo are skipped, and the report lists them.
- Each file is audited with `auditHtmlAndClassify` from `@the-unseen/core` under the restrictive safe-fetch policy. The page is served on the engine's synthetic origin; relative assets (CSS, images, scripts) are read from the file's own directory only, with symlinks resolved. Nothing else is fetched, and no URL from the PR is ever requested.
- The report goes to stdout and, when set, is appended to `$GITHUB_STEP_SUMMARY`. It carries the hidden marker `<!-- the-unseen-pr-audit -->` once, which is how the action finds its comment.
- Every dynamic string (path, element snippet, fix text) is escaped, so a hostile page cannot inject links, mentions, tags or table cells into the comment.

## GitHub Action

```yaml
- uses: actions/checkout@v4
  with: { fetch-depth: 0 }          # the base commit must be available
- uses: ./.github/actions/unseen-pr-audit
  with:
    min-severity: Restless
    fail-on: ''
    comment: 'true'                 # 'false' writes the step summary only
```

It sets up Node 22, runs `npm ci` and `npx playwright install --with-deps chromium`, builds core and this package, lists the changed files with `git diff --name-only <base>...HEAD`, runs the CLI, and creates or updates the comment with `gh api`. It only updates a comment written by `github-actions[bot]`, so a comment that merely contains the marker is not taken over. With `fail-on`, the comment is posted first and the job fails afterwards.

Use the `pull_request` trigger with `permissions: contents: read, pull-requests: write`. Never use `pull_request_target`. On fork pull requests the token is read-only, so the demo workflow passes `comment: false` and only writes the step summary. The action uses no secret other than `GITHUB_TOKEN`.

## Tests

```bash
npm test -w @the-unseen/action                    # unit and property tests
npm run test:integration -w @the-unseen/action    # built CLI on the Cursed Shop pages (real Chromium)
```
