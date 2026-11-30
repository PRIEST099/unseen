# Run 59: Kiro reviews, rewrites where needed, and adopts the UI fix pass

**You are the builder of record.** On 2026-11-25 the 28-item UI fix list (`docs/brief/review-notes/ui-build-fixlist.md`) was applied by Claude Code, not by you, in three commits labelled `fix-pass (Claude Code)`:
- `e7e4421` (items 1, 15: core stage-start progress and marked snippet truncation)
- `99af49e` (items 14, 22: spec traceability)
- `29a817f` (items 2–13 and 15–28: Spirit Sight UI)

The hackathon requires the product to be built with Kiro. Your job is to make this code yours: review it critically, rewrite whatever you would have written differently, and take ownership of the rest, as you did for audit-engine tasks 5–16 in runs 19 and 22.

Read each commit with `git log -p -1 <sha>`. Later runs (50–58) built on this code, so review the **current** version of each file, not only the old diff.

## For each of the 28 items
1. Read the item in `ui-build-fixlist.md`, the code it produced as it is now, and the matching requirement or design line in `.kiro/specs/spirit-sight-ui/` (or `.kiro/specs/audit-engine/` for items 1 and 15).
2. Judge it against the spec, `.kiro/steering/` (especially `design-system.md` and `hauntings.md`) and your own standards: correctness, accessibility, naming, dead code, missing types, missing or weak tests.
3. Do exactly one of these:
   - **Rewrite** the parts you would do differently, keeping the behaviour the spec requires.
   - **Strengthen** it with tests you think are missing.
   - **Accept** it unchanged, with a one-line reason.

   Do not churn code just to touch it. Change only what you can justify.

## Rules
- Do not weaken or delete an existing test or expectation. If a test is wrong, fix it and explain why.
- The zero-haunting self-audit must stay at zero. Do not change the recorded samples, the golden file or `packages/mcp`.
- Do not commit or push.

## Record it
Add a section, `## Run 59: Kiro review and adoption of the Claude Code fix pass (2026-11-30)`, at the end of the Notes in `.kiro/specs/spirit-sight-ui/tasks.md`. Give it a table `item | verdict (rewritten / strengthened / accepted) | what you changed or why it stands`, with all 28 rows.

## At the end
With `UNSEEN_CHROMIUM_CHANNEL=chromium`, run these one at a time and report the pass counts:
- `npm run build`
- `npm run typecheck`
- `npm test`
- `npm run test:integration -w @the-unseen/core`
- `npm run e2e -w @the-unseen/web` (the whole suite)
- `npm run build:replay -w @the-unseen/web`, then `npm run e2e:replay -w @the-unseen/web`
- `node apps/cursed-shop/verify.mjs`

List the files you changed and print `Next: owner review`. If credits run low, stop after a whole item and say which item is next.
