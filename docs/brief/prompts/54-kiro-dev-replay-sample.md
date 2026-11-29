# Run 54: add the real kiro.dev audit to the replay edition

Work in `apps/web/` only. Do not edit `packages/`, `.kiro/` or `apps/cursed-shop/`. Do not commit or push. Never weaken or change an existing expectation, except the replay notice text and the sample-card count named below.

## Why
After runs 52–53c, THE UNSEEN's audit of https://kiro.dev is accurate: about 36 s, score 23, 4 hauntings (one The Veiled on the "Try Kiro Crew in action" demo, three Invisible Wanderer, one of them the Crew tab panel). The replay edition (https://priest099.github.io/unseen/) only shows our own haunted demo shop. Judges should be able to open the kiro.dev audit there with no install, the same way they open the shop samples.

## 1. Record one external sample without touching the shop samples
`apps/web/scripts/build-samples.mjs` re-records all three Cursed Shop samples from a local server. Those files were recorded on 25 November and the replay e2e tests depend on them, so they must stay **byte-for-byte unchanged**.

- Add a list of external samples next to `SAMPLES`, with one entry: id `kiro-dev`, URL `https://kiro.dev/`.
- Add an `--only <id>` argument (for example `npm run build-samples -w @the-unseen/web -- --only kiro-dev`). With `--only`, the script records just that sample (shop or external) and **merges** its entry into the existing `samples/index.json`: it replaces an entry with the same id or appends it at the end, and leaves every other entry and file as it was. Without `--only`, the script records every sample, shop and external, as before plus the new one. An unknown id is an error that names the known ids.
- An external sample is audited like any user's URL: through `auditAndClassify` **without** `allowPrivate`, so the SSRF guard applies, and with no local shop server. Its recorded URL is the real audited URL (`https://kiro.dev/`), not a relative path; keep `sampleDisplayUrl` for the shop samples only, and update its comment so it no longer reads as if every sample must be a domain we own.
- The sample's `name` is `kiro.dev (recorded <D Month YYYY>)`, using the date of the recording, for example `kiro.dev (recorded 29 November 2026)`.
- Do not start the shop server when only an external sample is recorded.
- Unit-test the merge and argument logic with a temporary directory (no browser): replace an existing id, append a new one, keep other entries and files untouched, reject an unknown id. Put the logic in a small exported helper so it can be tested like `sample-url.mjs`.

Then record it once: set `UNSEEN_CHROMIUM_CHANNEL=chromium`, run `npm run build -w @the-unseen/core`, then `npm run build-samples -w @the-unseen/web -- --only kiro-dev`. Report the score and the counts by type. Check with `git status` that the only changes in `apps/web/samples/` are the three new `kiro-dev*` files and the appended `index.json` entry.

## 2. The replay edition and the hosted app show it
- `REPLAY_NOTICE` in `src/client/utils/replay-config.ts` becomes: `This is the replay edition: pre-recorded audits of our haunted demo shop and of kiro.dev.` Update the unit test and the replay e2e test that quote it.
- The landing page now shows four sample cards. Make sure four cards lay out cleanly at 1920×1080, 1280×800 and 375×812 (no orphan card stretched across the row, no overflow), and that the kiro.dev card shows `kiro.dev` as its site, not "Cursed Shop (sample)".
- Every view (Spirit Sight, Keyboard walk, Whisper walk, Daylight) must open for `/sample/kiro-dev` in both the hosted app and the replay build. Exports must use `kiro.dev` in the file name.
- `apps/web/DEPLOY.md`, section "Refreshing the sample audits": document `--only`, and say that the kiro.dev sample is a dated snapshot of a site we do not control, re-recorded only on purpose.

## 3. Tests
- Replay e2e (`e2e-replay/`): the landing page shows 4 cards; opening the kiro.dev card shows the site as `kiro.dev` and at least one haunting in Spirit Sight; its Daylight view loads. Do not assert the exact score or counts, because a re-recording may differ.
- The existing self-audit e2e tests must still report zero hauntings on every route they cover. If the landing page with four cards is among them, it must stay at zero.
- Unit tests for the new helper, as above.

## At the end
With `UNSEEN_CHROMIUM_CHANNEL=chromium` set, run these one at a time and report the pass counts:
- `npm run typecheck`
- `npm test -w @the-unseen/web`
- `npm run e2e -w @the-unseen/web`
- `npm run build:replay -w @the-unseen/web`, then `npm run e2e:replay -w @the-unseen/web`
- `node apps/cursed-shop/verify.mjs` (from the repo root)

Then list the files you changed, give the recorded score and counts for kiro.dev, and print `Next: owner review`.
