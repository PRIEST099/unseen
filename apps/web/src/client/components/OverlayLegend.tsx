import type { HauntingType } from '@the-unseen/core'
import type { ReactElement } from 'react'
import { HAUNTING_TYPE_ORDER, hauntingDisplayName } from '../utils/haunting-display'

/** One plain sentence per haunting, for the legend under the toolbar. */
const MEANINGS: Record<HauntingType, string> = {
  NamelessSpirit: 'A button, link or other control with no accessible name, so a screen reader says only its role.',
  HollowPortrait: 'An image with no text alternative.',
  TheFog: 'Text that is too faint against its background.',
  LostSoul: 'Something a mouse can click but the keyboard cannot reach.',
  CursedLoop: 'A keyboard trap: Tab keeps cycling and focus cannot get out.',
  InvisibleWanderer: 'A control that shows no visible focus indicator when it has focus.',
  WhisperingField: 'A form field with no label, or one named only by its placeholder.',
  SilentTongue: 'The page does not say which language it is written in.',
  ShatteredOrder: 'A missing or skipped heading, or no main landmark. Listed in the sidebar; no marker on the screenshot.',
  TheVeiled: 'Visible content hidden from screen readers.',
}

const BOX = { x: 4, y: 4, width: 40, height: 24 }

/** A small picture built from the overlay's own classes. Decorative: no text, hidden from assistive technology. */
function Swatch({ type }: { type: HauntingType }): ReactElement {
  const { x, y, width, height } = BOX
  const cx = x + width / 2
  const cy = y + height / 2
  const rect = (className: string, extra?: { opacity?: number }): ReactElement => (
    <rect x={x} y={y} width={width} height={height} className={className} opacity={extra?.opacity} />
  )
  let shape: ReactElement
  switch (type) {
    case 'NamelessSpirit':
      shape = rect('v-mist-fill', { opacity: 0.45 })
      break
    case 'HollowPortrait':
      shape = (
        <>
          {rect('v-mist-dashed')}
          <circle cx={x + width * 0.33} cy={y + height * 0.4} r={3} className="v-mist-fill" />
          <circle cx={x + width * 0.67} cy={y + height * 0.4} r={3} className="v-mist-fill" />
        </>
      )
      break
    case 'TheFog':
      shape = rect('v-mist-fill', { opacity: 0.6 })
      break
    case 'LostSoul':
      shape = (
        <>
          {rect('v-mist-fill', { opacity: 0.35 })}
          <line x1={x} y1={y} x2={x + width} y2={y + height} className="v-mist-stroke" />
          <line x1={x + width} y1={y} x2={x} y2={y + height} className="v-mist-stroke" />
        </>
      )
      break
    case 'CursedLoop':
      shape = <ellipse cx={cx} cy={cy} rx={width / 2} ry={height / 2} className="v-ember-ring" />
      break
    case 'InvisibleWanderer':
      shape = (
        <>
          <path d="M12,22 Q14,18 17,18 Q19,18 19,21 L18,26 Q17,28 15,28 Q13,28 12,26 Z" className="v-mist-print" />
          <path d="M28,14 Q30,10 33,10 Q35,10 35,13 L34,18 Q33,20 31,20 Q29,20 28,18 Z" className="v-mist-print" />
        </>
      )
      break
    case 'WhisperingField':
      shape = (
        <>
          {rect('v-ecto-dashed')}
          <path d={`M ${x + 8} ${y + height - 8} Q ${cx} ${y + height - 16} ${x + width - 8} ${y + height - 8}`} className="v-mist-mouth" />
        </>
      )
      break
    case 'SilentTongue':
      shape = rect('v-ember-fill')
      break
    case 'ShatteredOrder':
      shape = <path d="M14 28V14a10 10 0 0 1 20 0v14z" className="v-mist-print" />
      break
    case 'TheVeiled':
      shape = (
        <>
          {rect('v-mist-fill', { opacity: 0.25 })}
          {rect('v-ink-veil')}
        </>
      )
      break
  }
  return (
    <svg className="legend-swatch" viewBox="0 0 48 32" width="48" height="32" aria-hidden="true" focusable="false">
      {shape}
    </svg>
  )
}

/** What each marker on the screenshot means. Collapsed by default so nothing on the page moves. */
export function OverlayLegend(): ReactElement {
  return (
    <details className="overlay-legend">
      <summary>What the markers mean</summary>
      <ul className="legend-list">
        {HAUNTING_TYPE_ORDER.map((type) => (
          <li key={type}>
            <Swatch type={type} />
            <span>
              <strong>{hauntingDisplayName(type)}</strong>: {MEANINGS[type]}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
