import type { RawAudit } from '../../types.js'
import { generateExplanation, generateFix, generatePersona } from '../explanation.js'
import { acceptsPointer, clickListenerIds, hasKeyboardOverlay, tabContext } from '../hidden-content.js'
import type { TabContext } from '../hidden-content.js'
import type { UnclassifiedHaunting } from '../types.js'
import { WCAG_BY_TYPE } from '../wcag.js'
import {
  axAncestors,
  axByBackendId,
  axDescendants,
  axRole,
  domAncestors,
  domDescendants,
  filterOutermost,
  findBox,
  hauntingId,
  isNativeInteractive,
  snippet,
} from '../util.js'

export const INTERACTIVE_ROLES: ReadonlySet<string> = new Set([
  'button',
  'link',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'tab',
  'checkbox',
  'radio',
  'switch',
  'option',
  'combobox',
  'listbox',
  'treeitem',
  'gridcell',
  'textbox',
  'searchbox',
  'spinbutton',
  'slider',
])


function hasInteractiveRole(raw: RawAudit, id: number): boolean {
  const attrRole = raw.domNodes[String(id)]?.attrs.role
  if (attrRole !== undefined && INTERACTIVE_ROLES.has(attrRole)) return true
  const ax = axByBackendId(raw, id)
  return ax !== undefined && INTERACTIVE_ROLES.has(axRole(ax))
}

/** `<a href>` is native whatever its AX role: a hidden link is ignored in the AX tree and has no role. */
function isAnchorWithHref(raw: RawAudit, id: number): boolean {
  const info = raw.domNodes[String(id)]
  return info?.tag === 'a' && info.attrs.href !== undefined
}

/** The element sits inside, or contains, a native interactive element (Req 5.7: AX tree plus DOM ancestry). */
function touchesNativeInteractive(raw: RawAudit, id: number): boolean {
  const related = [
    ...domAncestors(raw, id),
    ...domDescendants(raw, id),
    ...axAncestors(raw, id).map((n) => n.backendDOMNodeId),
    ...axDescendants(raw, id).map((n) => n.backendDOMNodeId),
  ]
  return related.some((r) => r > 0 && (isNativeInteractive(raw, r) || isAnchorWithHref(raw, r)))
}

const PAGE_LEVEL_TAGS: ReadonlySet<string> = new Set(['html', 'head', 'body'])

/** `<html>`, `<head>`, `<body>` or anything inside `<head>`: a listener there is page-level event delegation. */
function isPageLevel(raw: RawAudit, id: number): boolean {
  if (PAGE_LEVEL_TAGS.has(raw.domNodes[String(id)]?.tag ?? '')) return true
  return domAncestors(raw, id).some((a) => raw.domNodes[String(a)]?.tag === 'head')
}

/** A box with zero width or height is not rendered, so nobody can click it. No box at all is not a reason to skip. */
function hasZeroSizeBox(raw: RawAudit, id: number): boolean {
  const box = findBox(raw.boundingBoxes, id)
  return box !== null && (box.width === 0 || box.height === 0)
}

/**
 * 3b: the candidate, or its nearest aria-hidden ancestor, is aria-hidden, and a keyboard equivalent is laid over
 * that hidden root (the same exception as The Veiled's 2d). Any other candidate inside aria-hidden stays.
 */
function inHiddenDemoWithOverlay(raw: RawAudit, id: number, tab: TabContext): boolean {
  const hidden = [id, ...domAncestors(raw, id)].find((n) => raw.domNodes[String(n)]?.attrs['aria-hidden'] === 'true')
  return hidden !== undefined && hasKeyboardOverlay(raw, hidden, tab)
}

/*
 * hauntings.md section 4 (Lost Soul): a native interactive element, `<a href>` included, is never a Lost Soul,
 * and "clickable" means the element is rendered. So `<a href>`, zero-size boxes and page-level elements are skipped,
 * and so is a node nobody can point at (3a). Skips run before the outermost filter, so a skipped ancestor never
 * hides a visible clickable child.
 */
function qualifies(raw: RawAudit, id: number, tab: TabContext): boolean {
  if (tab.tabbed.has(id) || isNativeInteractive(raw, id) || isAnchorWithHref(raw, id) || hasInteractiveRole(raw, id)) return false
  if (isPageLevel(raw, id) || hasZeroSizeBox(raw, id) || !acceptsPointer(raw, id)) return false
  if (inHiddenDemoWithOverlay(raw, id, tab)) return false
  return !touchesNativeInteractive(raw, id)
}

/** Detector 4: a click handler on an element the Tab walk never reaches and that is not natively interactive. */
export function detectLostSoul(raw: RawAudit): UnclassifiedHaunting[] {
  const tab = tabContext(raw)
  const unique = [...clickListenerIds(raw)].filter((id) => qualifies(raw, id, tab))
  return filterOutermost(raw, unique).map((id) => ({
    id: hauntingId('LostSoul', id),
    type: 'LostSoul',
    wcag: [...WCAG_BY_TYPE.LostSoul],
    nodeIds: [id],
    box: findBox(raw.boundingBoxes, id),
    speech: undefined,
    htmlSnippet: snippet(raw, id),
    explanation: generateExplanation('LostSoul'),
    persona: generatePersona('LostSoul'),
    fix: generateFix('LostSoul'),
  }))
}
