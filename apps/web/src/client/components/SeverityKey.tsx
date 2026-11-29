import type { ReactElement } from 'react'
import { SEVERITY_COLORS, SEVERITY_MEANING } from '../utils/haunting-display'

/** What the three severity words mean, each word in its severity colour. */
export function SeverityKey(): ReactElement {
  return (
    <p className="severity-key">
      Severity:{' '}
      <span style={{ color: SEVERITY_COLORS.Wraith }}>Wraith</span> = {SEVERITY_MEANING.Wraith} barrier ·{' '}
      <span style={{ color: SEVERITY_COLORS.Restless }}>Restless</span> = {SEVERITY_MEANING.Restless} ·{' '}
      <span style={{ color: SEVERITY_COLORS.Banished }}>Banished</span> = {SEVERITY_MEANING.Banished} issue (still present)
    </p>
  )
}
