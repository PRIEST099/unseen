import * as fc from 'fast-check'
import type { FileResult, ReportHaunting } from '../../src/report.js'
import { SEVERITIES } from '../../src/severity.js'
import type { HauntingType } from '@the-unseen/core'

const TYPES: readonly HauntingType[] = [
  'NamelessSpirit', 'HollowPortrait', 'TheFog', 'LostSoul', 'CursedLoop',
  'InvisibleWanderer', 'WhisperingField', 'SilentTongue', 'ShatteredOrder', 'TheVeiled',
]

const HOSTILE = ['<script>alert(1)</script>', '<!-- the-unseen-pr-audit -->', '|', '`', '@octocat', 'http://evil.example/x', '![x](http://e/x.png)', '\n## injected', '<img src=x onerror=1>', '&lt;', '\\']

/** Free text with a strong bias towards characters that matter in Markdown and HTML. */
export const hostileText: fc.Arbitrary<string> = fc
  .array(fc.oneof(fc.string({ maxLength: 12 }), fc.constantFrom(...HOSTILE), fc.fullUnicodeString({ maxLength: 6 })), { maxLength: 6 })
  .map((parts) => parts.join(' '))

export const severity: fc.Arbitrary<(typeof SEVERITIES)[number]> = fc.constantFrom(...SEVERITIES)

export const reportHaunting: fc.Arbitrary<ReportHaunting> = fc.record({
  type: fc.constantFrom(...TYPES),
  severity,
  wcag: fc.array(fc.constantFrom('1.1.1', '1.4.3', '2.1.2', '4.1.2'), { minLength: 1, maxLength: 3 }),
  element: hostileText,
  fix: hostileText,
})

export const fileResult: fc.Arbitrary<FileResult> = fc.oneof(
  fc.record({
    kind: fc.constant('audited' as const),
    path: hostileText,
    score: fc.integer({ min: 0, max: 100 }),
    hauntings: fc.array(reportHaunting, { maxLength: 40 }),
  }),
  fc.record({ kind: fc.constant('failed' as const), path: hostileText, errorName: hostileText })
)
