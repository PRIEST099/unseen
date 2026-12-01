import { test, expect } from '@playwright/test'
import { auditHtml, getPool } from '../src/index.js'
import type { AssetResolver } from '../src/index.js'

// Expected: the page body has a fixed pale-grey-on-white colour only when the stylesheet loads.
const PAGE = `<!doctype html><html lang="en"><head><title>t</title><link rel="stylesheet" href="fog.css"></head>
<body><main><h1>Title</h1><p id="p">Faint words</p></main></body></html>`

test.afterAll(async () => {
  await getPool().close()
})

/** The text colour the audit recorded for "Faint words": rgb(1, 2, 3) only when fog.css was served. */
async function loadedColour(resolveAsset: AssetResolver | undefined): Promise<string> {
  const raw = await auditHtml(PAGE, { resolveAsset })
  return Object.values(raw.textNodeStyles).some((t) => t.color === 'rgb(1, 2, 3)') ? 'rgb(1, 2, 3)' : 'default'
}

test('auditHtml answers relative subresources through resolveAsset', async () => {
  const requested: string[] = []
  const colour = await loadedColour(async (path) => {
    requested.push(path)
    return path === '/fog.css' ? { contentType: 'text/css', body: Buffer.from('#p{color:rgb(1,2,3)}') } : undefined
  })
  expect(requested).toContain('/fog.css')
  expect(colour).toBe('rgb(1, 2, 3)')
})

test('auditHtml without resolveAsset keeps relative subresources a 404', async () => {
  expect(await loadedColour(undefined)).not.toBe('rgb(1, 2, 3)')
})

test('a resolver that throws or finds nothing gives a 404, not a failed audit', async () => {
  expect(await loadedColour(async () => { throw new Error('boom') })).not.toBe('rgb(1, 2, 3)')
})
