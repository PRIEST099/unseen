import { describe, expect, test } from 'vitest'
import * as fc from 'fast-check'
import { classifyFiles, isInsideRepoText, parseChangedList } from './changed-files.js'

describe('parseChangedList', () => {
  test('trims, drops blanks and duplicates, keeps order, accepts CRLF', () => {
    expect(parseChangedList(' a.html \r\n\r\nb.css\na.html\n  \nc.html')).toEqual(['a.html', 'b.css', 'c.html'])
    expect(parseChangedList('')).toEqual([])
  })
})

describe('classifyFiles', () => {
  test('keeps .html (any case) and skips everything else with a reason', () => {
    expect(classifyFiles(['a/b.html', 'C.HTML', 'x.ts', 'page.html.bak', 'README.md'])).toEqual({
      html: ['a/b.html', 'C.HTML'],
      skipped: [
        { path: 'x.ts', reason: 'not-html' },
        { path: 'page.html.bak', reason: 'not-html' },
        { path: 'README.md', reason: 'not-html' },
      ],
    })
  })

  test('skips absolute and escaping paths even when they end in .html', () => {
    const paths = ['/etc/x.html', '../x.html', 'a/../../x.html', 'C:\\x.html', '..\\x.html']
    expect(classifyFiles(paths).html).toEqual([])
    expect(classifyFiles(paths).skipped.every((s) => s.reason === 'outside-repo')).toBe(true)
  })

  test('property: every path lands in exactly one list, and html entries are safe .html paths', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.string({ maxLength: 20 }), { maxLength: 15 }), async (paths) => {
        const { html, skipped } = classifyFiles(paths)
        expect(html.length + skipped.length).toBe(paths.length)
        for (const p of html) {
          expect(p.toLowerCase().endsWith('.html')).toBe(true)
          expect(isInsideRepoText(p)).toBe(true)
        }
      }),
      { numRuns: 100 }
    )
  })
})
