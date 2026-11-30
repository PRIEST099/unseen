# Run 60: Kiro reviews, rewrites where needed, and adopts the manor redesign

**You are the builder of record.** On 2026-11-25 the "gothic séance manor" visual redesign of `apps/web` was implemented by Claude Code, not by you, in two commits labelled `redesign (Claude Code)`:
- `1a4a76f`: theme, period fonts, `manor.css`, `tokens.css`, the landing, not-found and séance views
- `bb7d8bb`: `LensBanner.tsx`, the framed lens banners and the parchment Daylight report

Read them with `git log -p -1 <sha>`. Runs 50–58 built on this code (the ghosts, the run 55 UX pass), so review the **current** files:
- `apps/web/src/client/styles/manor.css`
- `tokens.css`
- `global.css` (the manor parts)
- `LensBanner.tsx`
- `LandingView.tsx`, `NotFoundView.tsx`, `SeanceView.tsx`
- the `main.tsx` font imports
- `assets/manor/README.md`

The AI-generated paintings and the font files are assets, not code. Keep them, but check that `assets/manor/README.md` states their sources and licences accurately.

## What to do
1. **Review it against `.kiro/steering/design-system.md`:**
   - **Tokens:** no raw colours outside `tokens.css`.
   - **Fonts:** self-hosted via `@fontsource` only.
   - **Contrast:** text only ever sits on solid panels, never over images (hauntings.md, "The Fog": uncertain backgrounds).
   - **Motion:** respect reduced motion.
   - **Focus:** every control has a visible focus ring.
   - Spirit Sight UI requirements.
2. **Rewrite** what you would do differently:
   - duplicated or dead CSS;
   - magic numbers that should be tokens;
   - selectors that are too broad;
   - components that should be simpler;
   - anything that conflicts with the steering.

   Keep the look. This is an ownership and quality pass, not a new design.
3. **If `design-system.md` doesn't describe the manor direction** (palette, the fonts actually used, the gilt frame, the "solid panels only" rule), update it so the steering matches what ships. Steering is the source of truth.
4. **Add tests** you think are missing. For example: a unit test that `LensBanner` images are decorative (empty `alt`, not focusable), and an e2e check that no lens text sits over a banner image.

## Rules
- Do not weaken or delete an existing test. The zero-haunting self-audit must stay at zero.
- Visual changes must be deliberate. Keep the existing painting-ghost and ghost specs passing.
- Do not change the recorded samples, the golden file, `packages/` or `power/`.
- Do not commit or push.

## Record it
Add `## Run 60: Kiro review and adoption of the Claude Code manor redesign (2026-11-30)` at the end of the Notes in `.kiro/specs/spirit-sight-ui/tasks.md`. Give it a table `file | verdict (rewritten / strengthened / accepted) | what changed or why it stands`.

## At the end
Run the same suites as run 59 (`docs/brief/prompts/59-kiro-adopts-ui-fix-pass.md`, "At the end") and report the pass counts. List the files you changed and print `Next: owner review`.
