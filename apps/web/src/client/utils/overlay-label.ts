import type { AXNode, DomNodeInfo, Haunting } from '@the-unseen/core'
import { hauntingDisplayName } from './haunting-display'

export type AxLookup = ReadonlyMap<number, AXNode>
export type DomLookup = Readonly<Record<string, DomNodeInfo>>

const MAX_LABEL_LENGTH = 60
/** Landmarks that tell where an unnamed control sits. */
const CONTEXT_TAGS: ReadonlySet<string> = new Set(['header', 'nav', 'main', 'footer', 'form', 'aside'])
const SILENT_TONGUE_LABEL = 'The spirits speak a garbled tongue'
const SHATTERED_ORDER_LABELS: Record<string, string> = {
  'no-h1': 'Missing level 1 heading',
  'heading-skip': 'Skipped heading level',
  'no-main': 'Missing main landmark',
}
/** Roles that say nothing useful about an unnamed element. */
const UNINFORMATIVE_ROLES: ReadonlySet<string> = new Set(['generic', 'none', 'presentation', 'RootWebArea', 'StaticText', 'text'])

export function buildAxLookup(axNodes: readonly AXNode[]): AxLookup {
  const lookup = new Map<number, AXNode>()
  for (const node of axNodes) {
    if (node.backendDOMNodeId !== 0 && !lookup.has(node.backendDOMNodeId)) lookup.set(node.backendDOMNodeId, node)
  }
  return lookup
}

function tidy(text: string): string {
  const collapsed = text.replace(/\s+/g, ' ').trim()
  return collapsed.length > MAX_LABEL_LENGTH ? `${collapsed.slice(0, MAX_LABEL_LENGTH - 1).trimEnd()}…` : collapsed
}

function axString(value: { value?: string | boolean | number } | undefined): string {
  return typeof value?.value === 'string' ? tidy(value.value) : ''
}

function snippetText(htmlSnippet: string): string {
  return tidy(htmlSnippet.replace(/<[^>]*>?/g, ' '))
}

function snippetTag(htmlSnippet: string): string {
  return /<([a-zA-Z][\w-]*)/.exec(htmlSnippet)?.[1]?.toLowerCase() ?? ''
}

function pageLevelLabel(haunting: Haunting): string | undefined {
  if (haunting.type === 'SilentTongue') return SILENT_TONGUE_LABEL
  if (haunting.type === 'ShatteredOrder') return SHATTERED_ORDER_LABELS[haunting.kind ?? ''] ?? 'Heading structure'
  return undefined
}

function fit(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

/** The nearest header, nav, main, footer, form, aside or dialog above the node, as written in the page. */
function contextOf(nodeId: number, domNodes: DomLookup): string | undefined {
  const seen = new Set<number>()
  let current = domNodes[String(nodeId)]?.parentId ?? null
  while (current !== null && !seen.has(current)) {
    seen.add(current)
    const info = domNodes[String(current)]
    if (info === undefined) return undefined
    if (CONTEXT_TAGS.has(info.tag)) return info.tag
    if (info.attrs.role === 'dialog') return 'dialog'
    current = info.parentId
  }
  return undefined
}

/** A role or tag name made more specific: where it sits, and where a link goes. */
function withLocation(base: string, haunting: Haunting, domNodes: DomLookup | undefined): string {
  if (domNodes === undefined) return base
  const nodeId = haunting.nodeIds.find((id) => domNodes[String(id)] !== undefined)
  if (nodeId === undefined) return base
  const context = contextOf(nodeId, domNodes)
  const located = context === undefined ? base : `${base} in ${context}`
  const info = domNodes[String(nodeId)]
  const href = info?.attrs.href?.trim() ?? ''
  const isLink = base === 'link' || info?.tag === 'a'
  return isLink && href !== '' && href !== '#' ? fit(`${located} (${href})`, MAX_LABEL_LENGTH) : located
}

/**
 * The element part of an accessible name: the computed accessible name when there is one, else
 * the role, else the visible text or tag from the HTML snippet, else "element". A role or tag is
 * given its place in the page (and a link its href) when the DOM nodes are known.
 */
export function elementLabel(haunting: Haunting, axNodes: AxLookup, domNodes?: DomLookup): string {
  const pageLevel = pageLevelLabel(haunting)
  if (pageLevel !== undefined) return pageLevel
  const node = haunting.nodeIds.map((id) => axNodes.get(id)).find((candidate) => candidate !== undefined)
  const name = axString(node?.name)
  if (name !== '') return name
  const role = axString(node?.role)
  if (role !== '' && !UNINFORMATIVE_ROLES.has(role)) return withLocation(role, haunting, domNodes)
  const text = snippetText(haunting.htmlSnippet)
  if (text !== '') return text
  const tag = snippetTag(haunting.htmlSnippet)
  return tag === '' ? 'element' : withLocation(tag, haunting, domNodes)
}

/** Requirement 10.2: "[Haunting Display Name]: [element name or role when unnamed], [severity]". */
export function buildOverlayLabel(haunting: Haunting, axNodes: AxLookup, domNodes?: DomLookup): string {
  return `${hauntingDisplayName(haunting.type)}: ${elementLabel(haunting, axNodes, domNodes)}, ${haunting.severity}`
}

export type ElementText = { label: string; element: string }

/**
 * The overlay label and the element text of every haunting. Where two or more hauntings of one
 * type still share an element text, each gets " (n of m)" in audit order. The element part stays
 * within 60 characters, suffix included.
 */
export function buildElementTexts(hauntings: readonly Haunting[], axNodes: AxLookup, domNodes?: DomLookup): Map<string, ElementText> {
  const bases = hauntings.map((haunting) => elementLabel(haunting, axNodes, domNodes))
  const keyOf = (index: number): string => `${hauntings[index]?.type ?? ''}\u0000${bases[index] ?? ''}`
  const totals = new Map<string, number>()
  hauntings.forEach((_, index) => totals.set(keyOf(index), (totals.get(keyOf(index)) ?? 0) + 1))
  const seen = new Map<string, number>()
  const result = new Map<string, ElementText>()
  hauntings.forEach((haunting, index) => {
    const key = keyOf(index)
    const total = totals.get(key) ?? 1
    const position = (seen.get(key) ?? 0) + 1
    seen.set(key, position)
    const base = bases[index] ?? 'element'
    const suffix = total > 1 ? ` (${position} of ${total})` : ''
    const element = `${fit(base, MAX_LABEL_LENGTH - suffix.length)}${suffix}`
    result.set(haunting.id, { element, label: `${hauntingDisplayName(haunting.type)}: ${element}, ${haunting.severity}` })
  })
  return result
}
