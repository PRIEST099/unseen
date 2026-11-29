import type { RawAudit } from '../../types.js'
import type { FixContext } from '../explanation.js'
import { generateExplanation, generateFix, generatePersona } from '../explanation.js'
import { announce, announceNote } from '../speech.js'
import type { UnclassifiedHaunting } from '../types.js'
import { WCAG_BY_TYPE } from '../wcag.js'
import { axName, axRole, findBox, hauntingId, isPlaceholderSource, snippet, winningNameSource } from '../util.js'

export const FORM_FIELD_ROLES: ReadonlySet<string> = new Set(['textbox', 'searchbox', 'spinbutton', 'slider', 'combobox'])

function fixContext(raw: RawAudit, id: number, fieldCase: 'empty' | 'placeholder', name: string): FixContext {
  const dom = raw.domNodes[String(id)]
  const a = dom?.attrs ?? {}
  const placeholder = a.placeholder ?? (fieldCase === 'placeholder' ? name : undefined)
  return {
    fieldCase,
    ...(dom !== undefined ? { tag: dom.tag } : {}),
    ...(a.id !== undefined ? { elementId: a.id } : {}),
    ...(a.type !== undefined ? { inputType: a.type } : {}),
    ...(a.class !== undefined ? { className: a.class } : {}),
    ...(placeholder !== undefined ? { placeholder } : {}),
  }
}

/** Detector 7: a form field with no accessible name, or named only by its placeholder. */
export function detectWhisperingField(raw: RawAudit): UnclassifiedHaunting[] {
  const out: UnclassifiedHaunting[] = []
  const seen = new Set<number>()
  for (const node of raw.axNodes) {
    const id = node.backendDOMNodeId
    if (node.ignored || id <= 0 || seen.has(id) || !FORM_FIELD_ROLES.has(axRole(node))) continue
    const name = axName(node)
    const fieldCase = name === '' ? 'empty' : isPlaceholderSource(winningNameSource(node)) ? 'placeholder' : undefined
    if (fieldCase === undefined) continue
    seen.add(id)
    const note = announceNote(node)
    out.push({
      id: hauntingId('WhisperingField', id),
      type: 'WhisperingField',
      wcag: [...WCAG_BY_TYPE.WhisperingField],
      nodeIds: [id],
      box: findBox(raw.boundingBoxes, id),
      speech: announce(node, raw),
      ...(note !== undefined ? { speechNote: note } : {}),
      htmlSnippet: snippet(raw, id),
      explanation: generateExplanation('WhisperingField', { fieldCase, placeholder: name }),
      persona: generatePersona('WhisperingField'),
      fix: generateFix('WhisperingField', fixContext(raw, id, fieldCase, name)),
    })
  }
  return out
}
