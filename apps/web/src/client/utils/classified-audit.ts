import type { ClassifiedAudit } from '@the-unseen/core'

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** Checks the fields the Spirit Sight view reads; the server is trusted for the rest of the shape. */
export function isClassifiedAudit(value: unknown): value is ClassifiedAudit {
  if (!isRecord(value) || !isRecord(value.raw)) return false
  const { raw } = value
  return (
    Array.isArray(value.hauntings) &&
    typeof value.score === 'number' &&
    isRecord(value.countsByType) &&
    Array.isArray(value.needsManualCheck) &&
    typeof value.automatedCoverageNote === 'string' &&
    typeof raw.auditedUrl === 'string' &&
    Array.isArray(raw.axNodes) &&
    Array.isArray(raw.boundingBoxes) &&
    isRecord(raw.tabWalkResult)
  )
}
