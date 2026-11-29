// Renders the five blog diagrams in diagrams.html to ../08-12-*.png.
// Run from apps/web so Playwright resolves:  node ../../docs/brief/submission/blog-images/source/blog-diagrams.mjs
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'
const OUT = fileURLToPath(new URL('../', import.meta.url))
const b = await chromium.launch({ channel: process.env.UNSEEN_CHROMIUM_CHANNEL || undefined })
const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })
await p.goto(new URL('./diagrams.html', import.meta.url).href)
const names = { d1: '08-diagram-audit.png', d2: '09-diagram-ghost-gate.png', d3: '10-diagram-night-shift.png', d4: '11-diagram-kiro-dev.png', d5: '12-diagram-where-next.png' }
for (const [id, n] of Object.entries(names)) { await p.locator('#' + id).screenshot({ path: OUT + n }); console.log(n) }
await b.close()
