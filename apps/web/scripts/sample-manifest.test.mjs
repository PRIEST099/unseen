import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  externalSampleName,
  formatRecordedDate,
  mergeIntoIndexFile,
  mergeManifestEntry,
  parseOnlyArg,
} from './sample-manifest.mjs'

const KNOWN = ['cursed-shop-index', 'cursed-shop-product', 'kiro-dev']

describe('parseOnlyArg', () => {
  it('returns undefined without the flag', () => {
    expect(parseOnlyArg([], KNOWN)).toBeUndefined()
    expect(parseOnlyArg(['--other'], KNOWN)).toBeUndefined()
  })

  it('reads a known id in both spellings', () => {
    expect(parseOnlyArg(['--only', 'kiro-dev'], KNOWN)).toBe('kiro-dev')
    expect(parseOnlyArg(['--only=cursed-shop-index'], KNOWN)).toBe('cursed-shop-index')
  })

  it('rejects an unknown id and names the known ones', () => {
    expect(() => parseOnlyArg(['--only', 'nope'], KNOWN)).toThrow(/"nope".*cursed-shop-index, cursed-shop-product, kiro-dev/)
  })

  it('rejects a missing value', () => {
    expect(() => parseOnlyArg(['--only'], KNOWN)).toThrow(/needs a sample id.*kiro-dev/)
    expect(() => parseOnlyArg(['--only', '--x'], KNOWN)).toThrow(/needs a sample id/)
    expect(() => parseOnlyArg(['--only='], KNOWN)).toThrow(/needs a sample id/)
  })
})

describe('names', () => {
  it('formats the recording date without a leading zero', () => {
    expect(formatRecordedDate(new Date(2026, 10, 29))).toBe('29 November 2026')
    expect(formatRecordedDate(new Date(2026, 0, 5))).toBe('5 January 2026')
  })

  it('builds the external sample name', () => {
    expect(externalSampleName('kiro.dev', new Date(2026, 10, 29))).toBe('kiro.dev (recorded 29 November 2026)')
  })
})

describe('mergeManifestEntry', () => {
  const a = { id: 'a', score: 1 }
  const b = { id: 'b', score: 2 }

  it('appends a new id at the end', () => {
    expect(mergeManifestEntry([a, b], { id: 'c', score: 3 })).toEqual([a, b, { id: 'c', score: 3 }])
  })

  it('replaces an entry with the same id in place and keeps the others', () => {
    const merged = mergeManifestEntry([a, b], { id: 'a', score: 9 })
    expect(merged).toEqual([{ id: 'a', score: 9 }, b])
    expect(merged[1]).toBe(b)
  })

  it('does not change its input', () => {
    const input = [a]
    mergeManifestEntry(input, { id: 'z' })
    expect(input).toEqual([a])
  })
})

describe('mergeIntoIndexFile', () => {
  let dir
  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 'unseen-samples-'))
  })
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  const existing = [
    { id: 'cursed-shop-index', name: 'Home', score: 98 },
    { id: 'cursed-shop-product', name: 'Product', score: 70 },
  ]

  it('appends a new entry, leaving other entries and files untouched', async () => {
    await writeFile(path.join(dir, 'index.json'), JSON.stringify(existing, null, 2))
    await writeFile(path.join(dir, 'cursed-shop-index.json'), 'untouched')
    const merged = await mergeIntoIndexFile(dir, { id: 'kiro-dev', name: 'kiro.dev', score: 23 })
    expect(merged).toEqual([...existing, { id: 'kiro-dev', name: 'kiro.dev', score: 23 }])
    expect(JSON.parse(await readFile(path.join(dir, 'index.json'), 'utf8'))).toEqual(merged)
    expect(await readFile(path.join(dir, 'cursed-shop-index.json'), 'utf8')).toBe('untouched')
  })

  it('replaces an existing id and keeps the order', async () => {
    const withKiro = [...existing, { id: 'kiro-dev', name: 'old', score: 1 }]
    await writeFile(path.join(dir, 'index.json'), JSON.stringify(withKiro, null, 2))
    const merged = await mergeIntoIndexFile(dir, { id: 'kiro-dev', name: 'new', score: 23 })
    expect(merged).toEqual([...existing, { id: 'kiro-dev', name: 'new', score: 23 }])
  })

  it('keeps the file byte-for-byte identical when the same entry is merged again', async () => {
    const text = JSON.stringify([...existing, { id: 'kiro-dev', score: 23 }], null, 2)
    await writeFile(path.join(dir, 'index.json'), text)
    await mergeIntoIndexFile(dir, { id: 'kiro-dev', score: 23 })
    expect(await readFile(path.join(dir, 'index.json'), 'utf8')).toBe(text)
  })

  it('creates the index when there is none', async () => {
    expect(await mergeIntoIndexFile(dir, { id: 'kiro-dev' })).toEqual([{ id: 'kiro-dev' }])
  })
})
