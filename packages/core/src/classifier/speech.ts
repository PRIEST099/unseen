import type { AXNode, BoundingBox, RawAudit } from '../types.js'
import type { SpeechLine } from './types.js'
import { axName, axProp, axRole, fileNameFromSrc, isPlaceholderSource, winningNameSource } from './util.js'

export type RoleLabel = string // human-readable role name
export type StateLabel = string // e.g. "checked", "expanded", "dimmed"

export type SpeechComponents = {
  name: string
  role: string
  state: string
}

/** The role label map from hauntings.md §Speech announcement rules. */
export const ROLE_LABEL_MAP: Readonly<Record<string, RoleLabel>> = {
  button: 'button',
  link: 'link',
  checkbox: 'checkbox',
  radio: 'radio button',
  switch: 'switch',
  textbox: 'edit text',
  searchbox: 'search',
  spinbutton: 'spin button',
  slider: 'slider',
  combobox: 'combo box',
  listbox: 'list box',
  option: 'option',
  menuitem: 'menu item',
  menuitemcheckbox: 'menu item checkbox',
  menuitemradio: 'menu item radio',
  tab: 'tab',
  treeitem: 'tree item',
  gridcell: 'grid cell',
  img: 'graphic',
  image: 'graphic',
  heading: 'heading',
  list: 'list',
  listitem: 'list item',
  table: 'table',
  row: 'row',
  columnheader: 'column header',
  rowheader: 'row header',
  cell: 'cell',
  form: 'form',
  region: 'region',
  main: 'main',
  navigation: 'navigation',
  banner: 'banner',
  contentinfo: 'content info',
  complementary: 'complementary',
  dialog: 'dialog',
  alertdialog: 'alert dialog',
  alert: 'alert',
  status: 'status',
  log: 'log',
  group: 'group',
  figure: 'figure',
  tablist: 'tab list',
  tabpanel: 'tab panel',
  paragraph: 'paragraph',
}

export const SKIPPED_ROLES: ReadonlySet<string> = new Set(['generic', 'none', 'presentation'])
/** Chromium-internal roles a screen reader never speaks. */
export const INTERNAL_SKIPPED_ROLES: ReadonlySet<string> = new Set(['InlineTextBox', 'LabelText', 'LineBreak', 'ListMarker', 'MenuListPopup'])
/** Container roles that say nothing unless they have a name. */
const SKIPPED_WHEN_UNNAMED: ReadonlySet<string> = new Set(['paragraph', 'group', 'sectionheader', 'figure', 'Section', 'Div'])
const BLANK_ROLES: ReadonlySet<string> = new Set(['textbox', 'searchbox', 'spinbutton', 'slider', 'combobox'])
export const PLACEHOLDER_NOTE = 'name disappears when typing'

const has = (map: Readonly<Record<string, string>>, key: string): boolean => Object.prototype.hasOwnProperty.call(map, key)

function headingLevel(node: AXNode, raw: RawAudit): string | undefined {
  const level = axProp(node, 'level')
  if (level !== undefined && /^[1-6]$/.test(level)) return level
  const tag = raw.domNodes[String(node.backendDOMNodeId)]?.tag
  return tag !== undefined && /^h[1-6]$/.test(tag) ? tag.slice(1) : undefined
}

/** The spoken role word, or '' for a role outside the map (those speak their name only). */
export function roleLabel(node: AXNode, raw: RawAudit): RoleLabel {
  const role = axRole(node)
  if (!has(ROLE_LABEL_MAP, role)) return ''
  const label = ROLE_LABEL_MAP[role] ?? ''
  if (role !== 'heading') return label
  const level = headingLevel(node, raw)
  return level === undefined ? label : `${label} level ${level}`
}

function checkedState(node: AXNode, role: string): StateLabel {
  const checked = axProp(node, 'checked')
  if (role === 'radio' || role === 'menuitemradio') return checked === 'true' ? 'selected' : 'unselected'
  if (role === 'switch') return checked === 'true' ? 'on' : 'off'
  if (checked === 'true') return 'checked'
  return checked === 'mixed' ? 'mixed' : 'unchecked'
}

/** The state words that apply to the role (hauntings.md §State rules), in speaking order. */
function stateLabels(node: AXNode): StateLabel[] {
  const role = axRole(node)
  const out: StateLabel[] = []
  if (role === 'checkbox' || role === 'menuitemcheckbox' || role === 'radio' || role === 'menuitemradio' || role === 'switch') {
    out.push(checkedState(node, role))
  } else if (role === 'button') {
    if (axProp(node, 'pressed') === 'true') out.push('pressed')
  } else if (role === 'option' || role === 'tab') {
    if (axProp(node, 'selected') === 'true') out.push('selected')
  } else if (role === 'combobox' || role === 'treeitem') {
    const expanded = axProp(node, 'expanded')
    if (expanded === 'true') out.push('expanded')
    else if (expanded === 'false') out.push('collapsed')
  }
  if (axProp(node, 'disabled') === 'true') out.push('dimmed')
  if (axProp(node, 'required') === 'true') out.push('required')
  return out
}

/** Split an announcement into its parts (exported for tests). */
export function speechComponents(node: AXNode, raw: RawAudit): SpeechComponents {
  return { name: axName(node), role: roleLabel(node, raw), state: stateLabels(node).join(', ') }
}

/**
 * What a screen reader says for this AX node: `[name, role, state].filter(Boolean).join(", ")`, with the
 * steering special rows (blank form fields, unlabelled graphics). Generic, none and presentation say nothing.
 */
export function announce(node: AXNode, raw: RawAudit): string {
  const role = axRole(node)
  if (SKIPPED_ROLES.has(role) || INTERNAL_SKIPPED_ROLES.has(role)) return ''
  const { name, state } = speechComponents(node, raw)
  if (name === '' && SKIPPED_WHEN_UNNAMED.has(role)) return ''
  if (role === 'StaticText') return name
  if (role === 'RootWebArea') return name === '' ? 'document' : `${name}, document`
  const label = roleLabel(node, raw)
  if (name === '' && (role === 'img' || role === 'image')) {
    const file = fileNameFromSrc(raw.imgSrcAttributes[String(node.backendDOMNodeId)])
    return file === null ? 'unlabelled graphic' : `unlabelled graphic, ${file}`
  }
  if (name === '' && BLANK_ROLES.has(role)) return [label, 'blank', state].filter(Boolean).join(', ')
  return [name, label, state].filter(Boolean).join(', ')
}

/** `"name disappears when typing"` when a form field is named by its placeholder only. */
export function announceNote(node: AXNode): string | undefined {
  if (!BLANK_ROLES.has(axRole(node)) || axName(node) === '') return undefined
  return isPlaceholderSource(winningNameSource(node)) ? PLACEHOLDER_NOTE : undefined
}

/** Node ids in the order a screen reader reads them: depth-first from the root, then any node the walk missed. */
function readingOrder(raw: RawAudit, byId: ReadonlyMap<string, AXNode>): AXNode[] {
  const root = raw.axNodes.find((n) => n.parentId === undefined) ?? raw.axNodes[0]
  const seen = new Set<string>()
  const out: AXNode[] = []
  const stack: AXNode[] = root === undefined ? [] : [root]
  while (stack.length > 0) {
    const node = stack.pop()
    if (node === undefined || seen.has(node.nodeId)) continue
    seen.add(node.nodeId)
    out.push(node)
    for (let i = node.childIds.length - 1; i >= 0; i--) {
      const child = byId.get(node.childIds[i] ?? '')
      if (child !== undefined && !seen.has(child.nodeId)) stack.push(child)
    }
  }
  for (const node of raw.axNodes) if (!seen.has(node.nodeId)) out.push(node)
  return out
}

/** The name of the nearest ancestor that speaks (not the document), or '' when there is none. */
function spokenAncestorName(node: AXNode, raw: RawAudit, byId: ReadonlyMap<string, AXNode>): string {
  const visited = new Set<string>()
  let current = node.parentId === undefined ? undefined : byId.get(node.parentId)
  while (current !== undefined && !visited.has(current.nodeId)) {
    visited.add(current.nodeId)
    if (axRole(current) === 'RootWebArea') return ''
    if (current.ignored !== true && announce(current, raw) !== '') return axName(current)
    current = current.parentId === undefined ? undefined : byId.get(current.parentId)
  }
  return ''
}

/** True when a StaticText repeats words its nearest speaking ancestor already says. */
function repeatsAncestor(node: AXNode, raw: RawAudit, byId: ReadonlyMap<string, AXNode>): boolean {
  if (axRole(node) !== 'StaticText') return false
  const text = axName(node)
  return text !== '' && spokenAncestorName(node, raw, byId).includes(text)
}

/**
 * The Whisper Walk speech track: one line per speaking, non-ignored AX node, in reading order (depth-first from the root
 * through `childIds`; ignored nodes are passed through silently; unreached nodes follow in array order).
 * A StaticText line is left out when its nearest speaking ancestor's name already contains the text.
 * Pure: reuses `announce` and `announceNote`.
 */
export function buildSpeechTrack(raw: RawAudit): SpeechLine[] {
  const boxes = new Map<number, BoundingBox>()
  for (const box of raw.boundingBoxes) {
    if (!boxes.has(box.backendDOMNodeId)) boxes.set(box.backendDOMNodeId, box)
  }
  const byId = new Map<string, AXNode>()
  for (const node of raw.axNodes) if (!byId.has(node.nodeId)) byId.set(node.nodeId, node)
  const lines: SpeechLine[] = []
  for (const node of readingOrder(raw, byId)) {
    if (node.ignored === true) continue
    const text = announce(node, raw)
    if (text === '' || repeatsAncestor(node, raw, byId)) continue
    const note = announceNote(node)
    lines.push({
      backendDOMNodeId: node.backendDOMNodeId,
      text,
      ...(note !== undefined ? { note } : {}),
      box: boxes.get(node.backendDOMNodeId) ?? null,
    })
  }
  return lines
}
