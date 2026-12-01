import { spawn, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

export const PACKAGE_DIR = fileURLToPath(new URL('../..', import.meta.url))
export const REPO_ROOT = fileURLToPath(new URL('../../../..', import.meta.url))
export const CLI_JS = fileURLToPath(new URL('../../dist/cli.js', import.meta.url))

/** Builds core and the action with the local TypeScript so the CLI under test is never stale. */
export function ensureBuilt(): void {
  const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc')
  for (const project of [fileURLToPath(new URL('../../../core', import.meta.url)), PACKAGE_DIR]) {
    const result = spawnSync(process.execPath, [tsc, '-p', project], { encoding: 'utf8' })
    if (result.status !== 0) throw new Error(`build failed for ${project}:\n${result.stdout}\n${result.stderr}`)
  }
}

export type RunResult = { code: number | null; stdout: string; stderr: string }

/** Runs the built CLI with `stdin` as the changed-file list. Argument arrays only, no shell. */
export function runCli(args: readonly string[], stdin: string, env: Record<string, string> = {}): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI_JS, ...args], {
      cwd: REPO_ROOT,
      env: { ...process.env, UNSEEN_CHROMIUM_CHANNEL: 'chromium', ...env },
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (d: Buffer) => (stdout += d.toString('utf8')))
    child.stderr.on('data', (d: Buffer) => (stderr += d.toString('utf8')))
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error(`timed out\n${stdout}\n${stderr}`))
    }, 170000)
    child.on('error', reject)
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({ code, stdout, stderr })
    })
    child.stdin.end(stdin)
  })
}
