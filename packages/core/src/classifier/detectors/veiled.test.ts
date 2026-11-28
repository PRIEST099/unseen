import { describe, expect, it } from 'vitest'
import { ax, axId, baseRaw, BODY_ID, dom, mapping, signal, step, walk } from '../../../tests/classifier/builders.js'
import type { AXNode, BoundingBox, DomAxMapping, RawAudit } from '../../types.js'
import { detectTheVeiled } from './veiled.js'

const page = (nodes: RawAudit['domNodes'], rows: RawAudit['domAxMapping'], rest: Partial<RawAudit> = {}): RawAudit =>
  baseRaw({ domNodes: { ...baseRaw().domNodes, ...nodes }, domAxMapping: rows, ...rest })

describe('detectTheVeiled', () => {
  it('flags a focusable inside aria-hidden: one haunting with nodeIds [parent, focusable]', () => {
    const raw = page(
      { 5: dom('div', BODY_ID, { 'aria-hidden': 'true' }), 6: dom('a', 5, { href: '#' }) },
      [
        mapping(5, 'div', { hasAxNode: false, ariaHidden: true, containsFocusable: true }),
        mapping(6, 'a', { hasAxNode: false, ariaHidden: true, isFocusable: true, hasVisibleText: true }),
      ]
    )
    const found = detectTheVeiled(raw)
    expect(found).toHaveLength(1)
    expect(found[0]?.nodeIds).toEqual([5, 6])
    expect(found[0]?.wcag.map((c) => c.id)).toEqual(['1.3.1', '4.1.2'])
    expect(found[0]?.speech).toBeUndefined()
  })

  it('flags visible text under aria-hidden: one haunting with nodeIds [parent]', () => {
    const raw = page({ 5: dom('div', BODY_ID, { 'aria-hidden': 'true' }) }, [mapping(5, 'div', { hasAxNode: false, ariaHidden: true, hasVisibleText: true })])
    expect(detectTheVeiled(raw).map((h) => h.nodeIds)).toEqual([[5]])
  })

  it('<div aria-hidden="true"><p>text</p><a href>…</a></div> is exactly one haunting with nodeIds [div, a]', () => {
    const raw = page(
      { 5: dom('div', BODY_ID, { 'aria-hidden': 'true' }), 6: dom('p', 5), 7: dom('a', 5, { href: '#' }) },
      [
        mapping(5, 'div', { hasAxNode: false, ariaHidden: true, hasVisibleText: true, containsFocusable: true }),
        mapping(6, 'p', { hasAxNode: false, ariaHidden: true, hasVisibleText: true }),
        mapping(7, 'a', { hasAxNode: false, ariaHidden: true, isFocusable: true, hasVisibleText: true }),
      ]
    )
    const found = detectTheVeiled(raw)
    expect(found).toHaveLength(1)
    expect(found[0]?.nodeIds).toEqual([5, 7])
  })

  it('does not flag <img alt=""> with role=presentation', () => {
    const raw = page({ 5: dom('img', BODY_ID, { alt: '', role: 'presentation' }) }, [mapping(5, 'img', { hasAxNode: false, isPresentational: true })], {
      axNodes: [ax({ id: 5, role: 'presentation', ignored: true, ignoredReasons: ['presentationalRole'] })],
    })
    expect(detectTheVeiled(raw)).toEqual([])
  })

  it('does not flag a decorative div with role=none and no text or focusable content', () => {
    const raw = page({ 5: dom('div', BODY_ID, { role: 'none' }) }, [mapping(5, 'div', { hasAxNode: false, isPresentational: true })])
    expect(detectTheVeiled(raw)).toEqual([])
  })

  it('does not flag decorative aria-hidden icons (no text, no focusable)', () => {
    const raw = page({ 5: dom('svg', BODY_ID, { 'aria-hidden': 'true' }) }, [mapping(5, 'svg', { hasAxNode: false, ariaHidden: true })])
    expect(detectTheVeiled(raw)).toEqual([])
  })

  it('never flags rows that are neither aria-hidden nor presentational', () => {
    const raw = page({ 5: dom('div', BODY_ID) }, [mapping(5, 'div', { hasAxNode: false, hasVisibleText: true, containsFocusable: true })])
    expect(detectTheVeiled(raw)).toEqual([])
  })

  it('does not flag content the AX tree exposes', () => {
    const raw = page({ 5: dom('div', BODY_ID, { 'aria-hidden': 'true' }) }, [mapping(5, 'div', { hasAxNode: true, ariaHidden: true, hasVisibleText: true })])
    expect(detectTheVeiled(raw)).toEqual([])
  })

  it('role=presentation with text that the AX tree still exposes is not Veiled', () => {
    const raw = page(
      { 5: dom('div', BODY_ID, { role: 'presentation' }), 6: dom('#text', 5) },
      [mapping(5, 'div', { hasAxNode: false, isPresentational: true, hasVisibleText: true })],
      { axNodes: [ax({ id: 5, role: 'presentation', ignored: true, childIds: [axId(6)] }), ax({ id: 6, role: 'StaticText', name: 'Hello', parentId: axId(5) })] }
    )
    expect(detectTheVeiled(raw)).toEqual([])
  })

  it('role=presentation whose text is not exposed is Veiled', () => {
    const raw = page({ 5: dom('div', BODY_ID, { role: 'presentation' }) }, [mapping(5, 'div', { hasAxNode: false, isPresentational: true, hasVisibleText: true })])
    expect(detectTheVeiled(raw).map((h) => h.nodeIds)).toEqual([[5]])
  })

  it('reports separate hidden roots separately', () => {
    const raw = page(
      { 5: dom('div', BODY_ID, { 'aria-hidden': 'true' }), 6: dom('span', BODY_ID, { 'aria-hidden': 'true' }) },
      [mapping(5, 'div', { hasAxNode: false, ariaHidden: true, hasVisibleText: true }), mapping(6, 'span', { hasAxNode: false, ariaHidden: true, hasVisibleText: true })]
    )
    expect(detectTheVeiled(raw).map((h) => h.nodeIds[0])).toEqual([5, 6])
  })

  it('finds the root through the AX ignoredReasons when the DOM attributes are not recorded', () => {
    const raw = page({ 5: dom('div', BODY_ID) }, [mapping(5, 'div', { hasAxNode: false, ariaHidden: true, hasVisibleText: true })], {
      axNodes: [ax({ id: 5, role: 'generic', ignored: true, ignoredReasons: ['ariaHiddenElement'] })],
    })
    expect(detectTheVeiled(raw)).toHaveLength(1)
  })
})

describe('hauntings.md section 10: rules 2a to 2d (hidden roots with no focusable element)', () => {
  const HIDDEN = { 'aria-hidden': 'true' } as const
  const row = (id: number, over: Partial<DomAxMapping> = {}): DomAxMapping =>
    mapping(id, 'div', { hasAxNode: false, ariaHidden: true, hasVisibleText: true, ...over })
  const boxOf = (id: number, x: number, w = 100): BoundingBox => ({ backendDOMNodeId: id, x, y: 0, width: w, height: 100 })
  const described = (id: number): AXNode => ({ ...ax({ id, role: 'image', name: 'Pipeline' }), description: { type: 'computedString', value: 'Steps run left to right' } })
  const rootsOf = (raw: RawAudit): number[] => detectTheVeiled(raw).map((h) => h.nodeIds[0]!)

  describe('2a: clipped content is not visually present', () => {
    const base = (over: Partial<DomAxMapping>): RawAudit => page({ 5: dom('div', BODY_ID, HIDDEN) }, [row(5, over)])

    it('a clipped root is skipped', () => {
      expect(rootsOf(base({ clipped: true }))).toEqual([])
    })
    it('positive control: the same root that is not clipped is reported', () => {
      expect(rootsOf(base({ clipped: false }))).toEqual([5])
    })
    it('a clipped root with a focusable inside is still rule (a)', () => {
      expect(rootsOf(base({ clipped: true, containsFocusable: true }))).toEqual([5])
    })
    it('a row without clip data is never skipped', () => {
      expect(rootsOf(base({}))).toEqual([5])
    })
  })

  describe('2b: punctuation alone is decorative', () => {
    const withText = (visibleText: string | undefined): RawAudit =>
      page({ 5: dom('span', BODY_ID, HIDDEN) }, [row(5, visibleText === undefined ? {} : { visibleText })])

    it('"{" is skipped, and so are other punctuation and math symbols', () => {
      for (const text of ['{', '} ', '| • · — → »', '+ ≠']) expect(rootsOf(withText(text)), text).toEqual([])
    })
    it('"{a}" is reported', () => {
      expect(rootsOf(withText('{a}'))).toEqual([5])
    })
    it('"★★★★☆" (other symbols) is reported', () => {
      expect(rootsOf(withText('★★★★☆'))).toEqual([5])
    })
    it('a currency sign or an emoji is reported', () => {
      expect(rootsOf(withText('€'))).toEqual([5])
      expect(rootsOf(withText('✓'))).toEqual([5])
    })
    it('without recorded text nothing is skipped', () => {
      expect(rootsOf(withText(undefined))).toEqual([5])
    })
  })

  describe('2c: a hidden visual with a matching text alternative', () => {
    it('same text as the name of a non-ignored ancestor is skipped', () => {
      const raw = page({ 4: dom('h2', BODY_ID), 5: dom('span', 4, HIDDEN) }, [row(5, { visibleText: 'Ship quality software' })], {
        axNodes: [ax({ id: 4, role: 'heading', name: 'Ship quality  Software' })],
      })
      expect(rootsOf(raw)).toEqual([])
    })
    it('positive control: a different heading name is reported', () => {
      const raw = page({ 4: dom('h2', BODY_ID), 5: dom('span', 4, HIDDEN) }, [row(5, { visibleText: 'Ship quality software' })], {
        axNodes: [ax({ id: 4, role: 'heading', name: 'Ship quality software fast' })],
      })
      expect(rootsOf(raw)).toEqual([5])
    })
    it('an sr-only sibling copy of the text is skipped', () => {
      const raw = page({ 5: dom('div', BODY_ID, HIDDEN), 6: dom('span', BODY_ID), 7: dom('#text', 6) }, [row(5, { visibleText: 'Free' })], {
        axNodes: [ax({ id: 7, role: 'StaticText', name: 'free' })],
      })
      expect(rootsOf(raw)).toEqual([])
    })
    it('a sibling role="img" with a name and a description is skipped', () => {
      const raw = page({ 5: dom('div', BODY_ID, HIDDEN), 6: dom('div', BODY_ID, { role: 'img' }) }, [row(5, { visibleText: 'Step one' })], {
        axNodes: [described(6)],
      })
      expect(rootsOf(raw)).toEqual([])
    })
    it('a role="img" with a name but no description is reported', () => {
      const raw = page({ 5: dom('div', BODY_ID, HIDDEN), 6: dom('div', BODY_ID, { role: 'img' }) }, [row(5, { visibleText: 'Step one' })], {
        axNodes: [ax({ id: 6, role: 'image', name: 'Pipeline' })],
      })
      expect(rootsOf(raw)).toEqual([5])
    })
    it('a nested root whose text equals exposed text only in an unrelated branch is reported', () => {
      const raw = page(
        { 3: dom('div', BODY_ID), 5: dom('span', 3, HIDDEN), 8: dom('div', BODY_ID), 9: dom('span', 8), 10: dom('#text', 9) },
        [row(5, { visibleText: 'Free' })],
        { axNodes: [ax({ id: 10, role: 'StaticText', name: 'Free' }), ax({ id: 9, role: 'generic', name: 'Free' })] }
      )
      expect(rootsOf(raw)).toEqual([5])
    })
    it('a cousin: matching text that is a direct child of a sibling of the root\'s parent is reported', () => {
      const raw = page(
        { 3: dom('div', BODY_ID), 5: dom('span', 3, HIDDEN), 6: dom('div', BODY_ID), 7: dom('span', 6) },
        [row(5, { visibleText: 'Free' })],
        { axNodes: [ax({ id: 7, role: 'StaticText', name: 'Free' })] }
      )
      expect(rootsOf(raw)).toEqual([5])
    })
    it('a labelled figure further up does not describe the visual', () => {
      const raw = page({ 3: dom('div', BODY_ID), 4: dom('div', 3, { role: 'img' }), 5: dom('div', 4, HIDDEN) }, [row(5, { visibleText: 'Step one' })], {
        axNodes: [described(3)],
      })
      expect(rootsOf(raw)).toEqual([5])
    })
    it('a hidden label inside a named figure whose words appear in an exposed text node is skipped', () => {
      const raw = page(
        { 4: dom('figure', BODY_ID), 5: dom('span', 4, HIDDEN), 6: dom('span', 4), 7: dom('#text', 6) },
        [row(5, { visibleText: 'Small' })],
        { axNodes: [ax({ id: 4, role: 'figure', name: 'Triage board' }), ax({ id: 7, role: 'StaticText', name: 'From Triage: Small', parentId: axId(6) })] }
      )
      expect(rootsOf(raw)).toEqual([])
    })
    it('a near-miss substring is reported', () => {
      const raw = page(
        { 4: dom('figure', BODY_ID), 5: dom('span', 4, HIDDEN), 6: dom('span', 4), 7: dom('#text', 6) },
        [row(5, { visibleText: 'Smal' })],
        { axNodes: [ax({ id: 4, role: 'figure', name: 'Triage board' }), ax({ id: 7, role: 'StaticText', name: 'From Triage: Small' })] }
      )
      expect(rootsOf(raw)).toEqual([5])
    })
    it('a figure without a name does not count', () => {
      const raw = page({ 4: dom('figure', BODY_ID), 5: dom('span', 4, HIDDEN), 6: dom('span', 4), 7: dom('#text', 6) }, [row(5, { visibleText: 'Small' })], {
        axNodes: [ax({ id: 4, role: 'figure', name: '' }), ax({ id: 7, role: 'StaticText', name: 'From Triage: Small' })],
      })
      expect(rootsOf(raw)).toEqual([5])
    })
    it('text that matches exposed text only elsewhere on the page is reported, for a root directly under <body>', () => {
      const raw = page(
        { 5: dom('div', BODY_ID, HIDDEN), 8: dom('div', BODY_ID), 10: dom('div', 8), 9: dom('#text', 10) },
        [row(5, { visibleText: 'Free' })],
        { axNodes: [ax({ id: 9, role: 'StaticText', name: 'Free' })] }
      )
      expect(rootsOf(raw)).toEqual([5])
    })
    it('truncated text is never compared', () => {
      const raw = page({ 4: dom('h2', BODY_ID), 5: dom('span', 4, HIDDEN) }, [row(5, { visibleText: 'Ship', visibleTextTruncated: true })], {
        axNodes: [ax({ id: 4, role: 'heading', name: 'Ship' })],
      })
      expect(rootsOf(raw)).toEqual([5])
    })
    it('an outer root skipped by 2c does not let a nested aria-hidden span become a root', () => {
      const raw = page(
        { 5: dom('div', BODY_ID, HIDDEN), 6: dom('span', 5, HIDDEN), 7: dom('span', BODY_ID), 8: dom('#text', 7) },
        [row(5, { visibleText: 'Free' }), row(6, { visibleText: 'Free' })],
        { axNodes: [ax({ id: 8, role: 'StaticText', name: 'Free' })] }
      )
      expect(rootsOf(raw)).toEqual([])
    })
  })

  describe('2d: mouse-operable controls inside a hidden root', () => {
    const demo = (button: Record<string, string>, extra: RawAudit['domNodes'] = {}, over: Partial<RawAudit> = {}): RawAudit =>
      page(
        { 5: dom('div', BODY_ID, HIDDEN), 6: dom('button', 5, button), 7: dom('div', BODY_ID, { role: 'img' }), ...extra },
        [row(5, { visibleText: 'Run' })],
        { axNodes: [described(7)], boundingBoxes: [boxOf(5, 0), boxOf(8, 0), boxOf(10, 300)], ...over }
      )

    it('a non-inert <button tabindex="-1"> with no tabbable sibling is reported, even with a described-visual sibling', () => {
      const found = detectTheVeiled(demo({ tabindex: '-1' }))
      expect(found.map((h) => h.nodeIds[0])).toEqual([5])
      expect(found[0]?.explanation).toContain('mouse')
      expect(found[0]?.explanation).toContain('keyboard')
      expect(found[0]?.explanation).toContain('screen reader')
    })
    it('an overlay sibling that covers the root and holds a tabbable button skips it', () => {
      const raw = demo({ tabindex: '-1' }, { 8: dom('div', BODY_ID), 9: dom('button', 8) }, { tabWalkResult: walk({ steps: [step(9)] }) })
      expect(rootsOf(raw)).toEqual([])
    })
    it('an overlay that covers only 80% of the root does not count', () => {
      const raw = demo({ tabindex: '-1' }, { 8: dom('div', BODY_ID), 9: dom('button', 8) }, { tabWalkResult: walk({ steps: [step(9)] }), boundingBoxes: [boxOf(5, 0), boxOf(8, 0, 80)] })
      expect(rootsOf(raw)).toEqual([5])
    })
    it('an overlay with no tabbable element does not count', () => {
      expect(rootsOf(demo({ tabindex: '-1' }, { 8: dom('div', BODY_ID) }))).toEqual([5])
    })
    it('a tabbable link in a sibling that does not overlap the root is still reported', () => {
      const raw = demo({ tabindex: '-1' }, { 10: dom('footer', BODY_ID), 11: dom('a', 10, { href: '#' }) }, { tabWalkResult: walk({ steps: [step(11)] }) })
      expect(rootsOf(raw)).toEqual([5])
    })
    it('missing boxes never make an overlay', () => {
      const raw = demo({ tabindex: '-1' }, { 8: dom('div', BODY_ID), 9: dom('button', 8) }, { tabWalkResult: walk({ steps: [step(9)] }), boundingBoxes: [] })
      expect(rootsOf(raw)).toEqual([5])
    })
    it('an inert button is not mouse-operable, so the described visual skips the root', () => {
      expect(rootsOf(demo({ tabindex: '-1', inert: '' }))).toEqual([])
    })
    it('a disabled button is not mouse-operable', () => {
      expect(rootsOf(demo({ tabindex: '-1', disabled: '' }))).toEqual([])
    })
    it('a click listener on a node that accepts the pointer is mouse-operable', () => {
      const raw = demo({}, {}, { eventListenerSignals: [signal(6, 'button')], elementPointerTargets: { 6: true } })
      raw.domNodes[6] = dom('span', 5)
      expect(rootsOf(raw)).toEqual([5])
      expect(rootsOf({ ...raw, elementPointerTargets: { 6: false } })).toEqual([])
    })
    it('a plain <button> (default tabindex) is rule (a) and stays reported with an overlay', () => {
      const raw = page(
        { 5: dom('div', BODY_ID, HIDDEN), 6: dom('button', 5), 8: dom('div', BODY_ID), 9: dom('button', 8) },
        [row(5, { containsFocusable: true, visibleText: 'Run' }), row(6, { isFocusable: true })],
        { boundingBoxes: [boxOf(5, 0), boxOf(8, 0)], tabWalkResult: walk({ steps: [step(9)] }) }
      )
      expect(rootsOf(raw)).toEqual([5])
    })
    it('2d never creates a candidate: a root with nothing visible stays unreported', () => {
      const raw = page({ 5: dom('div', BODY_ID, HIDDEN), 6: dom('button', 5, { tabindex: '-1' }) }, [row(5, { hasVisibleText: false })])
      expect(rootsOf(raw)).toEqual([])
    })
  })
})
