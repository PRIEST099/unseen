import type { BoundingBox, RawAudit } from '../types.js'
import { domAncestors, domDescendants, findBox } from './util.js'

/** The event types that make an element clickable (hauntings.md section 4). */
export const CLICK_EVENTS: ReadonlySet<string> = new Set(['click', 'mousedown', 'pointerdown', 'pointerup'])

/** What the Tab walk reached: the elements, and those elements plus all their DOM ancestors. */
export type TabContext = { tabbed: ReadonlySet<number>; covered: ReadonlySet<number> }

export function tabContext(raw: RawAudit): TabContext {
  const tabbed = new Set<number>()
  for (const s of raw.tabWalkResult.steps) {
    const id = s.backendDOMNodeId === '' ? NaN : Number(s.backendDOMNodeId)
    if (Number.isInteger(id) && id > 0) tabbed.add(id)
  }
  const covered = new Set<number>(tabbed)
  for (const id of tabbed) for (const a of domAncestors(raw, id)) covered.add(a)
  return { tabbed, covered }
}

/** Overlap of two boxes as a fraction of the area of `target`. 0 when `target` has no area. */
function coverage(target: BoundingBox, other: BoundingBox): number {
  const area = target.width * target.height
  if (!(area > 0)) return 0
  const w = Math.min(target.x + target.width, other.x + other.width) - Math.max(target.x, other.x)
  const h = Math.min(target.y + target.height, other.y + other.height) - Math.max(target.y, other.y)
  return w > 0 && h > 0 ? (w * h) / area : 0
}

/** Least share of the hidden root's box a sibling must cover to count as laid over it. */
export const OVERLAY_COVERAGE = 0.9

/**
 * A keyboard equivalent is laid over the hidden root: a DOM sibling of the root (same parent) contains at least
 * one element of the Tab walk, and its box covers at least 90% of the root's box. A missing box, or a root box
 * with no area, never counts. A sibling beside the root (a header, a footer, a "Learn more" link) does not cover it.
 */
export function hasKeyboardOverlay(raw: RawAudit, rootId: number, tab: TabContext): boolean {
  const parent = raw.domNodes[String(rootId)]?.parentId
  const rootBox = findBox(raw.boundingBoxes, rootId)
  if (parent === null || parent === undefined || rootBox === null) return false
  return Object.entries(raw.domNodes).some(([key, info]) => {
    const sibling = Number(key)
    if (sibling === rootId || info.parentId !== parent || info.tag.startsWith('#') || !tab.covered.has(sibling)) return false
    const box = findBox(raw.boundingBoxes, sibling)
    return box !== null && coverage(rootBox, box) >= OVERLAY_COVERAGE
  })
}

/** The element has the `inert` attribute, or an ancestor does. */
export function isInert(raw: RawAudit, id: number): boolean {
  return [id, ...domAncestors(raw, id)].some((n) => raw.domNodes[String(n)]?.attrs.inert !== undefined)
}

/** The click listener sits on a node that something can point at. Without pointer data, it does. */
export function acceptsPointer(raw: RawAudit, id: number): boolean {
  return raw.elementPointerTargets?.[String(id)] !== false
}

export function clickListenerIds(raw: RawAudit): Set<number> {
  const out = new Set<number>()
  for (const s of raw.eventListenerSignals) {
    if (s.backendDOMNodeId > 0 && s.eventTypes.some((t) => CLICK_EVENTS.has(t))) out.add(s.backendDOMNodeId)
  }
  return out
}

function isNativeControl(raw: RawAudit, id: number): boolean {
  const info = raw.domNodes[String(id)]
  if (!info || info.attrs.disabled !== undefined) return false
  if (info.tag === 'a') return info.attrs.href !== undefined
  if (info.tag === 'input') return info.attrs.type?.toLowerCase() !== 'hidden'
  return info.tag === 'button' || info.tag === 'select' || info.tag === 'textarea'
}

/**
 * Elements in the root's subtree (the root included) that a mouse can operate: a click listener on a node that
 * accepts the pointer, or a native, enabled button, link, input, select or textarea. Inert elements are left out.
 */
export function mouseOperableIn(raw: RawAudit, rootId: number): number[] {
  const clickable = clickListenerIds(raw)
  return [rootId, ...domDescendants(raw, rootId)].filter((id) => {
    const info = raw.domNodes[String(id)]
    if (!info || info.tag.startsWith('#') || isInert(raw, id)) return false
    return (clickable.has(id) && acceptsPointer(raw, id)) || isNativeControl(raw, id)
  })
}
