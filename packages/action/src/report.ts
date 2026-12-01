import type { HauntingSeverity, HauntingType } from '@the-unseen/core'
import type { SkippedFile, SkipReason } from './changed-files.js'
import { atOrAbove, DISPLAY_NAME, SEVERITY_RANK, TYPE_RANK } from './severity.js'

/** Hidden marker; the action finds its own comment by it. The report holds it exactly once. */
export const MARKER = '<!-- the-unseen-pr-audit -->'

export const COVERAGE_NOTE =
  'Automated checks find only about 30–40% of WCAG issues. This report does not show that a page is accessible or compliant; manual testing with a keyboard and a screen reader is still needed.'

export const MAX_HAUNTINGS_PER_FILE = 25

export type ReportHaunting = {
  type: HauntingType
  severity: HauntingSeverity
  wcag: readonly string[] // criterion ids, primary first
  element: string // the element's HTML snippet
  fix: string // the fix instruction
}

export type FileResult =
  | { kind: 'audited'; path: string; score: number; hauntings: readonly ReportHaunting[] }
  | { kind: 'failed'; path: string; errorName: string }

const SYMBOL: Readonly<Record<HauntingSeverity, string>> = { Wraith: '👻', Restless: '🌫️', Banished: '💀' }

const SKIP_TEXT: Readonly<Record<SkipReason, string>> = {
  'not-html': 'not an HTML file',
  'outside-repo': 'outside the repository',
  missing: 'missing or deleted',
}

const MD_PUNCTUATION = /[\\`*_{}[\]()#+\-.!|~]/g
const ENTITIES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '@': '&#64;', ':': '&#58;' }

/**
 * Makes untrusted text inert in GitHub Markdown: Markdown punctuation is backslash-escaped, and
 * `& < > @ :` become numeric or named entities, so no tag, link, autolink or mention can form.
 * Control characters and line breaks collapse to single spaces.
 */
export function escapeText(text: string): string {
  const flat = text.replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim()
  return flat.replace(MD_PUNCTUATION, (c) => `\\${c}`).replace(/[&<>@:]/g, (c) => ENTITIES[c] ?? c)
}

/** Severity, then type precedence, then the original order. Stable and total. */
export function orderHauntings(hauntings: readonly ReportHaunting[]): ReportHaunting[] {
  return hauntings
    .map((h, index) => ({ h, index }))
    .sort(
      (a, b) =>
        SEVERITY_RANK[a.h.severity] - SEVERITY_RANK[b.h.severity] ||
        TYPE_RANK[a.h.type] - TYPE_RANK[b.h.type] ||
        a.index - b.index
    )
    .map((x) => x.h)
}

function hauntingLines(h: ReportHaunting): string[] {
  return [
    `- ${SYMBOL[h.severity]} **${h.severity}: ${DISPLAY_NAME[h.type]}** (WCAG ${h.wcag.map(escapeText).join(', ')})`,
    `  - Element: ${escapeText(h.element)}`,
    `  - Fix: ${escapeText(h.fix)}`,
  ]
}

function fileSection(result: FileResult, minimum: HauntingSeverity): string[] {
  const heading = `### ${escapeText(result.path)}`
  if (result.kind === 'failed') return [heading, '', `The audit failed (${escapeText(result.errorName)}). This file was not checked.`, '']
  const shown = orderHauntings(result.hauntings.filter((h) => atOrAbove(h.severity, minimum)))
  const hidden = result.hauntings.length - shown.length
  const head = [heading, '', `Haunting score: **${result.score}** (0 is best).`, '']
  if (shown.length === 0) {
    const text = hidden === 0 ? 'No hauntings found.' : `No hauntings at or above ${minimum}. ${hidden} below ${minimum} not shown.`
    return [...head, text, '']
  }
  const lines = shown.slice(0, MAX_HAUNTINGS_PER_FILE).flatMap(hauntingLines)
  const more = shown.length - MAX_HAUNTINGS_PER_FILE
  const moreLine = more > 0 ? [`- …and ${more} more.`] : []
  const hiddenLine = hidden > 0 ? ['', `${hidden} below ${minimum} not shown.`] : []
  return [...head, ...lines, ...moreLine, ...hiddenLine, '']
}

function skippedLines(skipped: readonly SkippedFile[]): string[] {
  if (skipped.length === 0) return []
  const shown = skipped.slice(0, 20).map((s) => `- ${escapeText(s.path)}: ${SKIP_TEXT[s.reason]}`)
  const more = skipped.length > 20 ? [`- …and ${skipped.length - 20} more.`] : []
  return ['Skipped:', '', ...shown, ...more, '']
}

/** The whole Markdown comment. Pure and deterministic: no clock, no paths of the runner. */
export function buildReport(results: readonly FileResult[], skipped: readonly SkippedFile[], minimum: HauntingSeverity): string {
  const sorted = [...results].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  const lines = [
    MARKER,
    '## THE UNSEEN: pull-request audit',
    '',
    `Audited ${results.length} HTML file${results.length === 1 ? '' : 's'}, showing hauntings at or above ${minimum}.`,
    '',
    ...sorted.flatMap((r) => fileSection(r, minimum)),
    ...skippedLines(skipped),
    '---',
    '',
    COVERAGE_NOTE,
    '',
  ]
  return lines.join('\n')
}
