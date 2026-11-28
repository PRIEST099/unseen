# Run 53c: make the click-listener collector fast enough for big sites

This follows runs 53 and 53b; their rules still apply. Work in `packages/core/` only. Do not commit or push. Never weaken or change an existing expectation; the Cursed Shop golden counts and selectors stay exactly as they are.

## The problem
A full audit of https://kiro.dev now takes 41–49 s on the owner's machine (idle, Chromium channel), with or without runs 52–53. The limit is 60 s (`FULL_AUDIT_TIMEOUT_MS`). A judge on a slower machine could hit it.

Timed one by one on kiro.dev (about 4,800 elements, 258 with click listeners):

| Collector | Time |
|---|---|
| `collectEventListeners` | **9.6–11.0 s** |
| `buildDomAxMapping` | 5.5–5.7 s |
| `runAxe` | 3.6–3.8 s |
| `collectTextNodeStyles` (with cursors and pointer targets) | 1.5–2.0 s |
| Tab walk (171 steps) | 11–12 s |

`collectEventListeners` (`runner/collectors.ts`) walks every element **one at a time**, and for each one it awaits two CDP round-trips in sequence: `DOM.describeNode` and then `DOMDebugger.getEventListeners`. On kiro.dev that is about 9,600 sequential round-trips.

## The fix
In `collectEventListeners`, keep the same output (the same signals, in the same document order, with the same `tagName` and `eventTypes`, and the same `CollectionError` behaviour and node cap), but:
1. **Ask for listeners first.** Call `DOMDebugger.getEventListeners` for each element. Call `DOM.describeNode` only for the elements that have at least one of the pointer event types. Most elements have none, so this removes most of the round-trips. An error from either call is still recorded as today, with the `backendDOMNodeId` when it is known.
2. **Run the per-element calls concurrently**, with a bounded number in flight (start with 32, as a named constant). Collect results by the element's index and emit the signals sorted by that index, so the order is exactly as before. Do not open more than one CDP session.
3. Keep `Runtime.releaseObject` on the list and `cdp.detach()` in `finally`, as today.

## Tests
- Existing collector, determinism and golden tests must pass unchanged.
- **Order test:** a page whose clickable elements are created in an order different from their document order (for example appended in reverse with `insertBefore`) gives signals in document order.
- **Performance guard:** a generated page of 5,000 elements, 300 of them with a `click` listener (mixed with `mousedown` and `pointerdown`), must be collected by `collectEventListeners` in under 3 s in Chromium. Before you change anything, record how long the current code takes on that page and report it, so the gain is measured, not assumed.

## At the end
Set `UNSEEN_CHROMIUM_CHANNEL=chromium` in the environment, then run these one at a time and report the pass counts:
- `npm run typecheck`
- `npm test -w @the-unseen/core`
- `npm run test:integration -w @the-unseen/core`
- `npm test -w @the-unseen/mcp`
- `node apps/cursed-shop/verify.mjs` (from the repo root)
- `npm run build -w @the-unseen/core`

Then list the files you changed, report the before and after times from the performance guard, and print `Next: owner review`.
