---
inclusion: always
---

# THE UNSEEN — Haunting Taxonomy

This file is the **single source of truth** for haunting definitions, severity rules, the Haunting Score algorithm, and speech announcement rules. All generated code must follow these specifications exactly. When a rule here conflicts with a spec or a comment in code, this file wins.

---

## Haunting definitions

Each haunting maps to a WCAG 2.2 success criterion. No haunting may be decorative or invented; every one must be derivable from the data sources listed.

### 1. Nameless Spirit

| Field | Value |
|-------|-------|
| **Detection rule** | An AX node has an interactive role AND its computed accessible name is empty (zero-length string after trimming) |
| **Interactive roles** | `button`, `link`, `menuitem`, `menuitemcheckbox`, `menuitemradio`, `tab`, `checkbox`, `radio`, `switch`, `option`, `combobox`, `listbox`, `treeitem`, `gridcell` |
| **Data source** | CDP `Accessibility.getFullAXTree` — use `role.value` and `name.value` |
| **Visual** | Element becomes a faceless translucent ghost; its label text fades out |
| **Sound** | Whispers only the role: e.g. `"button"` |
| **WCAG** | 4.1.2 (Name, Role, Value), 2.4.4 (Link Purpose), 1.1.1 (image buttons) |

### 2. Hollow Portrait

| Field | Value |
|-------|-------|
| **Detection rule** | AX node has role `img` or `image` (CDP reports `image` for `<img>` and `<svg role="img">`) AND the accessible name is empty AND `alt` is not explicitly set to `""` (decorative). An `<img alt="">` is intentionally decorative and must NOT be flagged. Treat `img` and `image` as equivalent everywhere in this codebase. |
| **Additional exclusions** | Also skip images with `role="presentation"` or `role="none"`, and images excluded from the AX tree via `aria-hidden="true"` — unless the image is the sole content of a `<button>` or `<a href>`, in which case the parent element is a Nameless Spirit (haunting #1) and should be reported there instead. For inline `<svg>`: flag only when the SVG has an explicit `role="img"` attribute, or when it is the sole content of a link or button (parent is the Nameless Spirit, not the SVG). Inline SVG icons inside an already-named control must NOT be flagged. |
| **Data source** | CDP AX tree for role and name; DOM attribute check for `alt=""` exclusion |
| **Visual** | Image goes hollow-eyed and desaturated |
| **Sound** | `"unlabelled graphic"` followed by the filename extracted from the `src` attribute (last path segment, no query string) |
| **WCAG** | 1.1.1 (Non-text Content) |

### 3. The Fog

| Field | Value |
|-------|-------|
| **Detection rule** | Text contrast ratio below 4.5:1 for normal text, or below 3:1 for large text (≥18pt / ≥14pt bold). Contrast ratio computed per WCAG 2.x relative luminance formula. |
| **Data source** | Computed styles (`color`, `background-color`) collected via `page.evaluate` for each text node. If the background is transparent or a gradient, walk up the DOM to find the effective background. |
| **Uncertain backgrounds** | If the effective background is an image, gradient, or semi-transparent overlay that cannot be resolved to a single colour, mark the text node `contrastUncertain: true` and do **not** flag it as a haunting — same treatment as axe "incomplete". Show such nodes in Daylight mode as "needs manual check", never as a haunting. |
| **Visual** | A fog overlay on the text element; density proportional to the contrast deficit (more deficit = denser fog) |
| **Sound** | None |
| **WCAG** | 1.4.3 (Contrast Minimum) |
| **Note** | Do not flag text that is disabled (`aria-disabled`, `:disabled`), decorative (empty alt, role none/presentation), or inside the focus indicator only. |

### 4. Lost Soul

| Field | Value |
|-------|-------|
| **Detection rule** | An element has a click event handler (detected via CDP `DOMDebugger.getEventListeners` for `click`, `mousedown`, `pointerdown`, or `pointerup`) AND is not reachable by Tab (not in the Tab walk sequence) AND does not have an interactive ARIA role AND is not a native interactive element (`<button>`, `<a href>`, `<input>`, `<select>`, `<textarea>`, `<summary>`, `[contenteditable]`). A `cursor: pointer` computed style may be used as a supporting signal only — never as the sole trigger, because the property is inherited by descendants and would flood results. |
| **Outermost rule** | Report only the **outermost** qualifying element. If a child and its ancestor both match, report the ancestor and suppress the child. |
| **Skip rule** | Skip any element that is inside a native interactive element OR that contains a native interactive element as a descendant. |
| **Nobody can point at it (3a)** | Skip a candidate when neither the element itself nor any of its element descendants has a computed `pointer-events` other than `none` (the collector records one boolean per listener node). A `pointer-events: none` container still receives clicks that bubble up from a `pointer-events: auto` child, so it stays a candidate. If the collector recorded no `pointer-events` value, nothing is skipped. Example: React attaches delegated listeners to every root container, including an empty `pointer-events: none` overlay. |
| **Hidden demo with a keyboard overlay (3b)** | Skip a candidate when it, or its nearest ancestor, is `aria-hidden="true"` and that hidden root meets the keyboard-overlay exception of The Veiled (#10, rule 2d): a DOM sibling of the hidden root contains an element in the Tab walk and covers at least 90% of the root's box. Every other candidate inside `aria-hidden` stays a Lost Soul, including clickable hidden icons, which The Veiled does not report because they have no text and no focusable element. |
| **Data source** | Tab walk sequence from `runner/tab-walker.ts`; CDP `DOMDebugger.getEventListeners`; computed styles; CDP AX tree roles |
| **Visual** | A soul trapped behind glass; the Tab path ghost walks straight past it |
| **Sound** | None |
| **WCAG** | 2.1.1 (Keyboard), 4.1.2 (Name, Role, Value) |

### 5. Cursed Loop

| Field | Value |
|-------|-------|
| **Detection rule** | The Tab walk visits a focus cycle (the same element appears twice in the Tab sequence) **before** all focusable elements have been visited at least once, AND pressing `Escape` then `Shift+Tab` does not move focus outside the cycle. If either key sequence breaks out of the cycle, it is NOT a trap — a closable modal with `aria-modal="true"` that lets the user press `Escape` is compliant with 2.1.2. A cycle that includes all focusables (e.g. a small widget with intentional roving tabindex) is also NOT a trap. |
| **Walk cap** | Cap the Tab walk at `focusableCount * 2 + 10` steps. Treat focus moving to `body` or the document/browser chrome as the natural end of the walk, not a cycle. |
| **Escapable cycle handling** | When the escape test moves focus out of a cycle, mark the cycle `escapable: true`, **reset cycle detection** (segment the walk at that point), and continue walking from the new focus position so that elements later in the page (footers, etc.) are still visited. The step cap applies to the whole walk, not each segment. |
| **Walk start timing** | Start the Tab walk only after `networkidle` plus a **1500 ms settle window**, so that dialogs that open on a timer (e.g. newsletter popups) are present when the walk begins. Record the timestamp when the walk started as `walkStartedAtMs` in the raw data. |
| **Data source** | `runner/tab-walker.ts` — cycle detection on focus order; escape-testing via `Keyboard.press('Escape')` then `Keyboard.press('Shift+Tab')` after a cycle is detected |
| **Visual** | A glowing red cursed circle around the trapped region; the walking ghost gets stuck |
| **Sound** | A repeating chime while the ghost is trapped |
| **WCAG** | 2.1.2 (No Keyboard Trap) |

### 6. Invisible Wanderer

| Field | Value |
|-------|-------|
| **Detection rule** | An element is in the Tab walk sequence AND the computed focus indicator is not visible after a real Tab keypress (`:focus-visible`). Before reading any focus styles, inject `*,*::before,*::after{transition:none!important;animation:none!important}` into the page so that transition values do not interfere with the before/after comparison. |
| **Visible indicator definition** | An indicator is visible if, after a real Tab focus, **at least one** of the following holds: **(a)** `outline-style` ≠ `none` AND `outline-width` ≥ 1px AND the outline colour has ≥ 3:1 contrast against the background adjacent to the element; **(b)** `box-shadow` changed to a non-transparent shadow with ≥ 3:1 contrast against the adjacent background; **(c)** `border-color` or `background-color` changed and the contrast between the before and after colours is ≥ 3:1; **(d)** `text-decoration` changed (e.g. underline added). |
| **Chromium quirk** | Ignore `outline-offset`, `outline-width`, and `outline-color` deltas when `outline-style` is `none` — Chromium's UA `:focus-visible` rule sets `outline-offset: 1px` even under `outline: none`, which would cause false positives. A white outline on a white background is invisible and must be flagged. |
| **Descendant indicator (1a)** | An indicator drawn on a descendant counts (Tailwind's `group-focus-visible:`, Radix, React). The walker also compares the focused element's element descendants (the first 50 in document order). Both looks are read in one synchronous page call during the step: read every descendant focused, blur the element with focus events swallowed, read the same nodes again, focus the element again. The pre-walk baseline is never used for descendants, so changes page scripts make over time cannot count. Only descendants whose look differs are stored (`focusSnapshot.descendants`). A descendant counts only if it is rendered in its focused look (width and height ≥ 1px, `checkVisibility({ opacityProperty: true, visibilityProperty: true })`, and not clipped to nothing) and either **(a)** holds for its focused look and not for its unfocused look, or **(b)**, **(c)** or **(d)** holds between its unfocused and focused looks. A descendant not rendered in its unfocused look counts when (a) or (b) holds for its focused look. A descendant whose properties are the same in both looks never counts, even with a visible outline. Without descendant data only the focused element is judged. |
| **Browser focus ring (1b)** | `outline-style: auto` with `outline-width` ≥ 1px counts as visible when the outline colour's alpha is above 0 and the focused element is not clipped to nothing (`focusSnapshot.after['clipped-to-nothing']`). Chromium paints a two-tone ring (dark inner ring, white outer halo), which the single computed `outline-color` does not describe, so condition (a) is not applied to it. Otherwise (a) applies unchanged: a clipped element is not invisible in itself, because its indicator may be drawn on a sibling label. An element is clipped to nothing when it or an ancestor is absolutely or fixed positioned with a zero-area `clip` rect, has a `clip-path` of `inset(50%)` or larger, or has a border box of at most 1×1px with `overflow` `hidden` or `clip`. |
| **Data source** | Computed styles collected by `runner/tab-walker.ts` on each focused element: compare `outline-style`, `outline-width`, `outline-color`, `box-shadow`, `border-color`, `background-color`, and `text-decoration` before vs. after focus |
| **Visual** | Ghost footsteps with no accompanying light |
| **Sound** | None |
| **WCAG** | **2.4.7 Focus Visible (AA)** — primary mapping. Reference 2.4.13 Focus Appearance (AAA) as guidance only. (Note: 2.4.11 is "Focus Not Obscured", not Focus Appearance — do not cite it here.) |

### 7. Whispering Field

| Field | Value |
|-------|-------|
| **Detection rule** | An AX node has role `textbox`, `searchbox`, `spinbutton`, `slider`, or `combobox` AND either: **(a)** the computed accessible name is empty, **or** **(b)** the winning name source in CDP `name.sources` is the `placeholder` attribute (i.e. no `<label>`, `aria-label`, `aria-labelledby`, or `title` supplied the name). A placeholder is not an accessible label: it disappears on input, has low contrast in most UAs, and fails WCAG 3.3.2 / 1.3.1 technique F68. |
| **Data source** | CDP AX tree — `role.value`, `name.value`, and `name.sources` |
| **Visual** | A form field with a ghostly mouth and no words |
| **Sound** | For case (a) — empty name: `"edit text, blank"` (or the appropriate role name: `"search, blank"`, etc.). For case (b) — placeholder-only name: `"<placeholder text>, edit text"`, with a UI note that the name vanishes once the user types. |
| **WCAG** | 1.3.1 (Info and Relationships), 3.3.2 (Labels or Instructions), 4.1.2 (Name, Role, Value) |

### 8. Silent Tongue

| Field | Value |
|-------|-------|
| **Detection rule** | The `<html>` element has no `lang` attribute, OR the `lang` attribute value is not a valid BCP 47 language tag (at minimum a primary subtag of 2–3 letters, e.g. `en`, `fr`, `en-US`) |
| **Data source** | DOM attribute; validate with a BCP 47 primary-subtag regex: `/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/` |
| **Visual** | A page-level banner: the spirits speak a garbled tongue |
| **Sound** | A garbled whisper |
| **WCAG** | 3.1.1 (Language of Page) |

### 9. Shattered Order

| Field | Value |
|-------|-------|
| **Detection rule** | Each of the following is a separate instance with its own `kind` field: **(a)** `kind: "no-h1"` — the page has no `<h1>` element; **(b)** `kind: "heading-skip"` — heading levels skip (e.g. `<h1>` → `<h3>` with no `<h2>`); **(c)** `kind: "no-main"` — no `main` landmark is present (`<main>` or an element with `role="main"`). The old "no landmarks at all" condition is replaced by the specific `no-main` check. |
| **Data source** | DOM structure — collect all heading elements in DOM order; collect landmark roles from CDP AX tree |
| **Visual** | Broken gravestone headings in an outline panel view |
| **Sound** | None |
| **WCAG** | 1.3.1 (Info and Relationships), 2.4.6 (Headings and Labels — best practice) |

### 10. The Veiled

| Field | Value |
|-------|-------|
| **Detection rule** | Either: **(a)** a focusable element exists inside an `aria-hidden="true"` subtree (axe rule `aria-hidden-focus`), OR **(b)** a DOM node is visually present (non-zero bounding box, not `visibility:hidden` or `display:none`, `opacity > 0`, and the element's box intersects the page's scrollable area — off-screen-positioned elements do not count) but is excluded from the accessibility tree via `aria-hidden="true"` or `role="presentation"`/`"none"`, AND the hidden subtree contains **visible non-whitespace text** or a **focusable** element. Purely decorative hidden graphics (icons, dividers, separator lines) that contain no text and no focusable children are correct practice and must NOT be flagged. |
| **Scope of rules 2a to 2d** | Rules 2a to 2d apply only to a hidden root whose `DomAxMapping` row has `isFocusable: false` and `containsFocusable: false` (`tabindex="-1"` does not count as focusable). A root that is focusable, or contains a focusable element, is case (a) and is reported whatever 2a to 2d say. Hidden roots are chosen as before (the outermost aria-hidden or presentational element with content), then 2a to 2d are applied to each root. Skipping a root skips its whole subtree: an aria-hidden element nested inside a skipped root never becomes a root. 2d never creates a candidate; it only decides whether a root that is already a candidate may be skipped. Fields the collector did not record (older audits) make the rule that needs them not apply. |
| **2a. Clipped content** | A root whose row has `clipped: true` is skipped: nobody sees it, and a mouse cannot operate it, so 2d does not bring it back. `clipped` is true when the element or any ancestor is absolutely or fixed positioned with a zero-area computed `clip` rect, has a computed `clip-path` of `inset(50%)` or larger, or has a border box of at most 1×1px with `overflow` (x or y) `hidden` or `clip`. The same test decides whether a text node's parent counts toward `hasVisibleText` and `visibleText`. Example: `<div class="faq-crawler-content sr-only" aria-hidden="true">`. |
| **2b. Punctuation alone** | Hidden text counts as decorative when all its non-whitespace characters are punctuation or math symbols (Unicode `\p{P}` or `\p{Sm}`, e.g. `{ } \| • · — → »`). It is not "visible non-whitespace text". Other symbols (`\p{So}`, `\p{Sc}`, `\p{Sk}`: ★ ✓ ✗ €, emoji) still count, because ratings, check marks and status icons carry meaning. The text is the optional `DomAxMapping.visibleText`: the `nodeValue`s of the root's descendant text nodes whose parent is visible and not clipped, joined in document order with no separator, whitespace collapsed and trimmed, at most 1000 characters (`visibleTextTruncated: true` when cut). It is recorded only on rows whose own element is `aria-hidden="true"` or `role="presentation"`/`"none"`. |
| **2c. A matching text alternative** | Skip the root in any of these cases. **Same text, nearby:** the hidden text, lower-cased with all whitespace removed on both sides, equals the accessible name of a non-ignored ancestor, or the name or text of a non-ignored AX node whose DOM node is an element sibling of the root (same parent) or a direct child of such a sibling. Compared only when both sides are non-empty and `visibleTextTruncated` is not set. The rest of the page is never searched. **The visual is described:** the root's nearest non-hidden ancestor, or a sibling of the root, has AX role `img`, `image` or `figure`, a non-empty accessible name and a non-empty accessible description. A name without a description does not count, and neither does a labelled figure further up. **A labelled figure carries the same words:** the root is inside a `<figure>` (or `role="figure"`) with a non-empty accessible name within 4 ancestor levels, and a non-ignored text node inside that figure contains the hidden text as a whole-word sequence, case-insensitive. Only that figure is searched. |
| **2d. Mouse-operable controls** | A candidate root is reported, whatever 2b or 2c say, when its subtree (the root included) contains an element a mouse can operate: a node with a click listener that passes the pointer-events check of Lost Soul (#4, 3a), or a native `<button>`, `<a href>`, `<input>`, `<select>` or `<textarea>` that is not `disabled`. The element must not be `inert`, by its own attribute or an ancestor's. **Exception, a keyboard equivalent is laid over it:** a DOM sibling of the hidden root (same parent) contains at least one element in the Tab walk, and the intersection of its bounding box with the root's box covers at least 90% of the root's box area. If either box is missing, or the root's box has zero area, the sibling does not count. A sibling beside the root (a header, a footer, a "Learn more" link) does not count. When none of the mouse-operable elements is in the Tab walk, the explanation says the controls work with a mouse but cannot be reached by keyboard or heard by a screen reader. The WCAG list does not change. |
| **Exclusions** | Nodes that are purely decorative and correctly hidden: `<img alt="">`, elements with `role="presentation"`/`"none"` that contain no focusable children and no visible non-whitespace text, and nodes whose visual presence is a CSS artefact (e.g. `opacity:0` pseudo-content). |
| **Data source** | DOM-to-AX mapping via CDP `backendDOMNodeId`: for each visible DOM node, check whether a corresponding AX node exists and is not marked `ignored`. Use `Accessibility.getFullAXTree` with `fetchRelatedNodes` to resolve the mapping. |
| **Visual** | The element dissolves into thick, impenetrable fog — distinct from the lighter contrast-failure fog of The Fog haunting. |
| **Sound** | Silence. The point is that nothing is announced. |
| **WCAG** | 1.3.1 (Info and Relationships), 4.1.2 (Name, Role, Value) |

---

## Severity rules

Every haunting instance is assigned one of three severity levels. Apply the first matching rule.

| Severity | Symbol | Rules (apply in order; first match wins) |
|----------|--------|------------------------------------------|
| **Wraith** | 👻 | The affected element is part of a core task flow (checkout, login, navigation, search) AND the haunting makes the task impossible for AT users. A checkout button that is a Nameless Spirit is always Wraith. |
| **Restless** | 🌫️ | The haunting affects multiple elements (≥3 instances of the same type) OR the WCAG criterion is level A. |
| **Banished** | 💀 | All other hauntings (single instance, level AA criterion, element is not on a critical path). |

**Rule for "core task flow":** any element inside a `<form>`, or with a role of `button`/`link` that contains the words "submit", "checkout", "buy", "pay", "login", "sign in", "sign up", "search", "continue", "cart", "add to", "basket", "register", or "subscribe" (case-insensitive name match).

---

## Haunting Score

The Haunting Score is a number from 0 to 100. Lower is better. 0 means no hauntings detected.

### Weights

| Severity | Points per instance |
|----------|-------------------|
| Wraith | 20 |
| Restless | 8 |
| Banished | 3 |

### Algorithm

```
rawScore = sum of (weight × instanceCount) for each haunting
score = round(100 * (1 - exp(-rawScore / 120)))
```

The exponential curve means the score approaches 100 asymptotically instead of capping at five Wraiths. A single Wraith (rawScore 20) gives ≈ 15; five Wraiths (rawScore 100) gives ≈ 57; twenty Wraiths (rawScore 400) gives ≈ 96. The number stays meaningful across the full range of real-world pages.

### Invariants (enforced by property-based tests)

1. **Deterministic:** given the same set of `Haunting[]` inputs, the score is always the same value.
2. **Monotonic non-decreasing:** adding any haunting to the input set never decreases the score. `score(H ∪ {h}) >= score(H)` for all `H` and `h`. Rounding means the score may stay the same for a marginal addition — it never goes down.
3. **Order-independent:** `score([a, b, c]) === score([c, a, b])` for all permutations.
4. **Bounded:** `0 <= score <= 100` always.
5. **Zero baseline:** `score([]) === 0`.
6. **Severity-dominance:** replacing one haunting instance with a more severe one never lowers the score. Formally, if severity(h′) > severity(h) then `score(H ∪ {h′}) >= score(H ∪ {h})` for all `H`.

The classifier function signature must be:
```typescript
function computeScore(hauntings: readonly Haunting[]): number
```

No side effects. No global state. No `Date.now()`. Testable with fast-check arbitraries that generate `Haunting[]`.

---

## Speech announcement rules

These rules define exactly what text the Whisper walk speaks for each AX node. The function is `packages/core/src/classifier/speech.ts`. It is pure and must be property-tested.

### Base rule

```
announcement = [name, role, state].filter(Boolean).join(", ")
```

Where:
- **name** = `axNode.name.value.trim()` — omit if empty
- **role** = human-readable role label (see table below) — always included
- **state** = human-readable state string (see table below) — omit if no relevant state

### Examples

| AX node | Announcement |
|---------|-------------|
| button, name="Add to cart", not pressed | `"Add to cart, button"` |
| button, name="", not pressed | `"button"` |
| checkbox, name="Subscribe", checked | `"Subscribe, checkbox, checked"` |
| checkbox, name="", unchecked | `"checkbox, unchecked"` |
| link, name="Learn more" | `"Learn more, link"` |
| link, name="" | `"link"` |
| textbox, name="Email", value="" | `"Email, edit text"` |
| textbox, name="", value="" | `"edit text, blank"` (Whispering Field — empty name) |
| textbox, name="Email address" (from placeholder only), value="" | `"Email address, edit text"` + UI note: "name disappears when typing" (Whispering Field — placeholder-only name) |
| img, name="Company logo" | `"Company logo, graphic"` |
| img, name="" | `"unlabelled graphic, [filename]"` (Hollow Portrait haunting) |
| heading level 2, name="Products" | `"Products, heading level 2"` |
| generic/none/presentation | skip — do not announce |

### Role label map

| AX role | Spoken label |
|---------|-------------|
| `button` | `"button"` |
| `link` | `"link"` |
| `checkbox` | `"checkbox"` |
| `radio` | `"radio button"` |
| `switch` | `"switch"` |
| `textbox` | `"edit text"` |
| `searchbox` | `"search"` |
| `spinbutton` | `"spin button"` |
| `slider` | `"slider"` |
| `combobox` | `"combo box"` |
| `listbox` | `"list box"` |
| `option` | `"option"` |
| `menuitem` | `"menu item"` |
| `menuitemcheckbox` | `"menu item checkbox"` |
| `menuitemradio` | `"menu item radio"` |
| `tab` | `"tab"` |
| `treeitem` | `"tree item"` |
| `gridcell` | `"grid cell"` |
| `img`, `image` | `"graphic"` |
| `heading` | `"heading level N"` (where N = aria-level or DOM heading number) |
| `list` | `"list"` |
| `listitem` | `"list item"` |
| `table` | `"table"` |
| `row` | `"row"` |
| `columnheader` | `"column header"` |
| `rowheader` | `"row header"` |
| `cell` | `"cell"` |
| `form` | `"form"` |
| `region` | `"region"` |
| `main` | `"main"` |
| `navigation` | `"navigation"` |
| `banner` | `"banner"` |
| `contentinfo` | `"content info"` |
| `complementary` | `"complementary"` |
| `dialog` | `"dialog"` |
| `alertdialog` | `"alert dialog"` |
| `alert` | `"alert"` |
| `status` | `"status"` |
| `log` | `"log"` |
| `group` | `"group"` |
| `figure` | `"figure"` |
| `tablist` | `"tab list"` |
| `tabpanel` | `"tab panel"` |
| `paragraph` | `"paragraph"` |
| `StaticText` | speak the name only, with no role word |
| `InlineTextBox`, `LabelText`, `LineBreak`, `ListMarker`, `MenuListPopup` | skip entirely |
| `RootWebArea` | `"<name>, document"` |
| `paragraph`, `group`, `sectionheader`, `figure`, `Section`, `Div` | skip when unnamed; when named, speak the name plus the label above |
| All others (not in this table, or a role starting with an uppercase letter) | speak the name only; never the raw role string |
| `generic`, `none`, `presentation` | skip entirely |

### State rules

Include state only when it is relevant to the role:

| Role | States to include | Format |
|------|------------------|--------|
| `checkbox`, `menuitemcheckbox` | `checked`, `unchecked`, `mixed` | state word only |
| `radio`, `menuitemradio` | `selected` or `unselected` | state word only |
| `switch` | `on` or `off` | state word only |
| `option` | `selected` | state word only |
| `button` | `pressed` (if `aria-pressed=true`) | `"pressed"` |
| `tab` | `selected` | state word only |
| `combobox` | `expanded` or `collapsed` | state word only |
| `treeitem` | `expanded` or `collapsed` | state word only |
| Any | `disabled` (if `aria-disabled=true` or `:disabled`) | append `"dimmed"` |
| Any | `required` (if `aria-required=true` or `required`) | append `"required"` |

### Speech track order

`buildSpeechTrack` reads the tree depth-first from the root through `childIds`, passing silently through ignored nodes; nodes the walk does not reach follow in array order. A `StaticText` line is left out when its nearest speaking ancestor has a non-empty name that contains the text (the ancestor already said it).

### Property-based test invariants for speech

1. **Role label present:** `announcement(node)` contains the role label for every role in the role label map (an unnamed `paragraph`, `group` or `figure` is skipped, and `generic`, `none` and `presentation` are never announced).
2. **Name included iff non-empty:** the name appears in the announcement if and only if `axNode.name.value.trim().length > 0`.
3. **No extra content:** the announcement contains only name, role, and state — no fabricated text, no element IDs, no HTML snippets.
4. **Generic nodes skipped:** a node with role `generic`, `none`, or `presentation` returns an empty string (do not speak it).

---

## Severity: which hauntings can block a task

Added by the haunting-classifier spec (requirement 12.6) for sign-off. A haunting can be a **Wraith** only when its type can make a core task impossible for assistive-technology users **and** the element is part of a core task flow (see "Rule for core task flow" above, applied with the element's ancestry in the DOM: a `<form>`, a dialog, or an `id`/`class` containing "checkout" or "cart").

| Type | Can block a task? |
|------|------------------|
| Cursed Loop | Yes |
| Nameless Spirit | Yes, when the control is a `button`, `menuitem`, `menuitemcheckbox`, `menuitemradio` or `tab` |
| Whispering Field | Yes |
| Lost Soul | Yes |
| Hollow Portrait, The Fog, Invisible Wanderer, The Veiled, Shattered Order, Silent Tongue | No (never Wraith) |

The three severity rules still apply in the order given above (Wraith, then Restless, then Banished). "≥3 instances of the same type" counts primary hauntings only (see Precedence).

---

## Precedence

When more than one haunting covers the same element, only one of them is scored. The classifier resolves this as follows.

**Order (highest first):** Cursed Loop > Nameless Spirit > Whispering Field > Lost Soul > Hollow Portrait > The Veiled > Invisible Wanderer > The Fog.

1. **Grouping is by every `backendDOMNodeId` in a haunting's `nodeIds`**, not only the first. The nodeIds of a Cursed Loop are `trapRegionNodeIds`: the trap region (first) plus the members of the focus cycle. The nodeIds of The Veiled are the hidden root plus its focusable descendants.
2. Hauntings are taken in precedence order. A haunting whose `nodeIds` share no id with an earlier **primary** becomes a primary and claims all of its ids.
3. A haunting that shares any id with an earlier primary becomes a **secondary** of that primary (of the highest-precedence owner when it touches several). Example: a Whispering Field input inside a keyboard trap is a secondary of the Cursed Loop.
4. **Secondaries are unscored.** They are excluded from the Haunting Score and from the "≥3 instances" severity count, but they are kept on the primary (`secondary[]`) and counted in `detectedCountsByType`, which lists each element once per type.
5. **Silent Tongue and Shattered Order never take part.** They use the `html` element, the `body` element or a heading as their node, and are always primary.
