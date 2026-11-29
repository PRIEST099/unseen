# Run 56: a Whisper walk that sounds like a screen reader, and fixes that fit the element

Work in `packages/core/`, `.kiro/steering/hauntings.md`, and the recorded samples in `apps/web/samples/` as described in section 3 only. Do not change any detector's logic, severity, counts or score. Do not commit or push. The Cursed Shop's golden counts (`apps/cursed-shop/expected-hauntings.json`, 97 hauntings) must stay exactly as they are, and the app's zero-haunting self-audit must stay at zero. Run 55's rules still apply.

A judge listened to the Whisper walk and read the fix suggestions. An independent check confirmed these problems in the code.

## 1. The Whisper walk speaks Chromium's internal roles, twice, in the wrong order
`packages/core/src/classifier/speech.ts` falls back to the raw role string for any role not in `ROLE_LABEL_MAP`, as `hauntings.md` (§ Speech announcement rules, "All others: use the raw role string") says. In the checkout sample's 235 lines, 69 end in `InlineTextBox`, 66 in `StaticText`, 11 are a bare `LabelText`, and the first is `Hollow & Vine — Checkout, RootWebArea`. Each piece of text is spoken twice (StaticText, then its InlineTextBox child), and link and heading text three times. kiro.dev's track has 1,272 lines, about 40 minutes at 1×.

Also, `buildSpeechTrack` walks `raw.axNodes` in array order, which is not depth-first: the checkout track starts `RootWebArea, banner, heading 1, heading 2, form, content info, link…`, while a screen reader reads `banner, Hollow & Vine link, navigation, Home link…`.

Fix:
1. **Steering first.** In `hauntings.md` § Speech announcement rules, replace "All others: use the raw role string" with:
   - `StaticText` speaks its name only, with no role word.
   - `InlineTextBox`, `LabelText`, `LineBreak`, `ListMarker` and `MenuListPopup` are skipped.
   - `RootWebArea` speaks `<name>, document`.
   - `paragraph`, `group`, `sectionheader`, `figure`, `Section` and `Div` are skipped when unnamed. When named, they speak the name plus a label (add `group: 'group'`, `figure: 'figure'`, `tablist: 'tab list'`, `tabpanel: 'tab panel'`, `paragraph: 'paragraph'` to the map).
   - Any other role that is not in the map, or that starts with an uppercase letter, speaks the name only and never the raw role string.

   Narrow invariant 1 to "a role label is present for every role in the role label map".
   Leave every interactive role, the blank-field rows and the unlabelled-graphic rows unchanged, so `haunting.speech` for Nameless Spirit, Whispering Field and Hollow Portrait stays byte-identical.
2. **Implement** in `speech.ts` (`announce()` / `roleLabel()`), with an internal skip set and a name-only rule.
3. **In `buildSpeechTrack`:**
   - Walk depth-first from the root through `childIds` (the root is the node with no parent, else `axNodes[0]`). Descend through ignored nodes without speaking them. Append any node the walk does not reach at the end, in array order, so no line is lost.
   - Skip a `StaticText` line when its nearest spoken ancestor has a non-empty name that contains that text.
4. **Tests.** In `speech.test.ts`:
   - Replace the "same order as axNodes" property with these: every line is `announce()` of a distinct, non-ignored node; lines follow depth-first order; no `InlineTextBox` or `LabelText` line appears; and no line ends in a word starting with an uppercase letter.
   - Add unit cases for `RootWebArea`, `StaticText`, `InlineTextBox` and the de-duplication rule.
   - Rewrite the invariant-1 properties that take arbitrary roles.

## 2. Fix examples are generic and sometimes wrong for the element
`explanation.ts`:
- `whispering()` always suggests `<label for="email">Email address</label>`. The checkout's card-number field gets that example.
- `nameless()` always suggests `aria-label="Describe the action"`.
- The Kiro prompt copies these verbatim.
- The placeholder explanation says the field "uses its placeholder as its label", which reads as false next to a visible "Card Number" caption. That caption is a `div` and is not tied to the field.

Fix (text only):
1. Widen `FixContext` with optional `tag`, `elementId`, `inputType`, `className`, `href` and `placeholder`. Pass them from `raw.domNodes[id]` in `detectors/whispering-field.ts` and `detectors/nameless-spirit.ts`. No logic change.
2. `whispering()` builds the snippet from the real field. It uses the element's id when it has one (else `field-id`), a label made from the id (`cardNumber` gives `Card number`, else `Field name`), and the input's own type, and it keeps the placeholder as an example value. Add `autocomplete` only for `type=email`.
3. `nameless()` rebuilds the element's own opening tag (tag, class, href, type) with `aria-label="(what it does, e.g. Search)"`. The instruction becomes: "Name it after what it does (for example Search or Open cart), not what the icon looks like."
4. Copy only characters matching `[A-Za-z0-9 _:.@/#-]` into a snippet, and cut each value to 60 characters, so no quote, `<` or MCP-forbidden token (`packages/mcp/src/pure/fix-variants.ts` `findForbidden`) can get in. Context-free calls (`generateFix(type)`) keep today's generic snippets.
5. **Placeholder explanation:** "Form field gets its accessible name only from its placeholder "<placeholder>": no <label>, aria-label or aria-labelledby is tied to it, so a caption shown next to it is not announced. The placeholder also disappears when the user types." Keep the quoted placeholder.
   **Instruction:** "Tie the field to its visible caption: make the caption a <label for> the field (or point aria-labelledby at it). Keep the placeholder only as an example value."
6. Update `explanation.test.ts`: keep the label/id pairing and the button/link regexes, and add cases with and without an id.

## 3. Refresh the recorded samples without re-auditing
The samples store `speechTrack` and the fix text from the day they were recorded. The e2e tests compare against them.
1. Add a `--refresh-text` mode to `apps/web/scripts/build-samples.mjs`. For each sample JSON it runs `classify(result.raw)` and `buildSpeechTrack(result.raw)` from `@the-unseen/core` and replaces `result` and `speechTrack`. It never opens a browser and never touches `raw`, the PNG or the thumbnail.
2. Before writing a file, it must check that `score`, `countsByType` and `detectedCountsByType` equal the stored values, and refuse to write that file if they do not.
3. Run it on all four samples and report any refusal. `index.json` must not change.

## At the end
With `UNSEEN_CHROMIUM_CHANNEL=chromium`, run these one at a time and report the pass counts:
- `npm run typecheck`
- `npm test -w @the-unseen/core`
- `npm run test:integration -w @the-unseen/core`
- `npm test -w @the-unseen/mcp`
- `npm test -w @the-unseen/web`
- `npm run e2e -w @the-unseen/web`
- `npm run build:replay -w @the-unseen/web`, then `npm run e2e:replay -w @the-unseen/web`
- `node apps/cursed-shop/verify.mjs`

Report the new speech-track lengths for the four samples (before and after). List the files you changed, and print `Next: owner review`.
