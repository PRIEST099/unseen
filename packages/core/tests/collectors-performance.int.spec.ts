import { test, expect } from '@playwright/test'
import { BrowserPool, collectEventListeners } from '../src/runner/browser.js'
import { startPagesServer, type PagesServer } from './fixtures/pages-server.js'
import { withPage } from './fixtures/load.js'
import { backendIdOf } from './fixtures/dom.js'

let pages: PagesServer
let pool: BrowserPool
test.beforeAll(async () => {
  pages = await startPagesServer()
  pool = new BrowserPool({ maxConcurrency: 1 })
})
test.afterAll(async () => {
  await pool.close()
  await pages.close()
})

const ANY_PAGE = (): string => `${pages.baseUrl}/fog-backgrounds.html`

test('listener signals come out in document order even when the elements were created in another order', async () => {
  await withPage(pool, ANY_PAGE(), async (page) => {
    await page.evaluate(() => {
      document.body.innerHTML = '<div id="host"></div>'
      const host = document.getElementById('host')!
      // Appended in reverse with insertBefore, so creation order is the opposite of document order.
      for (let i = 39; i >= 0; i--) {
        const el = document.createElement('div')
        el.id = `c${i}`
        el.addEventListener('click', () => undefined)
        host.insertBefore(el, host.firstChild)
        // plain neighbour without listeners, to vary the gaps
        host.insertBefore(document.createElement('span'), el)
      }
      // Creation order of the listeners: highest index first, then re-inserted in document order above.
    })
    const { signals, errors } = await collectEventListeners(page)
    expect(errors).toEqual([])
    const expected: number[] = []
    for (let i = 0; i < 40; i++) expected.push(Number(await backendIdOf(page, `#c${i}`)))
    expect(signals.map((s) => s.backendDOMNodeId)).toEqual(expected)
    expect(signals.every((s) => s.tagName === 'div' && s.eventTypes.join() === 'click')).toBe(true)
  })
})

test('listener signals follow document order after nodes are moved', async () => {
  await withPage(pool, ANY_PAGE(), async (page) => {
    await page.evaluate(() => {
      document.body.innerHTML = ''
      const made: HTMLElement[] = []
      for (let i = 0; i < 30; i++) {
        const el = document.createElement('div')
        el.id = `m${i}`
        el.addEventListener('mousedown', () => undefined)
        made.push(el)
      }
      for (const el of made.slice().reverse()) document.body.insertBefore(el, document.body.firstChild)
    })
    const { signals } = await collectEventListeners(page)
    const expected: number[] = []
    for (let i = 0; i < 30; i++) expected.push(Number(await backendIdOf(page, `#m${i}`)))
    expect(signals.map((s) => s.backendDOMNodeId)).toEqual(expected)
  })
})

test('performance guard: 5,000 elements with 300 listeners are collected in under 3 s', async () => {
  test.setTimeout(120_000)
  await withPage(pool, ANY_PAGE(), async (page) => {
    await page.evaluate(() => {
      const types = ['click', 'mousedown', 'pointerdown']
      const root = document.createElement('div')
      for (let i = 0; i < 4_990; i++) {
        const el = document.createElement('span')
        if (i % 16 === 0 && i / 16 < 300) el.addEventListener(types[(i / 16) % 3]!, () => undefined)
        root.appendChild(el)
      }
      document.body.innerHTML = ''
      document.body.appendChild(root)
    })
    const count = await page.evaluate(() => document.querySelectorAll('*').length)
    expect(count).toBeGreaterThanOrEqual(4_990)
    const started = Date.now()
    const { signals, errors } = await collectEventListeners(page)
    const elapsed = Date.now() - started
    console.log(`collectEventListeners: ${elapsed} ms for ${count} elements, ${signals.length} signals`)
    expect(errors).toEqual([])
    expect(signals).toHaveLength(300)
    expect(elapsed).toBeLessThan(3_000)
  })
})
