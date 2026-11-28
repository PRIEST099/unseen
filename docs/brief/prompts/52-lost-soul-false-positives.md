# Run 52: Lost Soul stops flagging links, hidden elements and `<head>`

Rules for this run:
- Work in `packages/core/` only. You may add a fixture page under `packages/core/tests/fixtures/pages/`.
- Do not commit or push.
- Do not touch `docs/brief/**`, `apps/cursed-shop/expected-hauntings.json`, `apps/` or `.kiro/`.
- Never weaken a test. The Cursed Shop golden counts must stay exactly as they are.

## The problem
An audit of a real site, https://kiro.dev, finishes in under 40 s and scores 99/100 with 64 hauntings. 38 of them are Lost Souls, and almost all of those are wrong:
- **36 of 38 have a zero-size box** (width or height 0). They are inside collapsed menus, a closed cookie dialog, and similar hidden parts of the page. Nobody can click an element that is not rendered, so nobody is locked out of it.
- **11 are `<a href="…">` links.** `.kiro/steering/hauntings.md` (section 4, Lost Soul) says a native interactive element, `<a href>` included, is never a Lost Soul. Today `isNativeInteractive` in `src/classifier/util.ts` treats an `<a href>` as native only when its AX role is `link`. A hidden link is ignored in the AX tree, has no role, and so slips through.
- **One is the page's `<head>` element**, which has a click listener on it.

Lost Soul means "a user can click this, but a keyboard user can never reach it." Each case above breaks that meaning.

## The fix
In `src/classifier/detectors/lost-soul.ts` (and `util.ts` only if needed), a candidate is **not** a Lost Soul when any of these is true:
1. **It is an `<a>` with an `href` attribute**, whatever its AX role. This is the steering rule, word for word. Apply it both to the candidate itself and to the existing "inside or containing a native interactive element" skip rule. Keep the existing unit tests in `util.test.ts` passing unchanged.
2. **It has a bounding box whose width or height is 0.** Use `raw.boundingBoxes` (`findBox`). If the element has **no box at all** (for example, it was added to the page after the boxes were collected), keep today's behaviour: do not skip it for that reason.
3. **It is `<html>`, `<head>` or `<body>`, or any element inside `<head>`.** A listener there is page-level event delegation, not a control.

Keep the order the detector uses today: first drop every candidate that does not qualify, then keep only the outermost of the rest. That way a skipped ancestor can never hide a visible clickable child.

Do not edit `.kiro/`. These three skips follow from the existing steering rule: a native interactive element is excluded, and "clickable" means the element is rendered. Add a short code comment that cites `hauntings.md` section 4.

## Tests
- **Unit tests** in `src/classifier/detectors/lost-soul.test.ts`, one per skip:
  - an `<a href>` with a click handler and **no** AX node or an ignored AX node is not a Lost Soul;
  - a `<div>` with a click handler and a box of width 0, and another with height 0, are not Lost Souls;
  - a `<div>` with a click handler and **no** box at all is still a Lost Soul;
  - `<head>` and `<body>` with click handlers are not Lost Souls;
  - an ancestor `<div>` with a click handler and a height of 0, holding a child `<div>` with a click handler and a normal box: the child is reported, the ancestor is not.
- **A regression fixture page**, `tests/fixtures/pages/lost-soul-hidden.html`, with a test in `tests/real-world-pages.int.spec.ts`. The page holds:
  - a `display: none` menu with a clickable `<div id="hiddenmenu">` and a clickable `<a id="hiddenlink" href="/x">` inside;
  - a closed `<dialog>` holding a clickable `<h3 id="dialogheading">`;
  - a click listener on `document.head` and one on `document.body`;
  - one visible clickable `<div id="visiblesoul">Open</div>` (not focusable, no role): the **only** Lost Soul expected.
  The test asserts that the Lost Soul ids are exactly `['visiblesoul']`.
- Keep the golden test (`src/classifier/golden.test.ts`) and the Cursed Shop verifier exact.
- Run `npm run build -w @the-unseen/core` at the end so `dist/` matches the source (the web server imports it).

## At the end
Set `UNSEEN_CHROMIUM_CHANNEL=chromium` in the environment, then run these one at a time and report the pass counts:
- `npm run typecheck`
- `npm test -w @the-unseen/core`
- `npm run test:integration -w @the-unseen/core`
- `npm test -w @the-unseen/mcp`
- `node apps/cursed-shop/verify.mjs` (from the repo root)

Then list the files you changed, and print `Next: owner review`.
