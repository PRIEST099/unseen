import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { directoryAssetResolver, isInside, resolveInside } from './audit-file.js'

let base: string
let site: string

beforeAll(() => {
  base = mkdtempSync(join(tmpdir(), 'unseen-action-'))
  site = join(base, 'site')
  mkdirSync(join(site, 'img'), { recursive: true })
  writeFileSync(join(site, 'page.html'), '<p>x</p>')
  writeFileSync(join(site, 'img', 'a.svg'), '<svg/>')
  writeFileSync(join(base, 'secret.txt'), 'secret')
  symlinkSync(join(base, 'secret.txt'), join(site, 'link.txt'))
})
afterAll(() => rmSync(base, { recursive: true, force: true }))

describe('directoryAssetResolver', () => {
  test('serves files below its directory with a content type', async () => {
    const asset = await directoryAssetResolver(site)('/img/a.svg')
    expect(asset?.contentType).toBe('image/svg+xml')
    expect(asset?.body.toString()).toBe('<svg/>')
  })
  test('answers nothing for traversal, encoded traversal, symlinks out, directories, missing files', async () => {
    const resolve = directoryAssetResolver(site)
    for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/img/../../secret.txt', '/link.txt', '/img', '/nope.css', '/%00', '/%zz']) {
      expect(await resolve(path), path).toBeUndefined()
    }
  })
})

describe('resolveInside', () => {
  test('accepts a file in the root and refuses outside files and symlinks out', async () => {
    expect(await resolveInside(site, join(site, 'page.html'))).toBeDefined()
    expect(await resolveInside(site, join(site, '..', 'secret.txt'))).toBeUndefined()
    expect(await resolveInside(site, join(site, 'link.txt'))).toBeUndefined()
    expect(await resolveInside(site, join(site, 'gone.html'))).toBeUndefined()
  })
  test('isInside compares path segments, not prefixes', () => {
    expect(isInside('/a/b', '/a/b/c')).toBe(true)
    expect(isInside('/a/b', '/a/bc')).toBe(false)
    expect(isInside('/a/b', '/a')).toBe(false)
  })
})
