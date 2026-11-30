# Handoff: where THE UNSEEN stands, and how to continue it

This guide is for a teammate who picks the project up, with their own Kiro account and Claude Code as a planning and verification assistant. It describes the state on **29 November 2026**. The deadline is **Fri 4 Dec 2026, 2:00 PM PT**.

## 1. What this project is
**THE UNSEEN** is a haunted web-accessibility auditor, our Kiroween 2026 entry (category: **Costume Contest**). You paste a URL and it reads the page the way a screen reader and a keyboard user meet it. Each WCAG 2.2 failure it detects becomes a "haunting" (Nameless Spirit, The Fog, Cursed Loop and so on), shown in four views: Spirit Sight, Keyboard walk, Whisper walk and Daylight. It also runs inside Kiro: an MCP server and a Kiro Power, whose "ghost gate" Stop hook stops Kiro from ending a turn while a critical haunting remains. **Night Shift** is our separate Kiro Crew app (four agents that patrol a site overnight).

Read, in this order:
1. `CLAUDE.md`: who writes what. **The team directs, Kiro writes the code, Claude Code drafts the instructions to Kiro and verifies the results.** The labelled exceptions are listed in the README ("Honest notes") and the session log.
2. `README.md`: what the product does, how to run it, the test counts, and "What kiro.dev taught THE UNSEEN".
3. `docs/brief/KIRO_SESSION_LOG.md`: every run so far (1 to 54), failures included. The last entries cover 28–29 November.
4. `.kiro/steering/hauntings.md`: the source of truth for every haunting rule, severity, score and speech line.

## 2. Where everything is
| What | Where |
|---|---|
| Main repo (public, MIT) | https://github.com/PRIEST099/unseen |
| Night Shift (Kiro Crew app) | https://github.com/PRIEST099/night-shift |
| Live demo, replay edition (no install) | https://priest099.github.io/unseen/ (redeploys from `main` via `.github/workflows/replay-pages.yml`) |
| Demo video v4.1 (2:59, public) | https://youtu.be/eo66tzPamDY |
| Blog post (Bonus Blog Prize) | https://medium.com/@ahadic044/your-website-might-be-silent-to-some-customers-we-built-a-tool-that-lets-you-hear-it-95249934a878 |
| Devpost submission | Draft "THE UNSEEN" in Kiroween 2026; both of us are on the team |
| Devpost text, as pasted | `docs/brief/submission/devpost-description.md` (the "About the project" text) and `devpost-additional-info.md` |
| Devpost gallery images and captions | `docs/brief/submission/devpost-gallery/` (`CAPTIONS.md` gives the upload order) |
| Blog text and its 13 images | `docs/brief/submission/blog-post.md` and `docs/brief/submission/blog-images/` (`source/` re-renders the diagrams and retakes the screenshots) |
| Video source (Remotion) | **Not in git.** It is on the owner's machine in `D:\kiroween 2026\unseen-video`. Ask the owner if the video needs changing. |
| Instructions sent to Kiro | `docs/brief/prompts/NN-*.md` (one file per run) |

## 3. Current state (29 November 2026)
**Built and verified:**
- Audit engine, classifier, safe fetcher (SSRF guard proxy), the four views, the MCP server and the Kiro Power with the ghost gate. The ghost gate was tested live in a real Kiro CLI session (score 15 → 0).
- The Cursed Shop ("Hollow & Vine"), with 97 golden hauntings checked by `apps/cursed-shop/verify.mjs`.
- The app audits itself: zero hauntings on 12 routes, or the end-to-end suite fails.
- The replay edition has four recorded samples: three Cursed Shop pages and a real audit of **kiro.dev** (score 23, 4 findings, 2 confirmed barriers).
- **1,888 automated tests** (after runs 55–57): core 729 unit + 120 real-browser, MCP 184 unit + 35 integration, web 648 unit + 146 end-to-end + 26 replay.
- Night Shift: a real unattended run fixed a planted icon-only "Buy now" button (25 November).

**Runs 55–57 are done** (30 November, sent by teammate irumvag with their own Kiro credits; each was verified independently and logged). They are **stacked PRs: merge #4 (run 55), then #5 (run 56), then #6 (run 57)** with merge commits. Merging `main` republishes the replay edition.
- **Run 55, PR #4:**
  - the lens bar sits on top;
  - severity key and marker legend;
  - slimmer banner and the mobile header;
  - the disabled replay form looks disabled;
  - Whisper walk speeds and Next/Previous haunting buttons;
  - an atomic sample refresh.
- **Run 56, PR #5:** the Whisper walk speaks like a screen reader (depth-first, no Chromium role names; kiro.dev went from 1,272 to 531 lines), and fix snippets are built from the real element.
- **Run 57, PR #6:** replay deep links return HTTP 200 (link previews work), and the empty gap under "Open Spirit Sight" on mobile is gone. It also updates the README and Devpost counts below.
- **On macOS** the headless command needs `--trust-tools=read,write,shell,run_command,@playwright` (the agent's deny rules still apply).

**Known weak spots that judges noticed:** the Kiro moments in the video are motion-graphic replays of logs, not screen recordings; and how much was written by Claude Code rather than Kiro (all of it is disclosed).

## 4. Submission status (Devpost draft, not submitted)
Filled in and saved:
- the description, video link and gallery (11 images, in order, with captions);
- the testing instructions and the technology answer;
- the Crew app description, the 2025 registration ("Yes!") and the Medium blog link;
- the Startup founder confirmation and the student details.

Personal details (emails, LinkedIn) live **only** in the Devpost form, never in this repo.

Still to do:
- **Social Blitz:** a post on any social platform that **starts with** `#KiroweenHackathon26` and says your favourite thing about Kiro and how it changed how you work. It is judged on original thought versus AI writing, so write it yourselves, then put its URL in the Devpost form.
- **Submit** before the deadline. Nothing is submitted yet.
- Optional, if time allows: send run 55 (then 56), re-run every suite, push, and update the README test counts and `devpost-description.md` if they change.

## 5. One-time setup
```bash
git clone https://github.com/PRIEST099/unseen && cd unseen
npm install
npx playwright install chromium          # on Windows, if the headless shell fails: --no-shell and set UNSEEN_CHROMIUM_CHANNEL=chromium
npm run build
npm test                                  # all workspaces
npm run e2e -w @the-unseen/web            # 146 end-to-end tests, about 8 minutes
npm run build:replay -w @the-unseen/web && npm run e2e:replay -w @the-unseen/web   # 26 replay tests
node apps/cursed-shop/verify.mjs          # must print VERIFY PASSED
```
- **Kiro CLI:** install it from kiro.dev, then `kiro-cli login`. Check credits with `/usage` in an interactive `kiro-cli chat` (it can't be read headless).
- Windows quirks are in `docs/brief/review-notes/local-env.md`.

## 6. Adding a new idea: the loop for each run
1. **Claim it.** Tell the owner, and add a "Run NN · started" line to `KIRO_SESSION_LOG.md`, so two people never send the same run. Take the next free number (57 onwards).
2. **Write the instruction** as `docs/brief/prompts/NN-short-name.md`. Say exactly what to change, what must not change (the 97 golden hauntings, the zero-haunting self-audit, the steering rules), and which suites to run at the end. Runs 52–56 are good models.
3. **Send it to Kiro headless** from the repo root, with the output logged outside the repo:
   ```bash
   UNSEEN_CHROMIUM_CHANNEL=chromium kiro-cli chat --v3 --no-interactive --trust-workspace --agent unseen-builder --model auto < docs/brief/prompts/NN-short-name.md > ../kiro-logs/runNN.log 2>&1
   ```
   The `unseen-builder` agent can write code and run tests, but git commit and push are denied.
4. **Verify independently.** Run the suites yourself (section 5) and look at the result in a browser. Kiro's own summary can over-claim; its first Cursed Shop "passed" while most hauntings didn't fire.
5. **If something is wrong,** write a follow-up instruction (NNb) with the evidence and send that. **Do not edit app code by hand.**
6. **Log it** in `KIRO_SESSION_LOG.md` (append only): the file, command, what Kiro produced and what your checks found. Judges read this log.
7. **Commit and push** after the checks pass. Pushing `main` redeploys the replay edition. Never force-push `main`. Our commits carry no AI co-author line.

## 7. Kiro CLI notes
- `ClientThrottleError`: you're sending too fast. Wait about 5 minutes and re-send.
- `UsageLimitReachedError`: credits are gone. Log what finished, then check the files, because partial summaries over-claim.
- If credits are tight, put a priority order at the top of the instruction and ask Kiro to finish each item before starting the next.
