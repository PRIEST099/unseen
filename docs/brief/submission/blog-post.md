---
title: Your website might be silent to some customers. We built a tool that lets you hear it.
published: false
description: What we learned building THE UNSEEN, an accessibility auditor, with Kiro, and where the idea can go next.
tags: kiro, accessibility, ai, webdev
---

[IMAGE 02-spirit-sight-checkout.png | Spirit Sight on our deliberately broken demo checkout: 15 hauntings, score 70.]

## "Button. Button. Button."

Picture a customer who is blind. She shops on her phone with a screen reader, an app that reads each part of the page out loud. At the checkout she hears: "button, button, button". One of those buttons pays. One empties the cart. She can't tell which is which, so she leaves.

The shop owner never finds out. The page looks fine and nothing shows an error. The sale just doesn't happen.

This is not a rare edge case. Every year, WebAIM, a US accessibility organisation, tests the home pages of the top one million websites. In 2026, 95.9% of them had accessibility failures that software can detect. Tools to find these failures have existed for years, so why is the number still so high?

Our answer: developers never *experience* the failure. A report that says "button has no accessible name" is a line in a long list, easy to postpone. A contrast ratio of 3.1 is just a number. But hearing your own checkout say "button, button, button" is hard to forget.

So my teammate and I built **THE UNSEEN**. It does two things:

1. It makes accessibility failures something you can **see and hear**, not just read about.
2. It **stops an AI coding agent from shipping them** in the first place.

This post explains how it works, how we built it with Kiro, what went wrong, and where we think the idea can go next.

{% embed https://youtu.be/eo66tzPamDY %}

## Ghosts with names

You paste a link. THE UNSEEN opens the page in a real Chromium browser, reads its accessibility tree (the same information a screen reader relies on), runs axe-core and walks the page with the Tab key. Each failure it can detect becomes a "haunting": a ghost with a name, tied to a rule in WCAG 2.2, the international standard for accessible websites.

There are ten types:

- **Nameless Spirit**: a button or link with no name, so a screen reader can only say "button".
- **Hollow Portrait**: an informative image with no text alternative.
- **The Fog**: text whose contrast is too low to read comfortably.
- **Lost Soul**: something a mouse can click but a keyboard can never reach.
- **Cursed Loop**: a keyboard trap. Once you Tab in, you can't Tab out.
- **Invisible Wanderer**: keyboard focus you can't see, so you lose track of where you are.
- **Whispering Field**: a form field with no label.
- **Silent Tongue**: the page doesn't say which language it is in, so the screen reader may pronounce it wrongly.
- **Shattered Order**: a broken heading structure, which makes the page hard to skim with a screen reader.
- **The Veiled**: content you can see or focus that is hidden from assistive technology, such as visible text or a button inside a region marked `aria-hidden`.

Why ghosts? Because these problems really are invisible to most people who build websites, and a name you remember is more useful than a rule number you don't. Each haunting also has a severity. A **Wraith** makes a core task like checkout or login impossible for someone using assistive technology. A haunting is **Restless** when the same type appears three or more times, or when it breaks a level A WCAG rule. Everything else is **Banished**: a single, smaller issue that is still there. The severities are weighted (Wraith 20, Restless 8, Banished 3) and combined into one **Haunting Score** from 0 to 100, where lower is better and 0 means nothing was found. When two hauntings point at the same element, only one is counted.

## Four ways to look at the same page

**Spirit Sight** marks the ghosts on a screenshot of the page. The few that don't belong to one element, such as a broken heading order, are listed beside it. Open one and you get who it hurts, what is wrong, the WCAG rules it breaks, the broken HTML and a suggested fix.

[IMAGE 03-haunting-dialog.png | A Nameless Spirit: who it affects, what's wrong, the WCAG criteria, the offending HTML and the suggested fix.]

**The Keyboard walk** sends a little ghost through the page using only the Tab key, the way people who can't use a mouse move around. On our demo checkout, within three Tab presses the ghost is caught between the newsletter's email field and its Subscribe button. That is a Cursed Loop, and the ghost can't get out.

[IMAGE 04-keyboard-walk-trapped.png | The Keyboard walk: the ghost is trapped in the newsletter dialog, a Cursed Loop.]

**The Whisper walk** reads the page aloud, with captions. It uses a simplified model of what a screen reader announces for each element (its name, role and state, taken from the browser's accessibility tree), so you can hear where the silence is.

[IMAGE 05-whisper-walk.png | The Whisper walk plays what a screen reader would announce, line by line.]

**Daylight** drops the spooky look and gives a plain report you can export as Markdown or JSON, with a scan record (browser version, axe-core version, viewport and time), so anyone can repeat the audit.

[IMAGE 06-daylight.png | Daylight: the plain, exportable report with its scan record.]

## How one audit works

[IMAGE 08-diagram-audit.png | One audit, from URL to Haunting Score.]

Under the costume, THE UNSEEN is strict about evidence. Every haunting comes from real browser data. There is no AI guessing inside the detector.

1. **A real browser.** The page opens in a real Chromium browser that runs without a window. Because the server will open any link you give it, all of the browser's network traffic goes through a guard set up for that one audit. The guard blocks private networks, internal cloud addresses and redirects back to the server itself, so nobody can use the tool to reach systems they shouldn't.
2. **Three readings of the page.** THE UNSEEN reads the accessibility tree (what a screen reader is actually told), runs axe-core (a widely used set of accessibility rule checks), and does a real Tab-key walk to see where the keyboard can go and where it gets stuck.
3. **One set of rules.** A classifier turns those readings into hauntings. It implements the rules in one Kiro steering file, `hauntings.md`, which defines what counts as each haunting, how severe it is, how the score is calculated and what the screen reader line says.
4. **Known gaps.** Some things can't be measured honestly. Contrast over an image or a gradient is one, so THE UNSEEN reports it as "needs a manual check", never as a pass.

## Stopping ghosts before they ship

Finding problems after a site is live is useful, but every code change can bring them back. And more and more code is now written by AI agents. So we asked a second question: what if the agent that writes the page could not finish while a serious ghost was still there?

Kiro, the AI coding agent we built with, supports **hooks**: small checks that run by themselves at set moments. We packaged THE UNSEEN as a **Kiro Power**, an add-on that bundles our MCP server with three skills (`audit-before-done`, `exorcise` and `install-unseen-hooks`) that teach Kiro when to use it. MCP is a standard way for AI agents to use outside tools; here it lets Kiro run the audit itself. A Power can't ship hooks itself, so one of its skills runs a single command, `unseen-mcp install-hooks`, that adds a "ghost gate" to your project.

[IMAGE 09-diagram-ghost-gate.png | The ghost gate: a Stop hook that audits the page before Kiro is allowed to finish.]

The ghost gate is a Stop hook. When Kiro tries to end its turn after changing a page, the gate opens that page in a real browser (your dev server if one is set, otherwise the changed HTML files) and audits it. If a critical haunting is left (a Wraith, a Nameless Spirit, a Whispering Field or a Cursed Loop), it blocks the turn and tells Kiro to fix the source and audit again. After five blocks in a row it gives up, so it can't trap Kiro forever.

We tested it in a real Kiro CLI session. Kiro was asked to add a quantity field to a demo checkout page that already had a button with no name. Kiro added the field, noticed the button, and said "I can add it if you want". Then it tried to end its turn with the ghost still there. The gate blocked it. Kiro audited the page, named the button, and the score went from 15 to 0.

[IMAGE frame-1-50.png | From the demo video: a replay of the logged session. Kiro noticed the problem, offered to fix it, and tried to stop anyway.]

One detail matters here: the Stop hook did not run again by itself after Kiro's extra turn. Claude Code, which was running this test for us, ran the gate by hand afterwards, and it printed "gate passed (score 0, before 15)".

A good model that knows about a problem will still move on unless something holds it there. The gate is that something.

## Night Shift: a crew that patrols while you sleep

Code keeps changing after launch, so we also built **Night Shift**, a crew of four Kiro agents that can patrol a list of sites overnight.

[IMAGE 10-diagram-night-shift.png | Night Shift: four Kiro Crew agents, each with only the tools for its role.]

- **The Warden** leads. It runs the other agents one step at a time and writes the morning report. It never edits source.
- **The Seer** audits each site with THE UNSEEN and returns only new or worse hauntings.
- **The Scribe** drafts one small source fix, in a copy of the site. It is never allowed to hide a problem with `aria-hidden`.
- **The Exorcist** re-audits and keeps the fix only if the ghost is gone and nothing new appeared.

No agent has a shell or general file access. Every step goes through Night Shift's own MCP tools, and each agent gets only the tools for its role. Some questions have a clear yes-or-no answer: is this haunting new, is this change safe, did the score change? A plain command-line tool answers those, not an AI model, so the crew's verdicts don't rest on a model's word.

In a real unattended run on 25 November 2026, we added a bug on purpose: a "Buy now" button that showed only an icon and had no name. The crew found it, added `aria-label="Buy now"`, and the Exorcist kept the fix on its first try. Nobody clicked approve during the run: we had turned on Kiro Crew's opt-in setting that auto-approves scheduled jobs, and the nightly job was started once by hand at 22:10 instead of waiting for its 02:00 schedule. An earlier run that evening had stopped when the Scribe hit a file-size limit, and Kiro added smaller editing tools before this one. The fix went to a local copy, not a live site.

[IMAGE frame-2-12.png | From the demo video: a replay of the Crew security log from the real run, which recorded every Night Shift tool call.]

## How we built it with Kiro

Kiro wrote most of the product's code, plus the steering, specs and hooks behind it. The parts it didn't write are listed under "Who did what" below. Here is what made that work, and what I'd tell anyone building something serious with an AI agent.

**1. Write the rules down first (steering).** Steering files are Markdown rules that Kiro loads into its context. Ours, `hauntings.md`, is set to be included always, so every chat and every CLI run sees it. It defines every ghost: what counts, how severe it is, how it is scored and what the screen reader line says. When `hauntings.md` disagreed with a spec or a code comment, `hauntings.md` won. Once that file was right, every later piece of work inherited it.

**2. Plan before code (specs).** Each part went through a Kiro spec. Four went requirements, then design, then a task list. One, the safe page loader, was a bugfix spec. The five parts were the audit engine, the classifier, the safe page loader, the interface, and the Kiro Power with its MCP server. A separate Claude Code review workflow checked four of the specs before any code was written, and found 30 to 52 problems in each. Kiro then fixed the specs.

**3. Use hooks as guardrails, not just helpers.** Our demo shop, a deliberately broken store called Hollow & Vine, has exactly 97 known ghosts, written down in a file of expected results. On Kiro's first try, it reported every ghost as planted, but an independent check found that most of them didn't fire, and that the expected-results file it had written was mostly wrong. So we had Kiro add pre-tool-use hooks that refuse writes to that file, through its file tools or through shell commands that name the file. After that, the only way for Kiro to pass was to fix the code.

**4. Run Kiro from the terminal for repeatable work.** Most of the build was more than 50 runs of Kiro's command-line agent, without the editor. Each run had one written instruction and a clear test of when it was done. The later runs used a custom agent, `unseen-builder`, whose permissions allow writing code and running tests but deny git commit and push.

**5. Trust tests, not summaries.** An agent saying "all done, all tests pass" is a claim, not proof. After each Kiro run, the test suites were re-run before we accepted the work. Today the project has 1,855 automated tests, and our own app must pass its own audit with zero ghosts on 12 pages, or the end-to-end tests fail.

**6. Give each agent only the tools for its job (Kiro Crew).** That is how Night Shift is built, and it is why we were comfortable letting it run unattended.

**7. The IDE and the CLI are good at different things.** The CLI suited small, repeatable runs: one instruction, a clear finish line, a log entry, and nothing committed until we had checked it. The IDE suited the big interface task list: we ran all of it in one go on Autopilot, and each finished task was checked as it landed.

**8. Use property-based tests for the rules that must always hold.** Our steering files require property-based tests (with fast-check) for rules that must be true for any input: the contrast maths, which haunting wins when two apply, which network addresses the safe page loader must block, and that adding a haunting never lowers the score. In the classifier spec, Kiro first marked the property-test tasks as optional, and we made them mandatory in the next run. Our log has no case of a property test catching a bug that the unit tests missed. They are there so the rules stay true as the code changes.

**Who did what.** We set the direction and made the decisions. We also used another AI assistant, Claude Code, for planning and checking. At our direction, it wrote the product brief and every instruction we gave Kiro. It also started most of the command-line runs, reviewed the specs and code, and re-ran the tests itself instead of trusting Kiro's summary. Claude Code, not Kiro, wrote some of the code: audit-engine tasks 5 to 16 (written while a teammate was out of Kiro credits, then reviewed and adopted by Kiro), a 28-item review fix pass, the whole gothic visual redesign, and a few config edits. It also made a few direct edits to Kiro-written specs and steering. The larger pieces are labelled in the commit history, the smaller edits are recorded in the run log, and the log of every run, failures included, is in the repository.

## The best test: Kiro's own website

A demo shop that we broke on purpose is a friendly test. To see whether THE UNSEEN helps on a real, modern site, we audited Kiro's own homepage, kiro.dev.

[IMAGE 11-diagram-kiro-dev.png | From 64 reported hauntings to 2 real barriers.]

The first result was wrong. THE UNSEEN reported 64 problems, and most were false alarms caused by our own rules, not by kiro.dev. 35 were clearly wrong from the audit data alone: elements with no size inside collapsed menus and a closed cookie dialog, hidden links, and the page's `<head>`. We then had a Claude Code workflow test each of the other 29 one by one on the live site in a real browser, and 25 of them were also false alarms. Our tool did not understand some correct ways of showing which item the keyboard is on, and it flagged text that is hidden on screen on purpose, so that only screen readers read it.

Kiro fixed these rules in two runs, from instructions Claude Code helped us draft, each with a test page that reproduces the patterns. A third run fixed a slowdown and smaller problems that a review of the second run found. Our broken demo shop still showed exactly 97 ghosts, so the fixes did not hide any of its known problems. Kiro also made the slowest step of the audit much faster: on kiro.dev it went from 9.8 seconds to 0.2 seconds.

After the fixes, kiro.dev shows four findings and a score of 23. Two are real barriers. Each was tested on the live site in a real browser, and a second check tried to prove it wrong:

- One interactive demo, "Try Kiro Crew in action", can be clicked with a mouse but can't be reached with a keyboard. kiro.dev's other demos already solve this with a keyboard overlay.
- In one tab panel, focus disappears for one Tab press: the panel itself takes keyboard focus, but its focus outline is turned off.

The other two are borderline: two terminal-style inputs show focus only by a blinking cursor, and with reduced motion on, that cursor disappears, so nothing shows that the input has focus.

[IMAGE 07-kiro-dev-spirit-sight.png | The recorded kiro.dev audit in the replay edition: 4 hauntings, score 23.]

Our own rules were wrong first. Checking kiro.dev by hand is what made the tool better. You can open this audit yourself: it is the kiro.dev card in the replay edition.

## Where this idea can go

THE UNSEEN is one tool, but the pattern underneath it is bigger: **take a failure that is invisible to the people who cause it, make it something they can see and hear, and then put a check in front of the agent that writes the code, so it can't finish until the failure is gone.** Here is where we think that pattern can travel. These are ideas, not features we have built, unless we say so.

[IMAGE 12-diagram-where-next.png | Ideas, not features: where the same pattern could go.]

**Pull requests and code review.** The most natural next step is a check that runs on every pull request and comments the hauntings it introduced, with the same names and fixes. A reviewer who sees "this change adds a Nameless Spirit to the checkout" can ask for a fix before it merges, instead of finding it in an audit months later. This is on our roadmap.

**Any agent that speaks MCP.** THE UNSEEN's audit already runs as an MCP server, and MCP is a standard many coding agents can call. That means the "audit before you say you're done" habit doesn't have to belong to one editor. Any agent that writes web pages could be given the same tool and the same rule.

**Site builders, shop themes and content tools.** A lot of the web isn't hand-coded. It is assembled in website builders, shop themes and content management systems by people who never see the HTML. A check that runs when a page is published, and explains the problem in plain words ("this button has no name, so a screen reader can only say 'button'"), would reach far more pages than any developer tool.

**Other invisible quality gates.** Accessibility is only one kind of invisible failure. The same stop-and-check hook could hold an agent to a performance budget (a page that is too slow on a cheap phone), a security rule (a form that sends data unencrypted), or a privacy rule (a tracker loaded before consent). The structure is the same each time: measure it in a real browser, explain it plainly, and don't let the agent finish until it passes.

**Teaching empathy, not just rules.** The Whisper walk and the Keyboard walk turn out to be good teaching tools. A new developer or designer who hears their own page read aloud hears the problem in a way a list of guidelines can't show. That could fit into onboarding, design reviews or university courses.

**Small businesses and public services.** The places where a silent button hurts most are checkouts, booking pages, and online government and banking forms, the services people can't simply avoid. Many of these are built by small teams or agencies with no accessibility specialist. A tool that names the problem and shows the fix lowers that barrier.

## What automated checks can't do

No tool catches everything. Estimates of how much automated checks find vary widely, from roughly 30 percent to a little over half of real accessibility issues, depending on the study and how you count. THE UNSEEN can't tell you whether alt text is *accurate*, whether the reading order makes sense, whether captions match the audio, or whether a flow is understandable.

Passing THE UNSEEN is a start, not a finish. The real test is still a person who uses a screen reader or a keyboard every day trying to use your site.

## Why a business owner should care

I run Pluraloop, which works with growing businesses in Rwanda, and more of them now sell through a website, a booking page or an online menu. Every customer who can't complete a checkout is a lost sale you never see in your numbers. Fixing a nameless button usually takes minutes. Finding it is the hard part, and that is what THE UNSEEN is for.

## Try it

- [Try THE UNSEEN in your browser](https://priest099.github.io/unseen/) (no install; a replay edition with recorded audits, including kiro.dev)
- [Demo video, 3 minutes](https://youtu.be/eo66tzPamDY)
- [Source code on GitHub](https://github.com/PRIEST099/unseen)
- [Night Shift, our Kiro Crew app](https://github.com/PRIEST099/night-shift)

*This post was written as part of the Kiroween 2026 hackathon.*
