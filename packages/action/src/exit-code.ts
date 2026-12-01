import type { HauntingSeverity } from '@the-unseen/core'
import { atOrAbove } from './severity.js'
import type { FileResult } from './report.js'

/** 1 only when `failOn` is set and some audited file has a haunting at or above it; otherwise 0. */
export function exitCodeFor(results: readonly FileResult[], failOn: HauntingSeverity | undefined): 0 | 1 {
  if (failOn === undefined) return 0
  const found = results.some((r) => r.kind === 'audited' && r.hauntings.some((h) => atOrAbove(h.severity, failOn)))
  return found ? 1 : 0
}
