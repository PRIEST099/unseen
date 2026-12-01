# Run 61: a GitHub Action that comments hauntings on pull requests

"What's next" in the README promises "a CI action that comments hauntings on pull requests". Build it now, small and solid, as a new spec-driven feature. **Steering first:** add a short `pr-action` section to `.kiro/steering/structure.md` and the security rules below to `.kiro/steering/security.md`. Then write a compact spec in `.kiro/specs/pr-action/` (requirements, design and tasks; keep it short), implement it, and tick the tasks.

Do not change existing detectors, scores, samples, the golden file, or the existing workflow `replay-pages.yml`. Do not commit or push.

## What to build
1. **`packages/action/`**, a new workspace package `@the-unseen/action` (private, MIT, built like the others), with a CLI entry `unseen-pr-audit`:
   - **Input:** a list of changed files (newline-separated, from a file or stdin), a repo root, and an optional `--min-severity` (`Wraith`, `Restless` or `Banished`; default `Restless`).
   - **Audit:** it audits each changed `.html` file with `auditHtmlAndClassify` from `@the-unseen/core`. A file is served from its own directory, so relative assets load; reuse the core's `auditHtml` origin-scoped allow. Skip non-HTML files, and say so.
   - **Output:**
     - a Markdown report: per file, the score and each haunting at or above the minimum severity, with its WCAG criterion, element and suggested fix;
     - a footer noting that automated checks find only about 30–40% of WCAG issues;
     - the hidden marker `<!-- the-unseen-pr-audit -->`, so the comment is updated rather than duplicated.

     The report is written to stdout and to `$GITHUB_STEP_SUMMARY` when that is set.
   - **Exit code:** non-zero only when `--fail-on <severity>` is given and a haunting at or above it exists.
2. **`.github/actions/unseen-pr-audit/action.yml`**, a composite action:
   - check out, set up Node 22, `npm ci`, `npx playwright install --with-deps chromium`, build core and action;
   - list the PR's changed files with `git diff --name-only ${{ github.event.pull_request.base.sha }}...HEAD`;
   - run the CLI, then create or update **one** PR comment (found by the marker) with `gh api`.
3. **`.github/workflows/unseen-pr-audit.yml`**, a demo workflow on `pull_request` (**never** `pull_request_target`) for paths under `apps/cursed-shop/**` and `demo/**`, with `permissions: contents: read, pull-requests: write`. On fork PRs, where the token cannot comment, it writes only the step summary and does not fail.

## Security rules (add them to `security.md`)
- It only ever audits files from the checked-out PR, served locally with the restrictive safe-fetch policy plus the single local origin. It never fetches URLs taken from the PR.
- It uses no `pull_request_target` and no secrets beyond `GITHUB_TOKEN`, with the least permissions listed above.
- Comment text is built only from audit data. Escape Markdown and HTML in element snippets, so a hostile page cannot inject content into the comment.

## Tests
- **Unit:**
  - the report builder: ordering, severity filter, escaping (a snippet containing `<script>` and `|` stays inert), the marker present once;
  - the changed-file filter;
  - the exit-code rule;
  - one property test: any haunting list gives a report with exactly one marker, and no unescaped `<` from snippets.
- **Integration:** run the CLI on `apps/cursed-shop/checkout.html` and `demo/cursed-shop-exorcised/checkout.html`. The haunted page reports score 70 and a Cursed Loop. The exorcised page reports score 0 and "No hauntings found".
- Make sure the root `npm test` and `npm run typecheck` include the new package.

## Docs
- In `README.md`, add a short "Pull-request comments" section with the usage snippet. Move this item out of "What's next".
- Write `packages/action/README.md`.

## At the end
With `UNSEEN_CHROMIUM_CHANNEL=chromium`, run these one at a time and report the pass counts:
- `npm run build`
- `npm run typecheck`
- `npm test`
- `npm run test:integration -w @the-unseen/core`
- the new package's integration tests
- `npm run e2e -w @the-unseen/web`
- `node apps/cursed-shop/verify.mjs`

Paste the Markdown report the CLI prints for the haunted checkout. List the files you changed and print `Next: owner review`. If credits run low, stop after a whole task and say which is next.
