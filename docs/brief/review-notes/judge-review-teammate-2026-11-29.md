# Judge-style review (teammate irumvag's Claude Code session, 29 Nov 2026)

This review played the part of a Kiroween judge with ten minutes. It used the live replay edition, the README, the Devpost text and the repo at `bd9c458`. It also re-ran the unit suites on macOS.

## What a judge sees first, in order
1. **The landing page.** The candle, the ghost and the manor are strong and on theme. But the URL field and the **"Begin audit"** button are disabled in the replay edition while still *looking* enabled (mint button, normal field). The first thing a judge tries, pasting their own site, does nothing and gives no feedback. (Covered by run 55 §8.)
2. **The checkout sample, Spirit Sight.** Clear and on theme. On a phone (375×812) the wordmark is clipped to "…UNSEEN", and the view switcher (Keyboard / Whisper / Daylight) sits at y≈1554, two screens down. (Run 55 §1 and §7.)
3. **The Keyboard walk.** Works and lands the story: "Trapped: keyboard users cannot leave this dialog". It is the best moment in the demo.
4. **The Whisper walk on kiro.dev.**
   - This is the product's promise ("you hear it"), and it is where an accessibility-literate judge will lose trust. The first 16 lines include:
     - `Kiro: Ship quality software, RootWebArea`
     - `Skip to main content, StaticText`
     - `sectionheader`
     - three bare `paragraph` lines
     - landmarks read before content (out of page order)
   - The track is 1,272 lines long.
   - No real screen reader speaks like that. (Run 56 §1.)
5. **Deep links return HTTP 404.**
   - Every `/unseen/sample/...` URL is served by GitHub Pages' `404.html` SPA fallback. The page renders, but the HTTP status is 404.
   - Link previews (Devpost, Slack, X) and some reviewers' tools treat it as broken.
   - **Not covered by runs 55 or 56.** Proposed as run 57.

## Scored against the five 2026 criteria (my estimate, 1–10)
| Criterion (20% each) | Score | Why | What raises it |
|---|---|---|---|
| Potential impact | 8 | Real problem with a cited figure (WebAIM 95.9%); "Kiro can't leave it in" via the ghost gate is a genuinely useful idea | Nothing big. Keep the honest limits section |
| Technological implementation (Kiro) | 9 | Steering, 5 specs (one bugfix), 6 hooks, 4 agents, MCP, a Power, PBT, IDE Autopilot, 50+ CLI runs, Crew (Night Shift), and a session log with failures | Show *real* Kiro screen footage in the video (see below) |
| Design (complete product, not a PoC) | 7 | Gorgeous theme, self-audit at zero, 4 views | The disabled form, mobile layout and Whisper walk speech (runs 55/56) are the gaps a judge actually hits |
| Innovation | 8 | Experiential accessibility plus an agent gate is new. The 2025 field had no screen-reader-experience tool | — |
| Presentation (video) | 7 | 2:59, tight script | Kiro moments are motion-graphic replays of logs, not screen recordings. Judges score "did they really use Kiro" partly by seeing it |

**Estimated total: about 39/50.** Strong for the Costume Contest category prize, competitive for overall. The biggest cheap wins are run 55 (first impression) and run 56 (credibility of the core promise).

## Risks a judge may raise
- **Authorship.** Tasks 5–16 and the UI fix pass and redesign were Claude-written. They are disclosed well (README "Code Kiro did not write", labelled commits, log). Keep that wording; don't soften it.
- **Counts.** The README says 97 hauntings, but the samples show 90 scored (15 + 47 + 28). The difference is correct (the precedence rule makes overlapping detections secondary), but a judge who adds up the sidebar will wonder. One line in the README's "golden shop" text fixes it: "97 detections, 90 scored after precedence".

## Verified here
- `npm test` passes on macOS: core 715/715, MCP 184/184, web 633/633. This matches the README.
- The checkout Keyboard walk trap works live, and the replay edition loads with no console errors except the 404 status on deep links.

## Recommended order (credits permitting)
1. **Run 55** (UX pass), as drafted. It fixes every first-impression issue above.
2. **Run 56** (real speech and specific fixes), as drafted. Review the re-classified samples carefully.
3. **Run 57** (new, small): serve each replay route with HTTP 200 by writing `sample/<id>/index.html` (and the view sub-routes) at build time, plus one line about 97 vs 90.
4. Re-run every suite, then update the README and Devpost counts if they change.
5. **Video, owner only:** if time allows, swap one motion-graphic Kiro moment for a real 10–15 s screen recording of the ghost gate blocking a turn in Kiro CLI.
