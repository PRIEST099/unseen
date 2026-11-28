# Run 53b: fixes from the review of run 53

This follows run 53; its rules still apply. Work in `packages/core/` only (do not edit `.kiro/` this time). Do not commit or push. Never weaken or change an existing expectation; the Cursed Shop golden counts and selectors stay exactly as they are.

An independent review of run 53 (each finding re-checked by a second reviewer) and a full test run confirmed these problems. Keep every behaviour that run 53 asked for; only fix what is listed.

## 1. Blocker: the descendant read makes the Tab walk far too slow
`StepRecorder.record()` (`runner/tab-walker.ts`, about line 146) calls `descendantStyles` on every step, revisits included, and `pageDriver.descendantStyles` (about lines 611–614) wraps every call in `withForcedFocusWithin`. That helper makes several CDP round-trips and forces `:focus-within` on up to 24 ancestors, invalidating style each time. Measured with `walkTabsWithErrors` in Chromium on a page of 170 nested links plus about 4,500 other nodes (close to kiro.dev's 171-step walk): **134 s now, against about 10 s without the descendant read** and 10.4 s with the read but without the forcing. Real audits have a 60 s limit (`FULL_AUDIT_TIMEOUT_MS`).

Fix, keeping section 1a's rules (one synchronous call, same node list for both reads, focus events swallowed, cap 50, no pre-walk baseline):
- **Read without forcing first.** `pageDriver.descendantStyles` calls `DESCENDANT_STYLES_FN` directly. Inside it, after `el.focus({ preventScroll: true })`, check that the element really has focus again. If it does not (for example a `:focus-within` submenu collapsed when focus left), return a marker such as `{ refocusFailed: true }`. Only then run the forced fallback inside `withForcedFocusWithin`: refocus with focus events swallowed and run `DESCENDANT_STYLES_FN` again. In both cases the walk must leave focus on the element. Keep the early `return []` when the element has no element descendants.
- **Read once per element.** Cache the result per element id in `StepRecorder`, as `baseline` already caches `unfocusedStyles`. A revisit reuses the cached result and never calls the driver again.
- **Tests:**
  - a focused element inside a `:focus-within`-revealed submenu, with its indicator on a child `<span>`: the descendant read still returns the span's two looks, and the next Tab press still moves to the next element;
  - a fake-driver unit test: an element visited twice calls `descendantStyles` once;
  - a performance guard: a generated page of 170 `<a href>` links, each nested 18 `<div>`s deep with 2 `<span>`s and an `<svg>`, plus about 4,500 filler `<p>`s. `walkTabsWithErrors` on it must finish in under 20 s in Chromium.

## 2. The mapping text walk now checks visibility of every whitespace-only text node
In `MAPPING_ROWS_FN` (`runner/collector-scripts.ts`, the text-walker loop around lines 226–231), `visibleBox` and `clipped` now run before the whitespace test, so a big aria-hidden SVG full of newline text nodes pays a style walk per node and can trip the 10 s chunk timeout. Test for blank text first: if the node is whitespace-only, do not call `visibleBox` or `clipped`; for an own-hidden row just append `' '` to the collected text (it is collapsed later), otherwise `continue`. Only non-blank nodes go through the visibility and clip checks. Everything else stays the same. **Test:** an inline SVG with deeply nested `<g>` elements and a few thousand newline-separated `<rect>`s; the mapping collection finishes in under 2 s with no chunk timeout.

## 3. A determinism test fails
`tests/determinism.int.spec.ts` fails because the new `elementPointerTargets` map is keyed by backend node ids, which differ between two audits, and `normalise()` does not re-key it. In `normalise()`, next to `elementCursorStyles: rekey(a.elementCursorStyles)`, add `elementPointerTargets: a.elementPointerTargets === undefined ? undefined : rekey(a.elementPointerTargets)`. Check whether any other new field (for example `focusSnapshot.descendants`) carries backend ids that need the same treatment. Then run `npx playwright test tests/determinism.int.spec.ts --repeat-each 4` from `packages/core`; all runs must pass.

## 4. Smaller fixes
- **2b on cut text.** `isPunctuationOnly` in `classifier/detectors/veiled-skips.ts` must return false when `visibleTextTruncated` is true, as 2c already does, because the full text is unknown. Unit test: `'{'.repeat(1000)` with `visibleTextTruncated: true` gives false; without the flag it gives true.
- **Missing comment.** In `types.ts`, the `visibleTextTruncated?` field needs the required comment: "visibleText was cut at 1000 characters. Absent in audits recorded before this field existed".
- **Described-visual lookup cost.** `hasDescribedVisual` scans every DOM node for siblings and every AX node per lookup. Build a per-audit index once (cached in a `WeakMap` keyed by the raw audit): AX node by backend id (prefer a non-ignored node, as `axByBackendId` does) and child ids by parent id. Use it in `hasDescribedVisual`, `isDescribedVisual`, `ancestorNamed` and `labelledFigure`. Behaviour must not change.
- **One more 2c test.** In `veiled.test.ts`, add a test where the hidden root is **nested** (not a direct child of `<body>`) and its text equals exposed text only in an unrelated branch, and a cousin variant where the matching text is a direct child of a sibling of the root's **parent**. Both are still reported.

## At the end
Set `UNSEEN_CHROMIUM_CHANNEL=chromium` in the environment, then run these one at a time and report the pass counts:
- `npm run typecheck`
- `npm test -w @the-unseen/core`
- `npm run test:integration -w @the-unseen/core`
- `npm test -w @the-unseen/mcp`
- `node apps/cursed-shop/verify.mjs` (from the repo root)
- `npm run build -w @the-unseen/core`

Then list the files you changed, and print `Next: owner review`.
