// Retakes the six app screenshots (02-07) from the live replay edition into ../
// Run from apps/web so Playwright resolves:  node ../../docs/brief/submission/blog-images/source/blog-shots.mjs
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'
const OUT = fileURLToPath(new URL('../', import.meta.url))
const BASE = 'https://priest099.github.io/unseen'
const browser = await chromium.launch({ channel: process.env.UNSEEN_CHROMIUM_CHANNEL || undefined })
const ctx = await browser.newContext({ viewport: { width: 1400, height: 860 }, deviceScaleFactor: 1.5 })
await ctx.addInitScript(() => { try { sessionStorage.setItem('unseen.intro-seen', '1') } catch {} })
const page = await ctx.newPage()
const toH1 = async () => { await page.getByRole('heading', { level: 1 }).evaluate((h) => window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 16)); await page.waitForTimeout(900) }
const shot = async (name, opts = {}) => { await page.waitForTimeout(500); await page.screenshot({ path: OUT + name, ...opts }); console.log('shot', name) }
const SPIRIT = async (id) => {
  await page.goto(`${BASE}/sample/${id}`)
  await page.locator('img[alt="Audited page screenshot"]').waitFor()
  await page.getByRole('button', { name: 'Open Spirit Sight' }).click()
  await page.locator('.status-line').filter({ hasText: /Spirit Sight open/ }).waitFor({ timeout: 15000 })
}
await SPIRIT('cursed-shop-checkout'); await toH1(); await shot('02-spirit-sight-checkout.png')
const trigger = page.locator('.haunting-overlay-button[aria-label^="Nameless Spirit"]').first()
await trigger.scrollIntoViewIfNeeded(); await trigger.click()
const dlg = page.getByRole('dialog'); await dlg.waitFor(); await page.waitForTimeout(700)
await dlg.screenshot({ path: OUT + '03-haunting-dialog.png' }); console.log('shot dialog')
await page.keyboard.press('Escape')
await page.goto(`${BASE}/sample/cursed-shop-checkout/keyboard`)
await page.getByLabel('Speed').selectOption('2')
await page.getByRole('button', { name: 'Play', exact: true }).click()
await page.getByText('Cursed Loop: trapped').first().waitFor({ timeout: 30000 })
await toH1(); await shot('04-keyboard-walk-trapped.png')
await page.goto(`${BASE}/sample/cursed-shop-checkout/whisper`); await toH1(); await shot('05-whisper-walk.png')
await page.goto(`${BASE}/sample/cursed-shop-checkout/daylight`); await page.getByRole('region', { name: 'Scan record' }).waitFor(); await toH1(); await shot('06-daylight.png')
await SPIRIT('kiro-dev'); await toH1(); await shot('07-kiro-dev-spirit-sight.png')
await browser.close()
