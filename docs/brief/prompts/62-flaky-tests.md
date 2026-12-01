# Run 62: fix two flaky core integration tests without weakening them

On a teammate's Intel Mac (i7-1068NG7), two tests in `packages/core/tests/` fail intermittently, including on the code from before run 61. Run 60's full run passed both.

1. **`collectors-regressions.int.spec.ts` › "run 53b: an aria-hidden svg with thousands of newline-separated rects is mapped in under 2 s with no timeout".** Measured 2,070 ms and 2,761 ms against a fixed 2,000 ms limit.
2. **`determinism.int.spec.ts` › "two sequential audits of the same page are identical after normalisation".** The JSON is identical, but the screenshot SHA-256 alternates between exactly two values, `f2126a60…` and `58e06006…`, across runs on the same machine. The only escape today is `UNSEEN_ALLOW_SCREENSHOT_DRIFT=1`, which skips the comparison entirely.

**Rules:**
- **Never just raise a number or skip a check.** Each test must still catch the bug it was written for.
- Do not change production code unless your investigation shows a real bug. If it does, explain the bug.
- Do not change detectors, samples or the golden file. Do not commit or push.

## 1. The timing test
Run 53b fixed a regression where whitespace text nodes in huge SVGs made `buildDomAxMapping` blow up (quadratic work, then a timeout). Make the test prove that, independent of machine speed. For example:
- measure the same call on a small SVG (say 80 rects and 8 groups) and on the large one, then assert that the large-to-small ratio stays well below what quadratic growth would give;
- **or** count the work directly, for example by asserting how many text nodes reach the visibility or clip check.

Keep a generous absolute ceiling (for example 10 s) as a guard against hangs. Explain your choice in a comment. Then run it 5 times in a row (`--repeat-each 5`) and report all timings.

## 2. The screenshot determinism test
First **find out what differs**: decode both PNGs (add `pngjs` as a devDependency if needed) and report the size, the number of differing pixels, the bounding box of the difference and the largest channel delta. Use `UNSEEN_CHROMIUM_CHANNEL=chromium`, and run the test enough times to get both hashes.
- **If the difference is real nondeterminism in the product** (a caret, an animation, the timer dialog in mid-fade, a ghost, the time of day), fix the cause in the audit pipeline so the screenshots become byte-identical, and keep the byte comparison.
- **If it is sub-pixel font anti-aliasing** (small deltas on text edges only), replace the byte-equality assertion with a pixel comparison: same dimensions, and at most a tiny, justified fraction of pixels differing, each by a small channel delta. Name both thresholds as constants with a comment giving the measured values. Keep the byte comparison in the `auditHtml` determinism test if that one is stable. Update Req 12.6 in `.kiro/specs/audit-engine/requirements.md` and its design line to say exactly what is now guaranteed. Keep `UNSEEN_ALLOW_SCREENSHOT_DRIFT` working, or remove it if the new check makes it unnecessary, and say which you did.

Record both changes, with the measurements, in the Notes of `.kiro/specs/audit-engine/tasks.md`.

## At the end
With `UNSEEN_CHROMIUM_CHANNEL=chromium`, report:
- `npx playwright test collectors-regressions determinism --repeat-each 5` in `packages/core` (all must pass);
- `npm run typecheck` from the root;
- `npm run test:integration -w @the-unseen/core`;
- `npm test -w @the-unseen/core`.

List the files you changed and print `Next: owner review`.
