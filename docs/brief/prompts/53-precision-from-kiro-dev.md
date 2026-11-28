# Run 53: precision fixes found by checking kiro.dev by hand

This follows run 52; its rules still apply.
- Work in `packages/core/` and in `.kiro/steering/hauntings.md` (sections 4, 6 and 10 only).
- Do not commit or push.
- Do not touch `docs/brief/**`, `apps/` (including `apps/cursed-shop/expected-hauntings.json`), `packages/mcp/` or any other `.kiro/` file.
- Never weaken a test. The Cursed Shop golden counts and selectors must stay exactly as they are. If a change below would alter them, stop and report which rule and which selector, instead of changing an expectation.

**New collected data is optional.**
- Every new field (descendant focus styles, clip data, hidden-root text, `pointer-events`) is optional in `types.ts`. Comment each one as `engine?` is commented: "absent in audits recorded before this field existed". `inert` is just another entry in `DOM_ATTR_NAMES`.
- Keep `schemaVersion` at "1". Never throw on a missing field.
- When a field is missing, its new rule does not apply:
  - no descendant data: only the focused element is judged;
  - no clip data: the node is not clipped;
  - no text: 2b and the equal-text part of 2c do not skip;
  - no `pointer-events` value: 3a does not skip;
  - no `inert` attribute: the element is not inert.
- Do not edit or re-record `packages/core/tests/fixtures/raw/*`. Those recordings must still classify to the same golden counts and selectors.
- `packages/mcp/src/pure/synthetic-raw.ts` must still type-check without edits.
- The samples in `apps/web/samples/*.json` must still load.

## Why
After run 52, THE UNSEEN reports 29 hauntings on https://kiro.dev. Each one was checked by hand on the live site in a real browser at 1280×900. Each finding judged real was re-tested by a second, independent check. **Two are real:**
- **The Veiled:** the "Try Kiro Crew in action" hero demo is `aria-hidden="true"`, but a mouse can click its session buttons and they work. Because they are `tabindex="-1"`, a keyboard user can never reach them, and a screen reader hears nothing.
- **Invisible Wanderer:** the Crew `role="tabpanel"` has `tabindex="0"` and `focus-visible:outline-none`. Its outline is transparent, so focus seems to vanish for one Tab press.

**The other 27 were not judged real failures:**
- 21 of them fall into the patterns below.
- 4 are hidden labels on a diagram (#12–15, handled by the last bullet of 2c).
- 2 are expected to stay reported: the sr-only `<input aria-label="Message Kiro CLI">` fields, whose only focus cue is a blinking caret on another element. With reduced motion, or with the tool's own `animation: none`, nothing visible changes. Do not add or widen any rule to clear them, and do not put them in the fixture page.

Each pattern is common on modern sites (Tailwind, Radix, React), so fix the rule, not the site.

## 1. Invisible Wanderer (section 6)
**a. An indicator drawn on a descendant counts.** The kiro.dev "Crew" `role="tab"` button sets `outline: none` on itself. Its child `<span>` gets a 2px purple outline through Tailwind's `group-focus-visible:`, plainly visible at about 5:1. The tab walker compares styles on the focused element only. It must also compare the focused element's element descendants (cap: the first 50 in document order).

*How to read the descendants.* Read both looks in one synchronous page function, during the step that records the focused element:
1. Read every descendant's focused look.
2. Blur the element with focus events swallowed, the way `UNFOCUSED_STYLES_FN` does inside `withForcedFocusWithin`.
3. Read the same descendant nodes again.
4. Focus the element again.

Iterate the same node list for both reads, so each pair is the same node. Never pair by list position across separate reads. Never use the pre-walk baseline for descendants, so changes that page scripts make over time cannot count. Reuse `readStyles`, so each descendant gets its own `adjacent-background-color`. Store them as an optional `focusSnapshot.descendants`, keeping only descendants where at least one property differs, so the raw audit stays small.

*When a descendant counts.* It must be rendered in its focused look: width and height of at least 1px, `checkVisibility({ opacityProperty: true, visibilityProperty: true })` true, and not clipped to nothing (2a). It makes the indicator visible when either of these holds:
- (a) holds for its focused look and does not hold for its unfocused look;
- (b), (c) or (d) holds between its unfocused and focused looks.

A descendant that is not rendered in its unfocused look counts when (a) or (b) holds for its focused look. A descendant whose properties are the same in both looks never counts, even with a visible outline. Do not call `hasVisibleIndicator` on a descendant as it stands: its outline check ignores `before`.

**b. The browser's own focus ring counts, unless it cannot be seen.** When `outline-style` is `auto` and `outline-width` is at least 1px, Chromium paints a two-tone ring: a dark inner ring plus a white outer halo. The single computed `outline-color` does not describe that ring. On kiro.dev's bottom call-to-action buttons, the dark ring measured 2.85:1 against the purple section and was flagged, but the ring is obvious on screen.

Treat `outline-style: auto` with a width of 1px or more as visible only when both of these hold:
- the outline colour's alpha is above 0;
- the focused element is not clipped to nothing (as defined in 2a).

Record the second as a field on each tab step, for example `focusSnapshot.after['clipped-to-nothing']`. In every other case, apply condition (a) unchanged. Do not treat a clipped element as invisible in itself: its indicator may be drawn on a sibling label.

Update section 6 of `hauntings.md` to say both 1a and 1b, in the same table style.

## 2. The Veiled (section 10)
**Scope.**
- Rules 2a to 2d apply only to a hidden root whose `DomAxMapping` row has `isFocusable: false` and `containsFocusable: false`. The collector does not count `tabindex="-1"` as focusable, so kiro.dev's demo buttons fall under these rules.
- A root that is focusable, or contains a focusable element, is rule (a). It is reported exactly as today, whatever 2a to 2d say. This keeps the Cursed Shop `.promo-strip` (index) and `.promo-banner` (checkout), which contain an `<a href>`.
- Choose hidden roots exactly as today (the outermost aria-hidden or presentational element with content, `roots` in `veiled.ts`), then apply 2a to 2d to each root. Skipping a root skips its whole subtree: an aria-hidden element nested inside a skipped root must never become a root of its own.
- 2d never creates a new candidate. It only decides whether a root that is already a candidate (visible text, or a focusable element) may be skipped.

**Data for 2b and 2c.**
- In the in-page mapping script, add an optional `visibleText?: string` to each row whose own element has `aria-hidden="true"` or `role="presentation"`/`"none"` and whose `hasVisibleText` is true. Do not add it to rows that are only inside a hidden subtree.
- The value is the `nodeValue`s of the element's descendant text nodes whose parent element passes the same `visibleBox` check that `hasVisibleText` uses, joined in document order with no separator. Collapse runs of whitespace to one space, then trim.
- Store at most 1000 characters. If the text was longer, also set `visibleTextTruncated: true`.
- Never derive text from `outerHTMLSnippet`.

**a. Clipped content is not "visually present".** kiro.dev has `<div class="faq-crawler-content sr-only" aria-hidden="true">` copies of its FAQ for crawlers, 1×1 and clipped, so nobody sees them.
- Compute clipping page-side in the mapping script, not inside `visibleBox` (that would drop the row, and the classifier could not see or test it). Record it as an optional `clipped?: boolean` on the row, and copy it through in `collectors.ts`.
- `clipped` is true when the element, or any ancestor:
  - is absolutely or fixed positioned, with a computed `clip` that is a zero-area rect; or
  - has a computed `clip-path` of `inset(50%)` or larger; or
  - has a border box of at most 1×1 px, with `overflow` (x or y) `hidden` or `clip`.
- Use the same test when deciding whether a text node's parent counts toward `hasVisibleText` and `visibleText`.
- Skip a root whose row has `clipped: true`. A clipped root cannot be operated with a mouse, so 2d does not bring it back.

**b. Punctuation alone is decorative.** kiro.dev wraps "Blog" as `<span aria-hidden="true">{</span><span>Blog</span><span aria-hidden="true">}</span>`. Hiding the braces is correct: a screen reader would otherwise say "left brace".
- Hidden text counts as decorative when all its non-whitespace characters are punctuation or math symbols (Unicode `\p{P}` or `\p{Sm}`, for example `{ } | • · — → »`). It does not count as "visible non-whitespace text".
- Other symbols (`\p{So}`, `\p{Sc}`, `\p{Sk}`: ★ ✓ ✗ €, emoji) still count, because ratings, check marks and status icons carry meaning.

**c. A hidden visual with a matching text alternative is correct practice.** Skip the root in any of these cases:
- **Same text, nearby.** The hidden text, compared after lower-casing and removing all whitespace from both sides, **equals** one of the following. Compare only when both sides are non-empty and `visibleTextTruncated` is not set.
  - The accessible name of a non-ignored ancestor. Example: a heading whose letters are animated in hidden spans, while the heading's name is "Ship quality software".
  - The name or text of a non-ignored AX node whose DOM node is an element sibling of the hidden root (same parent), or a direct child of such a sibling. Example: a `<span class="sr-only">` copy placed right next to it.

  Do not search the rest of the page: short strings such as "Free" or "Small" often appear elsewhere for unrelated reasons.
- **The visual is described.** The hidden root's nearest non-hidden ancestor, or a sibling of the hidden root, has all three of:
  - the AX role `img`, `image` or `figure` (CDP reports `role="img"` as `image`, as `hollow-portrait.ts` already handles);
  - a non-empty accessible name;
  - a non-empty accessible description (for example from `aria-describedby`).

  A name without a description does not count, and neither does a labelled `figure` further up. On kiro.dev each animated section demo sits next to a `role="img"` element with an `aria-label` and an `aria-describedby` narrative.
- **A labelled figure carries the same words.** The hidden root is inside a `<figure>` (or `role="figure"`) with a non-empty accessible name, within 4 ancestor levels. Inside that same figure, a non-ignored text node's text contains the hidden text as a whole-word sequence, case-insensitive (for example the hidden label `Small` and the exposed sr-only `From Triage: Small`). Look only inside that figure, never in the rest of the page.

**d. Mouse-operable controls inside a hidden root still make it a haunting.** This is the real kiro.dev failure, so 2b and 2c must not hide it. A candidate root is reported, whatever 2b or 2c say, when its subtree contains an element a mouse can operate:
- a node with a click listener (from `eventListenerSignals`) that passes the pointer-events check from 3a; or
- a native `<button>`, `<a href>`, `<input>`, `<select>` or `<textarea>` that is not `disabled`.

In both cases, the element must not be `inert`, by its own attribute or an ancestor's.
- **Exception: a keyboard equivalent is laid over it.** A DOM sibling of the hidden root (same parent) contains at least one element in the Tab walk, and the intersection of that sibling's bounding box with the hidden root's box covers at least 90% of the hidden root's box area. Use `raw.boundingBoxes`. If either box is missing, or the hidden root's box has zero area, the sibling does not count. A sibling beside the root, such as a header, a footer or a "Learn more" link, does not count.
  - kiro.dev's six section demos each have a `[data-demo-controls]` overlay with the demo's exact box and real tabbable buttons, so they are skipped.
  - The hero demo's overlay covers it exactly but holds no tabbable element, so the hero stays a haunting.
- When none of the mouse-operable elements is in the Tab walk, the explanation must say the controls work with a mouse but cannot be reached by keyboard or heard by a screen reader. Do not change The Veiled's WCAG list.

Update section 10 of `hauntings.md`. Keep the existing "Purely decorative hidden graphics…" sentence, and add the scope rule and 2a to 2d after it.

## 3. Lost Soul (section 4)
**a. Something nobody can point at cannot be clicked.** kiro.dev's `[data-demo-controls]` overlay is `pointer-events: none` and empty, yet it has click listeners, because React attaches its delegated listeners to every root container. Next to the cursor styles that are already collected, collect one boolean per listener node: whether the node itself, or any of its element descendants, has a computed `pointer-events` other than `none`. Stop at the first match. Skip a candidate only when this boolean is false. A `pointer-events: none` container still receives clicks that bubble up from a `pointer-events: auto` child, so that container stays a candidate.

**b. Clickable content inside a hidden demo that has a keyboard overlay.** Two kiro.dev Lost Souls are terminal windows inside hidden demos. Each demo's sibling overlay offers the same actions by keyboard.
- Skip a candidate when it, or its nearest ancestor, is `aria-hidden="true"`, and that hidden root meets the keyboard-overlay exception in 2d.
- Every other candidate inside `aria-hidden` stays a Lost Soul. That includes clickable hidden icons, which The Veiled does not report because they have no text and no focusable element.

Update section 4 of `hauntings.md`.

## Tests
**Unit tests,** one per rule, each with a positive control that is still reported:
- **1a.**
  - A child whose outline appears on focus is visible.
  - A child whose styles do not change is not.
  - A child with the same visible outline in both looks is not.
  - A focusable panel stays reported when its child's background is changed from white to black by a document `keydown` listener, so the change happens after the walk starts but not because of focus.

  Give `step()` in `tests/classifier/builders.ts` an optional `descendants` argument.
- **1b.**
  - `outline: auto 1px` in rgb(16,16,16) on the adjacent background rgb(113,56,204) is visible.
  - `outline: 0` is not.
  - `outline: auto 1px` in rgba(0,0,0,0) is not.
  - The same auto outline on an element clipped to nothing, against rgb(113,56,204), is not.
  - The same clipped element against white is still visible, because it passes (a).
- **2a.**
  - Unit test: a row with `hasAxNode: false, ariaHidden: true, hasVisibleText: true, clipped: true` is skipped.
  - Unit test: the same row with `clipped: false` is reported.
  - Unit test: the same row with `clipped: true, containsFocusable: true` is still reported.
  - In `tests/collectors.int.spec.ts`: an aria-hidden block styled as sr-only (position absolute, 1×1, overflow hidden, `clip: rect(0 0 0 0)`) gets `clipped: true`, and the same block unstyled gets `false`.
- **2b.**
  - `{` is skipped.
  - `{a}` is reported.
  - `★★★★☆` is reported.
- **2c.**
  - The ancestor-name case is skipped.
  - The sr-only sibling copy is skipped.
  - A sibling `role="img"` with a name and a description is skipped.
  - A hidden label inside a named `<figure>` whose words appear in an exposed text node in the same figure is skipped.
  - A near-miss substring is still reported.
  - A `role="img"` with a name but no description is still reported.
  - A root whose text matches exposed text only elsewhere on the page is still reported, including when the root is a direct child of `<body>`.
  - An outer root skipped by 2c that contains a nested aria-hidden span with text yields no haunting.
- **2d.**
  - A root holding a non-inert `<button tabindex="-1">` with no tabbable sibling is reported, even with a described-visual sibling.
  - With an absolutely positioned sibling overlay that covers the root and holds a tabbable button, it is skipped.
  - With a tabbable link in a sibling that does not overlap the root, it is still reported.
  - With `inert` on the button, it is skipped.
  - A root holding a plain `<button>` (default tabindex) is still reported even with an overlay, because that is rule (a).
- **3a.**
  - A `pointer-events: none` listener node whose descendants are all `none` (or which has none) is skipped.
  - A `pointer-events: none` container with a click listener and a `pointer-events: auto` child `<div>` is still reported.
- **3b.**
  - A clickable node inside an aria-hidden root that has a covering tabbable overlay is skipped.
  - A clickable `<div aria-hidden="true">` holding only an `<svg>`, with no tabbable sibling, is still one Lost Soul.

**One fixture page,** `tests/fixtures/pages/kiro-dev-patterns.html`, that reproduces the patterns in sections 1 to 3. Write it from scratch; do not copy kiro.dev's markup.
- Give every control inside a hidden demo `tabindex="-1"`, as kiro.dev does.
- Position each keyboard overlay absolutely over its demo (`inset: 0`), so its box covers the hidden root.
- It contains exactly two real problems:
  - a hidden hero demo with clickable `tabindex="-1"` controls and an empty overlay;
  - a `tabindex="0"` panel with a transparent focus outline, whose child changes on a `keydown` listener as in the 1a test.

Add a test in `tests/real-world-pages.int.spec.ts` asserting that the page's hauntings are exactly one The Veiled (the hero) and one Invisible Wanderer (the panel).

Keep `golden.test.ts` and the Cursed Shop verifier exact.

## At the end
Set `UNSEEN_CHROMIUM_CHANNEL=chromium` in the environment, then run these one at a time and report the pass counts:
- `npm run typecheck`
- `npm test -w @the-unseen/core`
- `npm run test:integration -w @the-unseen/core`
- `npm test -w @the-unseen/mcp`
- `node apps/cursed-shop/verify.mjs` (from the repo root)
- `npm run build -w @the-unseen/core`

Then list the files you changed, and print `Next: owner review`.
