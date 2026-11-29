---
title: Your website might be silent to some customers. We built a tool that lets you hear it.
published: false
description: What we learned building THE UNSEEN, an accessibility auditor, with Kiro. Written as part of the Kiroween 2026 hackathon.
tags: kiroween, kiro, accessibility, ai
---

*This post is written as part of the Kiroween 2026 hackathon. It covers what we built, how we built it with Kiro, and what went wrong along the way.*

## "Button. Button. Button."

Picture a customer who is blind. She shops on her phone with a screen reader, an app that reads each part of the page out loud. At the checkout she hears: "button, button, button". One of those buttons pays. One empties the cart. She can't tell which is which, so she leaves.

The shop owner never finds out. The page looks fine and nothing shows an error. The sale just doesn't happen.

Accessibility means that people with disabilities can use a website. Every year, WebAIM, a US accessibility organisation, tests the home pages of the top one million websites. In 2026, 95.9% of them had accessibility failures that software can detect. Tools to find these failures have existed for years. The problem is that a developer never *experiences* them. A report that says "button has no accessible name" is easy to ignore. Hearing your own checkout say "button, button" is not.

So for Kiroween, my teammate and I built **THE UNSEEN**.

{% embed https://youtu.be/eo66tzPamDY %}

## What it does

You paste a link. THE UNSEEN opens the page in a real browser and reads it the way a screen reader does. Each accessibility failure becomes a "haunting", a ghost with a name:

- A button with no name is a **Nameless Spirit**.
- A form field with no label is a **Whispering Field**.
- A place where the keyboard gets stuck is a **Cursed Loop**.

There are ten types in all. Each one matches a rule in WCAG 2.2, the international standard for accessible websites. You can then look at the page in four ways:

- **Spirit Sight** marks every ghost on a picture of the page, with the rule it breaks, who it hurts, the broken HTML and the fix.
- **Keyboard walk** sends a little ghost through the page using only the Tab key, the way people who can't use a mouse move around. It gets trapped in the Cursed Loops.
- **Whisper walk** reads the page aloud with captions, using a simplified model of what a screen reader announces for each element: its name, role and state, taken from the browser's accessibility tree.
- **Daylight** turns it all into a plain report you can export.

The page gets a Haunting Score. Lower is better. A 0 means the automated checks found no hauntings, but it does not prove the page is accessible.

You can [try it in your browser](https://priest099.github.io/unseen/) without installing anything. It is a replay edition with recorded audits.

## Stopping ghosts before they ship

Finding problems after a site is live is useful, but every code change can bring them back. More and more code is now written by AI agents, so we asked a different question: what if the agent that writes the page could not finish while a serious ghost was still there?

Kiro is an AI coding agent, and it supports *hooks*: small checks that run by themselves at set moments. We packaged THE UNSEEN as a **Kiro Power**, an add-on that bundles our MCP server (so Kiro can call the audit as a tool) with skills that teach Kiro how to use it. A Power can't ship hooks itself, so one of its skills runs a single command, `unseen-mcp install-hooks`, that adds a "ghost gate" to your project.

The ghost gate is a Stop hook. When Kiro tries to end its turn after changing a page, the gate opens that page in a real browser and audits it. If a critical haunting remains, it blocks the turn and tells Kiro to fix the source and audit again. After five blocks in a row it gives up, so it can't trap Kiro forever.

We tested it in a real Kiro CLI session. Kiro was asked to add a quantity field to a demo checkout page that already had a button with no name. Kiro added the field, noticed the button, and said "I can add it if you want". Then it tried to end its turn with the ghost still there. The gate blocked it. Kiro audited the page, named the button, and the score went from 15 to 0.

One honest detail: the Stop hook did not run again by itself after Kiro's extra turn. Claude Code, which was running this test for us, ran the gate by hand afterwards, and it printed "gate passed (score 0, before 15)".

This is the lesson I keep coming back to. A good model that knows about a problem will still move on unless something holds it there.

## How we built it with Kiro

The hackathon rule is that the project must be built with Kiro. Kiro wrote nearly all of the product's code, plus the steering, specs and hooks behind it. Here is what made that work.

**1. Write the rules down first (steering).** Kiro reads "steering" files on every run. Ours, `hauntings.md`, defines every ghost: what counts, how severe it is, how it is scored and what the screen reader line says. When `hauntings.md` disagreed with a spec or a code comment, `hauntings.md` won.

**2. Plan before code (specs).** Each part went through a Kiro spec. Four went requirements, then design, then a task list. One, the safe page loader, was a bugfix spec. The five parts were the audit engine, the classifier, the safe page loader (it stops anyone from using our server to reach private networks), the interface, and the Kiro Power with its MCP server. A separate review workflow checked four of the specs before any code was written, and found 30 to 52 problems in each. Kiro then fixed the specs.

**3. Use hooks as guardrails, not just helpers.** Our demo shop, a deliberately broken store called Hollow & Vine, has exactly 97 known ghosts, written down in a file of expected results. On Kiro's first try, the shop "passed" even though most of the ghosts didn't fire. So we added a pre-tool-use hook that refuses any write to that file, whether through Kiro's file tools or a shell command. After that, the only way for Kiro to pass was to fix the code.

**4. Run Kiro from the terminal for repeatable work.** Most of the build was more than 50 runs of Kiro's command-line agent, without the editor. Each run had one written instruction and a clear test of when it was done. The later runs used a custom agent, `unseen-builder`, whose permissions allow writing code and running tests but deny git commit and push. The large interface task list ran in the Kiro IDE on Autopilot.

**5. Trust tests, not summaries.** An agent saying "all done, all tests pass" is a claim, not proof. After each Kiro run, the test suites were re-run before we accepted the work. Today the project has 1,855 automated tests, and our own app must pass its own audit with zero ghosts on 12 pages, or the end-to-end tests fail.

**6. Give each agent only the tools for its job (Kiro Crew).** We also built Night Shift, a crew of four Kiro agents that can patrol a site overnight. The Warden leads, hands out the work and writes the morning report. The Seer audits each site and finds new or worse ghosts. The Scribe drafts one small fix in a copy of the site. The Exorcist re-checks and keeps the fix only if the ghost is gone and no new one appeared. No agent has a shell or general file access. Every step goes through Night Shift's own MCP tools, and each agent gets only the tools for its role.

**Who did what.** We set the direction and made the decisions. We also used another AI assistant, Claude Code, for planning and checking. At our direction it drafted the product brief and every instruction we gave Kiro, launched most of the command-line runs, reviewed the specs and code, and re-ran the tests itself instead of trusting Kiro's summary. Some code was written by Claude Code, not Kiro: early audit-engine tasks (written while a teammate was out of Kiro credits, then reviewed and adopted by Kiro), a UI fix pass, the whole gothic visual redesign, and a few config edits. All of it is labelled in the commit history, and the full log of every run, failures included, is in the repository.

## The best test: Kiro's own website

To see whether THE UNSEEN helps on a real, modern site, we audited Kiro's own homepage, kiro.dev.

The first result was wrong. THE UNSEEN reported 64 problems, and most were false alarms caused by our own rules, not by kiro.dev. 35 were clearly wrong from the audit data alone: elements with no size inside collapsed menus and a closed cookie dialog, hidden links, and the page's `<head>`. We tested the other 29 by hand on the live site, and 25 of them were also false alarms. Our tool did not understand some correct ways of showing which item the keyboard is on, and it flagged text that is hidden on screen on purpose, so that only screen readers read it.

Kiro fixed these rules in two runs, each with a test page that reproduces the patterns. Our broken demo shop still showed exactly 97 ghosts, so the fixes did not hide any real problems. Kiro also made the slowest step of the audit much faster: on kiro.dev it went from 9.8 seconds to 0.2 seconds.

After the fixes, kiro.dev shows four findings. Two are real barriers. Each was tested on the live site in a real browser, and a second check tried to prove it wrong:

- One interactive demo, "Try Kiro Crew in action", can be clicked with a mouse but can't be reached with a keyboard. kiro.dev's other demos already solve this with a keyboard overlay.
- In one tab panel, you can no longer see which item the keyboard is on.

The other two are borderline: two terminal-style inputs show focus only by a blinking cursor, which stops blinking when reduced motion is on. You can open this audit yourself: it is the kiro.dev card in the [replay edition](https://priest099.github.io/unseen/).

Our own rules were wrong first. Checking kiro.dev by hand is what made the tool better.

## What automated checks can't do

No tool catches everything. Studies disagree on how much automated checks find, from about a third to about half of real barriers, depending on how you count. Passing THE UNSEEN is a start, not a finish. The real test is still a person who uses a screen reader or a keyboard every day trying to use your site.

## Why a business owner should care

I run Pluraloop, which works with growing businesses in Rwanda, and more of them now sell through a website, a booking page or an online menu. Every customer who can't complete a checkout is a lost sale you never see in your numbers. Fixing a nameless button usually takes minutes. Finding it is the hard part, and that is what THE UNSEEN is for.

## Links

- [Try THE UNSEEN in your browser](https://priest099.github.io/unseen/) (no install)
- [Demo video, 3 minutes](https://youtu.be/eo66tzPamDY)
- [Source code on GitHub](https://github.com/PRIEST099/unseen)
- [Night Shift, our Kiro Crew app](https://github.com/PRIEST099/night-shift)

*Written as part of the Kiroween 2026 hackathon.*
