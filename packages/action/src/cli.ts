#!/usr/bin/env node
import { appendFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { getPool } from '@the-unseen/core'
import { parseArgs, UsageError, USAGE } from './args.js'
import { auditFile } from './audit-file.js'
import { classifyFiles, parseChangedList } from './changed-files.js'
import type { SkippedFile } from './changed-files.js'
import { exitCodeFor } from './exit-code.js'
import { buildReport } from './report.js'
import type { FileResult } from './report.js'

function readInput(path: string | undefined): string {
  return readFileSync(path === undefined ? 0 : path, 'utf8')
}

/** Audits the HTML candidates one after another; a missing file becomes a skip, never a failure. */
async function auditAll(root: string, paths: readonly string[], skipped: SkippedFile[]): Promise<FileResult[]> {
  const results: FileResult[] = []
  for (const path of paths) {
    process.stderr.write(`auditing ${path}\n`)
    const outcome = await auditFile(root, path)
    if (outcome.kind === 'missing') skipped.push({ path, reason: 'missing' })
    else results.push(outcome)
  }
  return results
}

function writeSummary(report: string): void {
  const file = process.env['GITHUB_STEP_SUMMARY']
  if (file !== undefined && file !== '') appendFileSync(file, `${report}\n`)
}

async function run(argv: readonly string[]): Promise<number> {
  const options = parseArgs(argv)
  const root = resolve(options.root ?? process.cwd())
  const { html, skipped } = classifyFiles(parseChangedList(readInput(options.changedFiles)))
  const results = await auditAll(root, html, skipped)
  const report = buildReport(results, skipped, options.minSeverity)
  process.stdout.write(`${report}\n`)
  writeSummary(report)
  return exitCodeFor(results, options.failOn)
}

async function main(): Promise<void> {
  try {
    process.exitCode = await run(process.argv.slice(2))
  } catch (e: unknown) {
    process.stderr.write(e instanceof UsageError ? `${e.message}\n${USAGE}\n` : `unseen-pr-audit failed (${e instanceof Error ? e.constructor.name : 'Error'})\n`)
    process.exitCode = e instanceof UsageError ? 2 : 3
  } finally {
    await getPool().close().catch(() => undefined)
  }
}

void main()
