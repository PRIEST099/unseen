# Run 57: deep links that return 200, and the empty gap on mobile Spirit Sight

Work in `apps/web/` only. Do not edit `packages/`, `apps/cursed-shop/` or the recorded samples. Do not commit or push. Never weaken or change an existing expectation unless this prompt names it. The zero-haunting self-audit must stay at zero on every route. Runs 55 and 56 are done; keep everything they added.

A teammate's judge-style review of the live replay edition (`docs/brief/review-notes/judge-review-teammate-2026-11-29.md`) found the two problems below.

## 1. Every replay deep link is served with HTTP 404
GitHub Pages has no route rewrites. `scripts/build-replay.mjs` copies `index.html` to `404.html`, so `/unseen/sample/<id>` and its lens sub-routes render the app, but with **status 404**. Link previews (Devpost, Slack, X) and some reviewers' tools treat the links as broken.

Fix in `scripts/build-replay.mjs`, `assembleReplay()`:
- For every sample id from `readSampleIds()`, write a copy of `index.html` to each of these paths, so Pages serves them with status 200:
  - `sample/<id>/index.html`
  - `sample/<id>/keyboard/index.html`
  - `sample/<id>/whisper/index.html`
  - `sample/<id>/daylight/index.html`

  These are the lens routes in `AuditResultView.tsx` (`LensRoute`).
- Keep writing `404.html` for unknown paths, which still go to `NotFoundView`.
- Asset URLs in `index.html` are absolute under the configured base (`/unseen/`), so a copy one or three folders deep must still load. Check this in the built output: no `./`-relative asset or `replay-data` URL in `index.html`. If there is one, fix the build config so all URLs are base-absolute, not the copies.
- Add a unit test for `assembleReplay` (temp directories, a tiny fake `index.html` and samples) that asserts the four files exist for each id and match `index.html` byte for byte.
- Add one e2e assertion to the replay suite: `page.goto('<base>sample/cursed-shop-checkout/keyboard')` returns a response with status 200, and the Keyboard walk heading is visible. The replay e2e server must serve directories by `index.html` the way Pages does. If it already falls back to `404.html` with a 200, make it return the real status so the test can fail.
- Add one line to `DEPLOY.md`: deep links are real files, so they return 200; only unknown paths use `404.html`.

## 2. An empty gap under "Open Spirit Sight" on mobile
At 375×812 there is about 100 px of empty space between the "Open Spirit Sight" toggle and "Audit another site" on `/sample/cursed-shop-checkout`. It is the toolbar's `.status-line`, which reserves room for two or three lines (`spirit-sight.css` around lines 21–35) even when it is empty.
- Keep the reason for the reservation: a status message appearing must not shift the layout (`takes-form.spec.ts` checks this).
- Fix it so the empty space is not visible as a gap, without layout shift. For example, overlay the status line in the reserved area so the following content does not depend on its height, or reserve the space only once a preview has started (a user action), when a shift is expected.
- Do not hide the status line from assistive tech. It is a live region.
- Add an e2e assertion at 375×812 that the gap between the toggle's bottom edge and the next visible control is at most 32 px before any preview, and keep the existing no-shift check passing.

## At the end
With `UNSEEN_CHROMIUM_CHANNEL=chromium`, run these one at a time and report the pass counts:
- `npm run typecheck`
- `npm test -w @the-unseen/web`
- `npm run e2e -w @the-unseen/web` (the whole suite)
- `npm run build:replay -w @the-unseen/web`, then `npm run e2e:replay -w @the-unseen/web`
- `node apps/cursed-shop/verify.mjs`

List the files you changed and print `Next: owner review`.
