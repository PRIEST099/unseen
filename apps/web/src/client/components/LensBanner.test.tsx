import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GhostsProvider } from '../contexts/GhostsContext'
import { ReducedMotionProvider } from '../contexts/ReducedMotionContext'
import { LensBanner } from './LensBanner'
import type { Lens } from './LensNav'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

const LENSES: readonly Lens[] = ['spirit', 'keyboard', 'whisper', 'daylight']
const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]'

let container: HTMLDivElement
let root: Root

function mount(lens: Lens): HTMLElement {
  act(() =>
    root.render(
      <GhostsProvider>
        <ReducedMotionProvider>
          <LensBanner lens={lens} />
        </ReducedMotionProvider>
      </GhostsProvider>,
    ),
  )
  const banner = container.querySelector<HTMLElement>('.lens-banner')
  if (banner === null) throw new Error('no banner rendered')
  return banner
}

beforeEach(() => {
  window.localStorage.clear()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('LensBanner', () => {
  it.each(LENSES)('the %s banner is one framed, purely decorative painting', (lens) => {
    const banner = mount(lens)
    expect(banner.classList.contains('painting')).toBe(true)
    expect(banner.classList.contains(`lens-banner-${lens}`)).toBe(true)
    const images = banner.querySelectorAll('img')
    expect(images).toHaveLength(1)
    // alt="" (not a missing alt) is what hides a decorative image from assistive technology.
    expect(images[0]?.getAttribute('alt')).toBe('')
    expect(images[0]?.hasAttribute('tabindex')).toBe(false)
  })

  it.each(LENSES)('the %s banner has nothing to tab to, nothing to read and nothing clickable', (lens) => {
    const banner = mount(lens)
    expect(banner.querySelectorAll(FOCUSABLE)).toHaveLength(0)
    // No text on or beside the painting: the h1 below names the view, and text never sits over an image.
    expect(banner.textContent).toBe('')
    // Anything else inside it (the painting's ghost) is hidden from the accessibility tree.
    for (const svg of banner.querySelectorAll('svg')) {
      expect(svg.getAttribute('aria-hidden')).toBe('true')
      expect(svg.getAttribute('focusable')).toBe('false')
    }
  })

  it.each(LENSES)('the %s banner reserves its space and offers a smaller file for narrow screens', (lens) => {
    const image = mount(lens).querySelector('img')
    expect(Number(image?.getAttribute('width'))).toBeGreaterThan(0)
    expect(Number(image?.getAttribute('height'))).toBeGreaterThan(0)
    const candidates = (image?.getAttribute('srcset') ?? '').split(',').map((entry) => entry.trim().split(/\s+/))
    expect(candidates).toHaveLength(2)
    const [small, large] = candidates.map((entry) => Number.parseInt(entry[1] ?? '', 10))
    expect(small).toBeLessThan(large ?? 0)
    expect(candidates[0]?.[0]).not.toBe(candidates[1]?.[0])
  })

  it('each lens hangs a different painting', () => {
    const sources = LENSES.map((lens) => mount(lens).querySelector('img')?.getAttribute('src'))
    expect(new Set(sources).size).toBe(LENSES.length)
  })
})
