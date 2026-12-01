import type { HauntingSeverity } from '@the-unseen/core'
import { parseSeverity, SEVERITIES } from './severity.js'

export type CliOptions = {
  changedFiles: string | undefined // a file path; undefined means stdin
  root: string | undefined
  minSeverity: HauntingSeverity
  failOn: HauntingSeverity | undefined
}

export class UsageError extends Error {}

export const USAGE = `Usage: unseen-pr-audit [--changed-files <file>] [--root <dir>] [--min-severity ${SEVERITIES.join('|')}] [--fail-on ${SEVERITIES.join('|')}]
Reads newline-separated changed files from --changed-files or stdin.`

function severityValue(flag: string, value: string | undefined): HauntingSeverity {
  const severity = value === undefined ? undefined : parseSeverity(value)
  if (severity === undefined) throw new UsageError(`${flag} must be one of ${SEVERITIES.join(', ')}`)
  return severity
}

function stringValue(flag: string, value: string | undefined): string {
  if (value === undefined || value === '') throw new UsageError(`${flag} needs a value`)
  return value
}

/** Parses `--flag value` pairs. Anything unknown is a usage error. */
export function parseArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = { changedFiles: undefined, root: undefined, minSeverity: 'Restless', failOn: undefined }
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i]
    const value = argv[i + 1]
    if (flag === '--changed-files') options.changedFiles = stringValue(flag, value)
    else if (flag === '--root') options.root = stringValue(flag, value)
    else if (flag === '--min-severity') options.minSeverity = severityValue(flag, value)
    else if (flag === '--fail-on') options.failOn = severityValue(flag, value)
    else throw new UsageError(`unknown argument: ${flag ?? ''}`)
  }
  return options
}
