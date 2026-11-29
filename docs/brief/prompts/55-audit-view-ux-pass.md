# Run 55: audit-view UX pass from the judge review

Work in `apps/web/` only, plus `.kiro/specs/spirit-sight-ui/` where a requirement or design line must change to match. Do not edit `packages/`, `apps/cursed-shop/` or the recorded samples. Do not commit or push. Never weaken or change an existing expectation unless this prompt names it. The zero-haunting self-audit of the app's own pages must stay at zero on every route.

A simulated judge used the replay edition hands-on, and an independent check confirmed each problem below in the code. Fix exactly these; keep every other behaviour.

## 1. The four lenses are hard to find in Spirit Sight
`SpiritSightView.tsx` passes `<div className="sidebar-nav"><LensNav current="spirit"/></div>` as children of `HauntingSidebar`, which renders them after the group list, at the bottom of a sticky, scrolling sidebar (`spirit-sight.css` `.spirit-sidebar`). The other three lenses put `<div className="lens-bar"><LensNav/></div>` right under the title. Requirement 31.1 says the step bar is always visible.
- Render `<div className="lens-bar"><LensNav basePath={basePath} current="spirit" /></div>` as the first element of SpiritSightView, after `<HauntingListSkipLink />` and before `.spirit-toolbar`. Stop passing it to the sidebar (leave the optional `children` prop). Delete the unused `.sidebar-nav` rule.
- Update any test that counts Tab presses on Spirit Sight.

## 2. "Open Spirit Sight" gives no visible sign that it is on
Keep the accessible name `Open Spirit Sight` and `aria-pressed` exactly as they are (the name of a pressed toggle must not change, and about 17 e2e locators use it). Add a decorative inline SVG inside the button before the text, `aria-hidden="true"` and `focusable="false"`, using the existing `.icon` class: a closed eye when off, an open eye when on. No CSS `content`, no hidden text. Optionally strengthen the pressed style (for example an inset ecto shadow). Add one line about the icon to `design.md` near the "label remains 'Open Spirit Sight'" lines.

## 3. Severity words are never explained on screen
Wraith, Restless and Banished appear raw in the sidebar, the dialog and Daylight; only the Markdown export explains them, and "Banished" reads like "already fixed". Display only; do not rename the core severity values.
- Move the plain meanings into `utils/haunting-display.ts` as `SEVERITY_MEANING = { Wraith: 'critical', Restless: 'warning', Banished: 'minor' }`; `audit-markdown.ts` reuses it with byte-identical output.
- Under the score in `HauntingSidebar`, add `<p className="severity-key">Severity: Wraith = critical barrier · Restless = warning · Banished = minor issue (still present)</p>`, each word in its existing severity colour. Add the same key once in `DaylightReport` near the score.
- Under the score, add a muted line: `Lower is better. 0 means no hauntings found by automated checks.`
- In `HauntingDetailDialog`, add a separate sibling after the badge: `<span className="dialog-muted">(critical)</span>` and so on. Keep the text of `.severity-badge`, `.group-severity`, the Daylight severity cell and the overlay `aria-label` unchanged.

## 4. Spirit Sight markers have no visible name and no legend
- **Tooltip:** while an overlay button is hovered or focused, render one `<div className="overlay-tip">` inside `.overlay-buttons`, positioned above the button's box (below it when there is no room; clamped to the stage). Its text is the marker's label. Solid ink background, ecto border, bone text, `pointer-events: none`, no animation under reduced motion, **no** `aria-hidden` (visible text that is aria-hidden is a The Veiled haunting). The button keeps its `aria-label`.
- **Legend:** below `.spirit-toolbar`, a collapsed `<details className="overlay-legend"><summary>What the markers mean</summary>` listing each haunting's display name, a one-line plain meaning and a small decorative swatch (`aria-hidden`, no text) drawn with the overlay's own classes. Collapsed by default so nothing moves.

## 5. Two hauntings on the same kind of element read the same
In the checkout sample, both icon buttons read `Nameless Spirit: button, Restless` in the sidebar and overlay, and the dialog says `Affected element: button`. The offending HTML is mostly SVG path data.
- In `overlay-label.ts`, when the label falls back to the role or tag, add a location hint from `raw.domNodes` ancestors: the nearest `header`, `nav`, `main`, `footer`, `form`, `aside` or `[role=dialog]` (for example `button in header`). For links, add the `href` when it is not `#` or empty.
- Where two or more hauntings of one type still share a label, add ` (n of m)` in audit order, for example `Nameless Spirit: button in header (1 of 2), Restless`. Use the same element text in the dialog's "Affected element" and in the Kiro prompt's element line. Keep the `Name: element, Severity` shape (the e2e regex must still match) and the element part at 60 characters or fewer.
- In the dialog's offending-HTML section only, shorten SVG geometry attribute values longer than 24 characters (`d`, `points`) to `…` and add a muted note `SVG path data shortened.` Keep the full snippet in the Kiro prompt.

## 6. The decorative banner takes about a quarter of the screen
`.lens-banner img` is `clamp(7rem, 4rem + 9vw, 12rem)` plus a 1.5rem gilt frame: about 29% of a 1440×900 screen. Make it a slim strip: `height: clamp(4.5rem, 2.5rem + 5vw, 7.5rem)`, frame `1rem`, smaller bottom margin. Keep the painting ghost inside it and keep the banner on every lens (the painting-ghost tests expect it). Re-run the painting-ghost and ghost specs.

## 7. The header logo is clipped at 375 px
`.app-header` is a no-wrap flex row with `justify-content: flex-end`; at 375 px the content needs about 430 px, so the wordmark spills off the left edge, where it cannot be scrolled to. Add `flex-wrap: wrap`, and make Keyboard help icon-only at 30rem and below: the button gets `aria-label="Keyboard help"`, its text moves into `<span className="header-button-text">` hidden with `display: none` at that width, and the button keeps at least 2.75rem width. Add an e2e assertion at 375×812 on `/sample/cursed-shop-index` that the wordmark's left edge is at or right of 0.

## 8. The disabled URL form in the replay edition looks enabled
No CSS targets `:disabled`, so the replay form's disabled input and "Begin audit" button look live. In `global.css` only: `.field input:disabled` and `.button:disabled, .button-primary:disabled` get a dashed mist border, transparent or velvet background, mist text and `cursor: not-allowed`, and hover changes nothing. Use colour, not opacity, so the text stays readable. Do not style `[aria-disabled]` (the live form uses it while submitting). Do not change the replay note text.

## 9. The Whisper walk is slow and never names a haunting
- **Speeds:** `SPEED_OPTIONS` becomes `[0.5, 0.75, 1, 1.5, 2, 3]`. `whisperRate()` must still clamp the speech rate to 0.85 (speeds above 1× shorten pauses, as requirement 14.2 already says). In captions-only mode, scale the hold time: `max(1500, 60 × chars) / max(speed, 1)`, at least 500 ms. Update requirements 14.4 and 14.10 to match.
- **Jump to hauntings:** add a pure helper `hauntingStops(track, audit)` in `utils/whisper-walk.ts`. For each primary haunting, find the first track line whose `backendDOMNodeId` is in `haunting.nodeIds`; if none, fall back to the first spoken AX descendant of that node, then leave it out. Return sorted unique `{ index, hauntings }`, plus a count of the ones left out. Expose `jumpTo(index)` from `useWhisperPlayback`. Add "Previous haunting" and "Next haunting" buttons to the playback controls, disabled when there is no stop in that direction. Keep the existing buttons and labels.
- **Caption:** when the current line is a haunting stop, show `<p className="whisper-haunting">Haunting: <display name> (<severity>)</p>` in the caption area and give the highlight an `is-haunted` class with an existing accent colour. **Never change the spoken text**: it must stay what a screen reader says. Add the count to the end-of-walk status, for example `End of the walk: 234 announcements, 12 on haunted elements.`
- Tests: unit tests for `hauntingStops` (exact match, descendant fallback, no match) and the speed rules; an e2e step on `cursed-shop-index`: Next haunting moves the counter to the first stop and shows its haunting caption.

## 10. A failed sample refresh leaves files out of step
In `scripts/build-samples.mjs`, a full run writes the three shop samples and then audits kiro.dev; if that audit fails, the shop files are already rewritten but `index.json` is not. Split auditing from writing: audit every selected sample first (shop server only when needed, closed in `finally`), and only when all succeed, write the sample files and then `index.json` (full run) or merge (`--only`). If any audit throws, no file changes and the error names the sample. Add one line to `DEPLOY.md`: a run without `--only` needs kiro.dev to be reachable, and a failed run changes no files. Do not re-record any sample.

## At the end
With `UNSEEN_CHROMIUM_CHANNEL=chromium`, run one at a time and report pass counts: `npm run typecheck`, `npm test -w @the-unseen/web`, `npm run e2e -w @the-unseen/web` (the whole suite, not one file), `npm run build:replay -w @the-unseen/web` then `npm run e2e:replay -w @the-unseen/web`, and `node apps/cursed-shop/verify.mjs`. List the files you changed and print `Next: owner review`.
