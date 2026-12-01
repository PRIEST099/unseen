export type SkipReason = 'not-html' | 'outside-repo' | 'missing'

export type SkippedFile = { path: string; reason: SkipReason }

export type ClassifiedFiles = { html: string[]; skipped: SkippedFile[] }

/** One path per line; trims, drops blank lines and duplicates, keeps first-seen order. */
export function parseChangedList(text: string): string[] {
  const seen = new Set<string>()
  const paths: string[] = []
  for (const line of text.split(/\r?\n/)) {
    const path = line.trim()
    if (path === '' || seen.has(path)) continue
    seen.add(path)
    paths.push(path)
  }
  return paths
}

/** A relative path that stays inside the repo root, judged on the text alone. */
export function isInsideRepoText(path: string): boolean {
  if (path.startsWith('/') || path.startsWith('\\') || /^[A-Za-z]:/.test(path) || path.includes('\0')) return false
  return !path.split(/[\\/]/).includes('..')
}

/** Splits changed paths into `.html` files to audit and files to skip, each with its reason. */
export function classifyFiles(paths: readonly string[]): ClassifiedFiles {
  const html: string[] = []
  const skipped: SkippedFile[] = []
  for (const path of paths) {
    if (!isInsideRepoText(path)) skipped.push({ path, reason: 'outside-repo' })
    else if (!/\.html$/i.test(path)) skipped.push({ path, reason: 'not-html' })
    else html.push(path)
  }
  return { html, skipped }
}
