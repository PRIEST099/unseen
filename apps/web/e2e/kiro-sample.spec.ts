import { expect, test } from './fixtures'

/**
 * The recorded kiro.dev audit (a site we do not control) beside the three Cursed Shop samples:
 * the four cards lay out cleanly, the card and every view name the site as kiro.dev, and exports use it.
 * The exact score and counts are not asserted: a re-recording may differ.
 */

const KIRO = '/sample/kiro-dev'

const VIEWPORTS = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '375x812', width: 375, height: 812 },
]

test.describe('four sample cards', () => {
  for (const viewport of VIEWPORTS) {
    test(`lay out cleanly at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.goto('/')
      const cards = page.locator('.sample-cards li')
      await expect(cards).toHaveCount(4)
      await expect(page.locator('.sample-card img').last()).toHaveJSProperty('complete', true)

      const boxes = await cards.evaluateAll((items) =>
        items.map((item) => {
          const { left, right, top, width } = item.getBoundingClientRect()
          return { left, right, top, width }
        }),
      )
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, 'horizontal overflow').toBeLessThanOrEqual(0)
      for (const box of boxes) {
        expect(box.left).toBeGreaterThanOrEqual(0)
        expect(box.right).toBeLessThanOrEqual(viewport.width)
      }
      // No card is stretched wider than the others, which is what an orphan on the last row would be.
      const widths = boxes.map((box) => Math.round(box.width))
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1)
      // The rows are even: every row but the last is full, so the last row never holds one lone card
      // unless the layout is a single column.
      const rows = new Map<number, number>()
      for (const box of boxes) rows.set(Math.round(box.top), (rows.get(Math.round(box.top)) ?? 0) + 1)
      const perRow = [...rows.values()]
      const singleColumn = perRow.every((count) => count === 1)
      if (!singleColumn) expect(perRow[perRow.length - 1], `cards per row: ${perRow.join(', ')}`).toBeGreaterThan(1)
    })
  }

  test('the kiro.dev card shows kiro.dev as its site and opens its audit', async ({ page }) => {
    await page.goto('/')
    const card = page.getByRole('button', { name: /^kiro\.dev \(recorded \d{1,2} [A-Z][a-z]+ \d{4}\) Haunting Score/ })
    await expect(card).toHaveCount(1)
    await expect(card).not.toContainText('Cursed Shop')
    await card.click()
    await expect(page).toHaveURL(/\/sample\/kiro-dev$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Spirit Sight: kiro.dev')
  })
})

test.describe('every view opens for /sample/kiro-dev', () => {
  test('Spirit Sight shows at least one haunting', async ({ page }) => {
    await page.goto(KIRO)
    await expect(page.locator('img[alt="Audited page screenshot"]')).toBeVisible()
    await page.getByRole('button', { name: 'Open Spirit Sight' }).click()
    await expect(page.locator('.status-line')).toHaveText(/^Spirit Sight open: [1-9]\d* hauntings?, score \d+$/, { timeout: 10_000 })
  })

  test('Keyboard walk, Whisper walk and Daylight open with kiro.dev in their headings', async ({ page }) => {
    await page.goto(`${KIRO}/keyboard`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keyboard Walk: kiro.dev')
    await expect(page.locator('.walk-step')).toContainText('Step 1 of ')
    await page.goto(`${KIRO}/whisper`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Whisper Walk: kiro.dev')
    await page.goto(`${KIRO}/daylight`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Daylight report: kiro.dev')
  })

  test('exports use kiro.dev in the file name', async ({ page }) => {
    await page.goto(`${KIRO}/daylight`)
    const markdown = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export as Markdown' }).click()
    expect((await markdown).suggestedFilename()).toMatch(/^unseen-audit-kiro\.dev-\d+\.md$/)
    const json = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export as JSON' }).click()
    expect((await json).suggestedFilename()).toMatch(/^unseen-audit-kiro\.dev-\d+\.json$/)
  })
})
