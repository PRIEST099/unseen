import type { AXNode, DomAxMapping, RawAudit } from '../../types.js'
import { axName, axRole, domAncestors, hasWordPhrase } from '../util.js'

/*
 * hauntings.md section 10, rules 2b and 2c: a hidden root whose text is decorative, or whose meaning an
 * assistive technology gets from somewhere else, is correct practice. Both need the hidden text the collector
 * recorded (`visibleText`); without it only the "visual is described" rule can apply.
 */

const PUNCTUATION_ONLY = /^[\p{P}\p{Sm}]+$/u
const TEXT_ROLES: ReadonlySet<string> = new Set(['StaticText', 'text', 'InlineTextBox'])
const VISUAL_ROLES: ReadonlySet<string> = new Set(['img', 'image', 'figure'])
const FIGURE_REACH = 4

type AuditIndex = { readonly axById: ReadonlyMap<number, AXNode>; readonly childrenOf: ReadonlyMap<number, readonly number[]> }
const indexes = new WeakMap<RawAudit, AuditIndex>()

/** AX node by backend id (a non-ignored node wins, as `axByBackendId` does) and DOM child ids by parent id, built once per audit. */
function indexOf(raw: RawAudit): AuditIndex {
  const cached = indexes.get(raw)
  if (cached) return cached
  const axById = new Map<number, AXNode>()
  for (const n of raw.axNodes) {
    if (n.backendDOMNodeId <= 0) continue
    const have = axById.get(n.backendDOMNodeId)
    if (have === undefined || (have.ignored && !n.ignored)) axById.set(n.backendDOMNodeId, n)
  }
  const childrenOf = new Map<number, number[]>()
  for (const [key, info] of Object.entries(raw.domNodes)) {
    if (info.parentId === null) continue
    const list = childrenOf.get(info.parentId) ?? []
    list.push(Number(key))
    childrenOf.set(info.parentId, list)
  }
  const built = { axById, childrenOf }
  indexes.set(raw, built)
  return built
}

const axByBackendId = (raw: RawAudit, id: number): AXNode | undefined => indexOf(raw).axById.get(id)

/** 2b: every non-whitespace character is punctuation or a math symbol (\p{P}, \p{Sm}). Other symbols carry meaning. */
export function isDecorativeText(text: string | undefined): boolean {
  const compact = (text ?? '').replace(/\s+/g, '')
  return compact !== '' && PUNCTUATION_ONLY.test(compact)
}

const squash = (s: string): string => s.toLowerCase().replace(/\s+/g, '')

/** The text to compare: present, not cut short, not empty. */
function comparableText(m: DomAxMapping): string | null {
  if (m.visibleText === undefined || m.visibleTextTruncated === true) return null
  return squash(m.visibleText) === '' ? null : m.visibleText
}

function isElementBelow(raw: RawAudit, id: number): boolean {
  return !(raw.domNodes[String(id)]?.tag ?? '#').startsWith('#')
}

/** An ancestor that is not `html` or `body` and has a non-ignored AX node named exactly `want`. */
function ancestorNamed(raw: RawAudit, rootId: number, want: string): boolean {
  return domAncestors(raw, rootId).some((a) => {
    const tag = raw.domNodes[String(a)]?.tag
    if (tag === 'html' || tag === 'body') return false
    const node = axByBackendId(raw, a)
    return node !== undefined && !node.ignored && squash(axName(node)) === want
  })
}

/** A non-ignored AX node on an element sibling of the root, or on a direct child of one, whose name or text equals `want`. */
function siblingNamed(raw: RawAudit, rootId: number, want: string): boolean {
  const parent = raw.domNodes[String(rootId)]?.parentId
  if (parent === null || parent === undefined) return false
  return raw.axNodes.some((n) => {
    const info = raw.domNodes[String(n.backendDOMNodeId)]
    if (n.ignored || n.backendDOMNodeId <= 0 || n.backendDOMNodeId === rootId || !info) return false
    const onSibling = info.parentId === parent && isElementBelow(raw, n.backendDOMNodeId)
    const under = info.parentId !== null && info.parentId !== rootId && raw.domNodes[String(info.parentId)]?.parentId === parent
    return (onSibling || under) && squash(axName(n)) === want
  })
}

/** 2c, same text nearby: the hidden text equals a nearby accessible name. Never searches the rest of the page. */
function hasSameTextNearby(raw: RawAudit, m: DomAxMapping): boolean {
  const text = comparableText(m)
  if (text === null) return false
  const want = squash(text)
  return ancestorNamed(raw, m.backendDOMNodeId, want) || siblingNamed(raw, m.backendDOMNodeId, want)
}

function isDescribedVisual(raw: RawAudit, id: number): boolean {
  const node = axByBackendId(raw, id)
  if (!node || node.ignored || !VISUAL_ROLES.has(axRole(node))) return false
  return axName(node) !== '' && String(node.description.value ?? '').trim() !== ''
}

/** The nearest ancestor that is not itself hidden. */
function nearestVisibleAncestor(raw: RawAudit, rootId: number): number | undefined {
  return domAncestors(raw, rootId).find((a) => {
    const attrs = raw.domNodes[String(a)]?.attrs
    return attrs?.['aria-hidden'] !== 'true' && attrs?.role !== 'presentation' && attrs?.role !== 'none'
  })
}

/** 2c, the visual is described: the nearest visible ancestor or a sibling is an image or figure with a name and a description. */
function hasDescribedVisual(raw: RawAudit, rootId: number): boolean {
  const parent = raw.domNodes[String(rootId)]?.parentId
  const ancestor = nearestVisibleAncestor(raw, rootId)
  if (ancestor !== undefined && isDescribedVisual(raw, ancestor)) return true
  if (parent === null || parent === undefined) return false
  return (indexOf(raw).childrenOf.get(parent) ?? []).some((id) => id !== rootId && isDescribedVisual(raw, id))
}

/** The labelled `<figure>` (or role="figure") within 4 ancestor levels, if any. */
function labelledFigure(raw: RawAudit, rootId: number): number | undefined {
  return domAncestors(raw, rootId)
    .slice(0, FIGURE_REACH)
    .find((a) => {
      const info = raw.domNodes[String(a)]
      const node = axByBackendId(raw, a)
      return (info?.tag === 'figure' || info?.attrs.role === 'figure') && node !== undefined && axName(node) !== ''
    })
}

/** 2c, a labelled figure carries the same words: an exposed text node in the same figure contains the hidden text as whole words. */
function figureCarriesText(raw: RawAudit, m: DomAxMapping): boolean {
  const text = comparableText(m)
  const figure = labelledFigure(raw, m.backendDOMNodeId)
  if (text === null || figure === undefined) return false
  return raw.axNodes.some((n) => {
    if (n.ignored || n.backendDOMNodeId <= 0 || !TEXT_ROLES.has(axRole(n))) return false
    const above = domAncestors(raw, n.backendDOMNodeId)
    return above.includes(figure) && !above.includes(m.backendDOMNodeId) && hasWordPhrase(axName(n), text)
  })
}

/** Rule 2b: the hidden text is decorative punctuation. */
export function isPunctuationOnly(m: DomAxMapping): boolean {
  if (m.visibleTextTruncated === true) return false
  return isDecorativeText(m.visibleText)
}

/** Rule 2c: a matching text alternative exists. */
export function hasTextAlternative(raw: RawAudit, m: DomAxMapping): boolean {
  return hasSameTextNearby(raw, m) || hasDescribedVisual(raw, m.backendDOMNodeId) || figureCarriesText(raw, m)
}
