import { describe, expect, test } from 'vitest'
import { parseArgs, UsageError } from './args.js'

describe('parseArgs', () => {
  test('defaults to Restless, no fail-on, stdin', () => {
    expect(parseArgs([])).toEqual({ changedFiles: undefined, root: undefined, minSeverity: 'Restless', failOn: undefined })
  })
  test('reads every flag', () => {
    expect(parseArgs(['--changed-files', 'f.txt', '--root', '/r', '--min-severity', 'Banished', '--fail-on', 'Wraith'])).toEqual({
      changedFiles: 'f.txt', root: '/r', minSeverity: 'Banished', failOn: 'Wraith',
    })
  })
  test('rejects unknown flags, bad severities and missing values', () => {
    expect(() => parseArgs(['--nope', 'x'])).toThrow(UsageError)
    expect(() => parseArgs(['--min-severity', 'restless'])).toThrow(UsageError)
    expect(() => parseArgs(['--fail-on', 'High'])).toThrow(UsageError)
    expect(() => parseArgs(['--root'])).toThrow(UsageError)
  })
})
