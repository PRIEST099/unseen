# Run 58: two follow-ups to run 56

Work only in `packages/mcp/tests/__snapshots__/` and `.kiro/specs/haunting-classifier/tasks.md`. Do not change any code, detector, expectation or sample. Do not commit or push.

## 1. One MCP integration snapshot is stale
Run 56 intentionally changed the fix text in `packages/core/src/classifier/explanation.ts`. Run 56 never ran `npm run test:integration -w @the-unseen/mcp`. A teammate's check found 34 passing and 1 failing: `tests/tools.int.test.ts › the four tools over an in-memory MCP client › the summary for checkout.html matches the snapshot`.
- Run that suite, then read the snapshot diff. **Update the snapshot only if every changed line is a `- fix:` line whose new text is exactly run 56's new instruction text** ("Tie the field to its visible caption: …", "Name it after what it does (for example Search or Open cart), not what the icon looks like."). Use `npx vitest --run --config vitest.int.config.ts -u` from `packages/mcp`, then run the suite again without `-u`.
- If any other line differs (selectors, HTML, severities, counts, order), stop. Do not update the snapshot, and report the diff.

## 2. Record run 56's deviation in the spec Notes
Run 56 exported `classify` from `@the-unseen/core` (`packages/core/src/index.ts`, and listed it in `index.test.ts`) because `build-samples.mjs --refresh-text` needs it. That was not written to a spec Notes section. Add one dated bullet (2026-11-30) to the Notes section of `.kiro/specs/haunting-classifier/tasks.md` saying so. Add it at the end of the Notes, or create a `## Notes` heading if there is none.

## At the end
With `UNSEEN_CHROMIUM_CHANNEL=chromium`, run these and report the pass counts:
- `npm run test:integration -w @the-unseen/mcp` (expect 35/35)
- `npm test -w @the-unseen/mcp`

Show the snapshot diff you accepted, list the files you changed, and print `Next: owner review`.
