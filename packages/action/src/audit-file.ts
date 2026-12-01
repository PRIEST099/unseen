import { readFile, realpath, stat } from 'node:fs/promises'
import { dirname, extname, isAbsolute, join, relative, sep } from 'node:path'
import { auditHtmlAndClassify } from '@the-unseen/core'
import type { AssetResolver, ClassifiedAudit } from '@the-unseen/core'
import type { FileResult, ReportHaunting } from './report.js'

const TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.html': 'text/html; charset=utf-8',
}

export const MAX_ASSET_BYTES = 10_485_760

/** True when `child` is `parent` or lies below it. Both must be real (symlink-free) absolute paths. */
export function isInside(parent: string, child: string): boolean {
  const rel = relative(parent, child)
  return rel === '' || (!isAbsolute(rel) && rel.split(sep)[0] !== '..')
}

/** The real path of `path` when it is a file inside `root` (symlinks resolved), otherwise undefined. */
export async function resolveInside(root: string, path: string): Promise<string | undefined> {
  try {
    const [realRoot, real] = await Promise.all([realpath(root), realpath(path)])
    if (!isInside(realRoot, real) || !(await stat(real)).isFile()) return undefined
    return real
  } catch {
    return undefined
  }
}

/** Answers relative subresources from `dir` only. A path that leaves `dir`, directly or through a symlink, is a 404. */
export function directoryAssetResolver(dir: string): AssetResolver {
  return async (pathname) => {
    let decoded: string
    try {
      decoded = decodeURIComponent(pathname)
    } catch {
      return undefined
    }
    if (decoded.includes('\0')) return undefined
    const real = await resolveInside(dir, join(dir, decoded))
    if (real === undefined || (await stat(real)).size > MAX_ASSET_BYTES) return undefined
    return { contentType: TYPES[extname(real).toLowerCase()] ?? 'application/octet-stream', body: await readFile(real) }
  }
}

function toReportHaunting(h: ClassifiedAudit['hauntings'][number]): ReportHaunting {
  return { type: h.type, severity: h.severity, wcag: h.wcag.map((c) => c.id), element: h.htmlSnippet, fix: h.fix.instruction }
}

export type AuditFileOutcome = FileResult | { kind: 'missing'; path: string }

/** Audits one changed file (a path relative to `root`). Never throws: a failure becomes a `failed` result. */
export async function auditFile(root: string, path: string): Promise<AuditFileOutcome> {
  const real = await resolveInside(root, join(root, path))
  if (real === undefined) return { kind: 'missing', path }
  try {
    const html = await readFile(real, 'utf8')
    const classified = await auditHtmlAndClassify(html, { resolveAsset: directoryAssetResolver(dirname(real)) })
    return { kind: 'audited', path, score: classified.score, hauntings: classified.hauntings.map(toReportHaunting) }
  } catch (e: unknown) {
    return { kind: 'failed', path, errorName: e instanceof Error ? e.constructor.name : 'Error' }
  }
}
