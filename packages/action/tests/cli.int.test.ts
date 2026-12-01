import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { ensureBuilt, REPO_ROOT, runCli } from './helpers/cli.js'

const HAUNTED = 'apps/cursed-shop/checkout.html'
const EXORCISED = 'demo/cursed-shop-exorcised/checkout.html'
const MARKER = '<!-- the-unseen-pr-audit -->'

let tmp: string
beforeAll(() => {
  ensureBuilt()
  tmp = mkdtempSync(join(tmpdir(), 'unseen-action-int-'))
})
afterAll(() => rmSync(tmp, { recursive: true, force: true }))

describe('unseen-pr-audit on the Cursed Shop checkout', () => {
  test('the haunted page reports score 70 and a Cursed Loop, with one marker and the caveat', async () => {
    const result = await runCli(['--root', REPO_ROOT], `${HAUNTED}\n`)
    expect(result.code).toBe(0)
    expect(result.stdout).toContain('Haunting score: **70**')
    expect(result.stdout).toContain('Wraith: Cursed Loop')
    expect(result.stdout).toContain('30–40%')
    expect(result.stdout.split(MARKER).length - 1).toBe(1)
    expect(result.stdout).not.toContain('<script')
  })

  test('the exorcised page reports score 0 and "No hauntings found"', async () => {
    const result = await runCli(['--root', REPO_ROOT], `${EXORCISED}\n`)
    expect(result.code).toBe(0)
    expect(result.stdout).toContain('Haunting score: **0**')
    expect(result.stdout).toContain('No hauntings found')
  })

  test('skips non-HTML, missing and escaping paths, says so, and writes the step summary', async () => {
    const summary = join(tmp, 'summary.md')
    const list = ['README.md', 'apps/cursed-shop/gone.html', '../outside.html', '/etc/hosts.html', EXORCISED].join('\n')
    const result = await runCli(['--root', REPO_ROOT], list, { GITHUB_STEP_SUMMARY: summary })
    expect(result.code).toBe(0)
    expect(result.stdout).toContain('README\\.md: not an HTML file')
    expect(result.stdout).toContain('gone\\.html: missing or deleted')
    expect(result.stdout).toContain('outside\\.html: outside the repository')
    expect(readFileSync(summary, 'utf8')).toContain(MARKER)
  })

  test('--fail-on exits 1 for the haunted page and 0 for the exorcised one; --min-severity Wraith hides Restless', async () => {
    const failing = await runCli(['--root', REPO_ROOT, '--fail-on', 'Wraith'], HAUNTED)
    expect(failing.code).toBe(1)
    const passing = await runCli(['--root', REPO_ROOT, '--fail-on', 'Banished'], EXORCISED)
    expect(passing.code).toBe(0)
    const wraithOnly = await runCli(['--root', REPO_ROOT, '--min-severity', 'Wraith'], HAUNTED)
    expect(wraithOnly.stdout).toContain('Wraith: Cursed Loop')
    expect(wraithOnly.stdout).not.toContain('Restless:')
  })

  test('a bad flag exits 2 with usage on stderr and nothing on stdout', async () => {
    const result = await runCli(['--min-severity', 'high'], '')
    expect(result.code).toBe(2)
    expect(result.stderr).toContain('Usage:')
    expect(result.stdout).toBe('')
  })
})
