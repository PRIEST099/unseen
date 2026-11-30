import type { ClassifiedAudit } from '@the-unseen/core'
import { siteLabel } from './audited-url'
import { isClassifiedAudit, isRecord } from './classified-audit'
import { describeJobError } from './seance'
import { replayAssetUrl, replayConfig } from './replay-config'
import type { ReplayConfig } from './replay-config'

export type AuditSource = { kind: 'job' | 'sample'; id: string }

export type AuditLoadResult =
  | { status: 'ok'; audit: ClassifiedAudit }
  | { status: 'not-found' }
  | { status: 'in-progress' }
  | { status: 'failed'; message: string }

const NETWORK_MESSAGE = 'Could not reach the server. Check your connection and try again.'

export function auditEndpoint(source: AuditSource, config: ReplayConfig = replayConfig): string {
  if (config.replay) return replayAssetUrl(config, `${encodeURIComponent(source.id)}.json`)
  return source.kind === 'job' ? `/api/audit/${encodeURIComponent(source.id)}` : `/api/samples/${encodeURIComponent(source.id)}`
}

export function screenshotEndpoint(source: AuditSource, config: ReplayConfig = replayConfig): string {
  if (config.replay) return replayAssetUrl(config, `${encodeURIComponent(source.id)}.png`)
  return `${auditEndpoint(source, config)}/screenshot.png`
}

/** Pulls the audit out of a job-status or sample response body. */
export function parseAuditBody(source: AuditSource, body: unknown): AuditLoadResult {
  if (!isRecord(body)) return { status: 'failed', message: NETWORK_MESSAGE }
  if (source.kind === 'sample') {
    return isClassifiedAudit(body.result) ? { status: 'ok', audit: body.result } : { status: 'not-found' }
  }
  if (body.status === 'done') {
    return isClassifiedAudit(body.result) ? { status: 'ok', audit: body.result } : { status: 'not-found' }
  }
  if (body.status === 'error') {
    // A failed job (TIMEOUT, SSRF_BLOCKED, …) still exists: say why, with the séance's copy.
    const code = typeof body.error === 'string' ? body.error : ''
    const message = typeof body.message === 'string' ? body.message : ''
    return { status: 'failed', message: describeJobError(code, message) }
  }
  return { status: 'in-progress' }
}

export async function fetchAudit(
  source: AuditSource,
  fetchFn: typeof fetch = fetch,
  config: ReplayConfig = replayConfig,
): Promise<AuditLoadResult> {
  // The replay edition has no jobs and no API: a job id is simply unknown, without any request.
  if (config.replay && source.kind === 'job') return { status: 'not-found' }
  try {
    const response = await fetchFn(auditEndpoint(source, config))
    if (response.status === 404) return { status: 'not-found' }
    if (!response.ok) return { status: 'failed', message: NETWORK_MESSAGE }
    const body: unknown = await response.json()
    return parseAuditBody(source, body)
  } catch {
    return { status: 'failed', message: NETWORK_MESSAGE }
  }
}

const settled = new Map<string, AuditLoadResult>()
const inFlight = new Map<string, Promise<AuditLoadResult>>()

function cacheKey(source: AuditSource): string {
  return `${source.kind}:${source.id}`
}

export function cachedAudit(source: AuditSource): AuditLoadResult | undefined {
  return settled.get(cacheKey(source))
}

/** Fetches once per source: later calls (view switches, StrictMode remounts) reuse the result. */
export function loadAudit(source: AuditSource): Promise<AuditLoadResult> {
  const key = cacheKey(source)
  const cached = settled.get(key)
  if (cached !== undefined) return Promise.resolve(cached)
  const pending = inFlight.get(key)
  if (pending !== undefined) return pending
  const request = fetchAudit(source).then((result) => {
    inFlight.delete(key)
    if (result.status === 'ok' || result.status === 'not-found') settled.set(key, result)
    return result
  })
  inFlight.set(key, request)
  return request
}

/** Stores an audit the séance already downloaded, so Spirit Sight does not fetch it again. */
export function primeAudit(source: AuditSource, audit: ClassifiedAudit): void {
  settled.set(cacheKey(source), { status: 'ok', audit })
}

/**
 * The name of the audited site for headings: the real hostname for a live audit, or
 * "Cursed Shop (sample)" for a bundled sample, whose URL is the relative `/cursed-shop/` path.
 */
export function hostnameOf(audit: ClassifiedAudit): string {
  return siteLabel(audit.raw.auditedUrl)
}
