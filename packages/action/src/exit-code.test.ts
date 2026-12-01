import { describe, expect, test } from 'vitest'
import * as fc from 'fast-check'
import { exitCodeFor } from './exit-code.js'
import type { FileResult, ReportHaunting } from './report.js'
import { fileResult, severity } from '../tests/arbitraries/report.js'
import { atOrAbove } from './severity.js'

const h = (s: ReportHaunting['severity']): ReportHaunting => ({ type: 'TheFog', severity: s, wcag: ['1.4.3'], element: 'e', fix: 'f' })
const file = (...s: ReportHaunting['severity'][]): FileResult => ({ kind: 'audited', path: 'a.html', score: 1, hauntings: s.map(h) })

describe('exitCodeFor', () => {
  test('is 0 without --fail-on, whatever was found', () => {
    expect(exitCodeFor([file('Wraith')], undefined)).toBe(0)
  })
  test('is 1 only when a haunting is at or above --fail-on', () => {
    expect(exitCodeFor([file('Restless')], 'Restless')).toBe(1)
    expect(exitCodeFor([file('Wraith')], 'Restless')).toBe(1)
    expect(exitCodeFor([file('Banished')], 'Restless')).toBe(0)
    expect(exitCodeFor([file('Banished')], 'Banished')).toBe(1)
    expect(exitCodeFor([file()], 'Banished')).toBe(0)
    expect(exitCodeFor([], 'Banished')).toBe(0)
  })
  test('a failed audit does not set the exit code', () => {
    expect(exitCodeFor([{ kind: 'failed', path: 'a.html', errorName: 'X' }], 'Banished')).toBe(0)
  })
  test('property: 1 iff some haunting is at or above the threshold', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fileResult, { maxLength: 5 }), fc.option(severity, { nil: undefined }), async (results, failOn) => {
        const expected = failOn !== undefined && results.some((r) => r.kind === 'audited' && r.hauntings.some((x) => atOrAbove(x.severity, failOn)))
        expect(exitCodeFor(results, failOn)).toBe(expected ? 1 : 0)
      }),
      { numRuns: 100 }
    )
  })
})
