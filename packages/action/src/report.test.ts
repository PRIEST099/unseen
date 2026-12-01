import { describe, expect, test } from 'vitest'
import * as fc from 'fast-check'
import { buildReport, COVERAGE_NOTE, escapeText, MARKER, MAX_HAUNTINGS_PER_FILE, orderHauntings } from './report.js'
import type { FileResult, ReportHaunting } from './report.js'
import { fileResult, hostileText, severity } from '../tests/arbitraries/report.js'

const h = (over: Partial<ReportHaunting>): ReportHaunting => ({
  type: 'TheFog', severity: 'Banished', wcag: ['1.4.3'], element: '<p>x</p>', fix: 'Raise the contrast.', ...over,
})
const audited = (path: string, hauntings: ReportHaunting[], score = 10): FileResult => ({ kind: 'audited', path, score, hauntings })
const count = (text: string, part: string): number => text.split(part).length - 1

describe('buildReport', () => {
  test('orders hauntings by severity, then type precedence, then input order', () => {
    const ordered = orderHauntings([
      h({ type: 'TheFog', severity: 'Banished', element: 'a' }),
      h({ type: 'TheFog', severity: 'Wraith', element: 'b' }),
      h({ type: 'CursedLoop', severity: 'Wraith', element: 'c' }),
      h({ type: 'TheFog', severity: 'Wraith', element: 'd' }),
    ])
    expect(ordered.map((x) => x.element)).toEqual(['c', 'b', 'd', 'a'])
  })

  test('orders files by path', () => {
    const report = buildReport([audited('b.html', []), audited('a.html', [])], [], 'Restless')
    expect(report.indexOf('a\\.html')).toBeLessThan(report.indexOf('b\\.html'))
  })

  test('shows only hauntings at or above the minimum and counts the rest', () => {
    const results = [audited('a.html', [h({ severity: 'Wraith', type: 'CursedLoop', element: 'KEEP' }), h({ severity: 'Banished', element: 'DROP' })])]
    const restless = buildReport(results, [], 'Restless')
    expect(restless).toContain('KEEP')
    expect(restless).not.toContain('DROP')
    expect(restless).toContain('1 below Restless not shown.')
    expect(buildReport(results, [], 'Banished')).toContain('DROP')
    const wraith = buildReport([audited('a.html', [h({ severity: 'Banished' })])], [], 'Wraith')
    expect(wraith).toContain('No hauntings at or above Wraith. 1 below Wraith not shown.')
  })

  test('a clean file says "No hauntings found" with its score', () => {
    const report = buildReport([audited('a.html', [], 0)], [], 'Restless')
    expect(report).toContain('No hauntings found.')
    expect(report).toContain('Haunting score: **0**')
  })

  test('lists each haunting with severity, type, WCAG, element and fix', () => {
    const report = buildReport([audited('a.html', [h({ severity: 'Wraith', type: 'CursedLoop', wcag: ['2.1.2'], fix: 'Let Escape close it' })])], [], 'Restless')
    expect(report).toContain('**Wraith: Cursed Loop** (WCAG 2\\.1\\.2)')
    expect(report).toContain('Fix: Let Escape close it')
    expect(report).toContain('Element: ')
  })

  test('puts the marker once, at the start, and the coverage caveat at the end', () => {
    const report = buildReport([audited('a.html', [])], [{ path: 'x.ts', reason: 'not-html' }], 'Restless')
    expect(count(report, MARKER)).toBe(1)
    expect(report.startsWith(MARKER)).toBe(true)
    expect(report.trimEnd().endsWith(COVERAGE_NOTE)).toBe(true)
    expect(COVERAGE_NOTE).toContain('30–40%')
    expect(report.replace(COVERAGE_NOTE, '')).not.toMatch(/compliant|accessible/i)
  })

  test('names skipped files and failed audits', () => {
    const report = buildReport(
      [{ kind: 'failed', path: 'bad.html', errorName: 'AuditTimeoutError' }],
      [{ path: 'src/app.ts', reason: 'not-html' }, { path: 'gone.html', reason: 'missing' }],
      'Restless'
    )
    expect(report).toContain('src/app\\.ts: not an HTML file')
    expect(report).toContain('gone\\.html: missing or deleted')
    expect(report).toContain('The audit failed (AuditTimeoutError)')
  })

  test('caps the list per file', () => {
    const many = Array.from({ length: MAX_HAUNTINGS_PER_FILE + 5 }, () => h({ severity: 'Wraith' }))
    const report = buildReport([audited('a.html', many)], [], 'Restless')
    expect(count(report, 'Element: ')).toBe(MAX_HAUNTINGS_PER_FILE)
    expect(report).toContain('…and 5 more.')
  })

  test('a snippet with <script> and | stays inert', () => {
    const evil = '<script>alert(1)</script> | <!-- the-unseen-pr-audit --> @octocat http://evil.example'
    const report = buildReport([audited('a|<b>.html', [h({ severity: 'Wraith', element: evil, fix: evil })])], [{ path: '<i>.md', reason: 'not-html' }], 'Restless')
    expect(report).not.toContain('<script')
    expect(report).not.toContain('<b>')
    expect(report).not.toContain('<i>')
    expect(report).toContain('&lt;script&gt;')
    expect(report).not.toMatch(/(?<!\\)\|/)
    expect(report).not.toContain('@octocat')
    expect(report).not.toContain('http://')
    expect(count(report, MARKER)).toBe(1)
  })
})

describe('escapeText', () => {
  test('is a plain one-line string for hostile input', () => {
    expect(escapeText('a\nb\r\n\t<c>')).toBe('a b &lt;c&gt;')
    expect(escapeText('[x](y)')).toBe('\\[x\\]\\(y\\)')
  })
})

describe('properties', () => {
  test('property: any results give exactly one marker and no unescaped < outside it', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fileResult, { maxLength: 5 }), severity, async (results, minimum) => {
        const report = buildReport(results, results.map((r) => ({ path: r.path, reason: 'not-html' as const })), minimum)
        expect(count(report, MARKER)).toBe(1)
        expect(report.replace(MARKER, '')).not.toContain('<')
      }),
      { numRuns: 200 }
    )
  })

  test('property: escaped text has no raw angle bracket, ampersand, @, colon, pipe, backtick or line break', async () => {
    await fc.assert(
      fc.asyncProperty(hostileText, async (text) => {
        const out = escapeText(text)
        expect(out).not.toMatch(/[<>@:\n\r]/)
        // Drop the escape pairs and the entities we emit; nothing special may remain.
        const rest = out.replace(/\\[\s\S]/g, '').replace(/&(amp|lt|gt|#64|#58);/g, '')
        expect(rest).not.toMatch(/[|`*_[\]()#&{}~+!<>@:\\-]/)
      }),
      { numRuns: 200 }
    )
  })

  test('property: the report is deterministic and does not depend on result order', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fileResult, { maxLength: 4 }), severity, async (results, minimum) => {
        const unique = results.filter((r, i) => results.findIndex((o) => o.path === r.path) === i)
        expect(buildReport([...unique].reverse(), [], minimum)).toBe(buildReport(unique, [], minimum))
      }),
      { numRuns: 100 }
    )
  })

  test('property: shown hauntings are exactly those at or above the minimum', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.record({ type: fc.constant('TheFog' as const), severity, wcag: fc.constant(['1.4.3']), element: fc.constant('E'), fix: fc.constant('F') }), { maxLength: 20 }), severity, async (list, minimum) => {
        const order = { Wraith: 0, Restless: 1, Banished: 2 }
        const expected = list.filter((x) => order[x.severity] <= order[minimum]).length
        const report = buildReport([audited('a.html', list)], [], minimum)
        expect(count(report, 'Element: ')).toBe(Math.min(expected, MAX_HAUNTINGS_PER_FILE))
      }),
      { numRuns: 100 }
    )
  })
})
