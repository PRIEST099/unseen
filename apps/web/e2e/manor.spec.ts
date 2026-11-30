import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * The manor theme's one rule (design-system.md, "Solid panels only"): text sits on a solid panel,
 * never over a photograph, a gradient or the damask. The self-audit proves axe can measure the
 * text; these checks prove the reason, by looking at what each word is actually painted on.
 */

const SAMPLE = '/sample/cursed-shop-index'
const PAGES: ReadonlyArray<{ title: string; path: string; banner: string | null }> = [
  { title: 'Landing', path: '/', banner: null },
  { title: 'Spirit Sight', path: SAMPLE, banner: '.lens-banner-spirit' },
  { title: 'Keyboard walk', path: `${SAMPLE}/keyboard`, banner: '.lens-banner-keyboard' },
  { title: 'Whisper walk', path: `${SAMPLE}/whisper`, banner: '.lens-banner-whisper' },
  { title: 'Daylight', path: `${SAMPLE}/daylight`, banner: '.lens-banner-daylight' },
  { title: '404', path: '/nonexistent', banner: null },
]

type Finding = { text: string; reason: string }

/** Every visible word of the app's own UI, with where it is painted. The audited screenshot is excluded: it is the audited site. */
async function textOnImages(page: Page): Promise<Finding[]> {
  return page.evaluate((): Finding[] => {
    const findings: Finding[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const text = (node.nodeValue ?? '').trim()
      const parent = node.parentElement
      if (text === '' || parent === null || parent.closest('.stage-frame, script, style, noscript') !== null) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const rect = range.getBoundingClientRect()
      // Visually hidden text (the announcer, the skip link when off-screen) paints nothing.
      if (rect.width < 2 || rect.height < 2) continue
      const label = text.slice(0, 40)
      if (parent.closest('.painting') !== null) {
        findings.push({ text: label, reason: 'inside a painting' })
        continue
      }
      for (let el: Element | null = parent; el !== null; el = el.parentElement) {
        const style = getComputedStyle(el)
        if (style.backgroundImage !== 'none') {
          findings.push({ text: label, reason: `nearest background is an image or gradient on <${el.tagName.toLowerCase()}>` })
          break
        }
        if (style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.backgroundColor !== 'transparent') break
      }
    }
    return findings
  })
}

test.describe('Manor theme: text only on solid panels', () => {
  for (const { title, path } of PAGES) {
    test(`${title}: every word is painted on a solid colour`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await textOnImages(page)).toEqual([])
    })
  }

  test('the check itself sees text over an image', async ({ page }) => {
    await page.goto('/nonexistent')
    await page.evaluate(() => {
      const p = document.createElement('p')
      p.textContent = 'over the painting'
      document.querySelector('.painting')?.append(p)
    })
    expect(await textOnImages(page)).toEqual([{ text: 'over the painting', reason: 'inside a painting' }])
  })

  for (const { title, path, banner } of PAGES) {
    if (banner === null) continue
    test(`${title}: the banner is a decorative painting and no text overlaps its picture`, async ({ page }) => {
      await page.goto(path)
      const painting = page.locator(banner)
      await expect(painting).toBeVisible()
      const image = painting.locator('img')
      await expect(image).toHaveAttribute('alt', '')
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
      await expect(painting.locator('a, button, input, [tabindex]')).toHaveCount(0)
      await expect(painting).toHaveText('')

      const overlaps = await page.evaluate((selector: string): string[] => {
        const picture = document.querySelector(`${selector} img`)?.getBoundingClientRect()
        if (picture === undefined) return ['no banner image']
        const found: string[] = []
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
          const range = document.createRange()
          range.selectNodeContents(node)
          const r = range.getBoundingClientRect()
          if (r.width < 2 || r.height < 2 || (node.nodeValue ?? '').trim() === '') continue
          const crosses = r.left < picture.right && r.right > picture.left && r.top < picture.bottom && r.bottom > picture.top
          if (crosses) found.push((node.nodeValue ?? '').trim().slice(0, 40))
        }
        return found
      }, banner)
      expect(overlaps).toEqual([])
    })
  }

  test('the landing plaque covers the painting only where it is solid, and no word is inside the painting', async ({ page }) => {
    await page.goto('/')
    const plaque = page.locator('.hero-plaque')
    await expect(plaque).toBeVisible()
    const style = await plaque.evaluate((el) => {
      const s = getComputedStyle(el)
      return { color: s.backgroundColor, image: s.backgroundImage, z: s.zIndex, position: s.position }
    })
    expect(style.image).toBe('none')
    expect(style.color).not.toBe('rgba(0, 0, 0, 0)')
    expect(style.position).toBe('relative')
    expect(Number(style.z)).toBeGreaterThan(0)
    await expect(page.locator('.hero-painting')).toHaveText('')
  })
})
