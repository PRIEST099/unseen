import type { ClassifiedAudit, SpeechLine } from '@the-unseen/core'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { makeAudit } from '../test-support/audit-arbitraries'
import { makeHaunting } from '../test-support/haunting-arbitraries'
import { WHISPER_PITCH, WHISPER_RATE } from './whisper-speech'
import {
  adjacentStop,
  captionDelayMs,
  captionHoldMs,
  hauntingStops,
  clampIndex,
  counterText,
  estimateSpeechMs,
  MIN_CAPTION_MS,
  MIN_WHISPER_RATE,
  parseSpeed,
  pauseBetweenMs,
  SPEED_OPTIONS,
  utteranceTimeoutMs,
  whisperRate,
} from './whisper-walk'

describe('whisperRate', () => {
  it('maps the offered speeds to clamp(0.85 * speed, 0.4, 0.85)', () => {
    expect(whisperRate(1)).toBeCloseTo(0.85)
    expect(whisperRate(0.75)).toBeCloseTo(0.6375)
    expect(whisperRate(0.5)).toBeCloseTo(0.425)
    expect(WHISPER_PITCH).toBeLessThanOrEqual(0.8)
  })

  it('stays within [0.4, 0.85] for every positive speed, and never decreases as speed rises', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.01, max: 8, noNaN: true }), fc.double({ min: 0.01, max: 8, noNaN: true }), (a, b) => {
        const [slow, fast] = a <= b ? [a, b] : [b, a]
        const rate = whisperRate(fast)
        expect(rate).toBeLessThanOrEqual(WHISPER_RATE)
        expect(rate).toBeGreaterThanOrEqual(MIN_WHISPER_RATE)
        expect(whisperRate(slow)).toBeLessThanOrEqual(rate)
      }),
    )
  })
})

describe('captions-only and timeout timing', () => {
  it('uses max(1500 ms, 60 ms x characters)', () => {
    expect(captionDelayMs('')).toBe(MIN_CAPTION_MS)
    expect(captionDelayMs('x'.repeat(25))).toBe(1500)
    expect(captionDelayMs('x'.repeat(100))).toBe(6000)
  })

  it('times an utterance out after at least twice the caption delay', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 300 }), fc.constantFrom(...SPEED_OPTIONS), (text, speed) => {
        const rate = whisperRate(speed)
        expect(estimateSpeechMs(text, rate)).toBeGreaterThanOrEqual(captionDelayMs(text))
        expect(utteranceTimeoutMs(text, rate)).toBeGreaterThanOrEqual(2 * captionDelayMs(text))
      }),
    )
  })
})

describe('pauseBetweenMs', () => {
  it('shortens as the speed rises', () => {
    expect(pauseBetweenMs(0.5)).toBeGreaterThan(pauseBetweenMs(0.75))
    expect(pauseBetweenMs(0.75)).toBeGreaterThan(pauseBetweenMs(1))
    expect(pauseBetweenMs(2)).toBeLessThan(pauseBetweenMs(1))
  })
})

describe('index and speed helpers', () => {
  it('clamps an index into the track and tolerates an empty track', () => {
    fc.assert(
      fc.property(fc.integer({ min: -50, max: 500 }), fc.integer({ min: 1, max: 100 }), (index, length) => {
        const result = clampIndex(index, length)
        expect(result).toBeGreaterThanOrEqual(0)
        expect(result).toBeLessThanOrEqual(length - 1)
      }),
    )
    expect(clampIndex(3, 0)).toBe(0)
  })

  it('parses only the offered speeds and falls back to 1x', () => {
    expect(parseSpeed('0.5')).toBe(0.5)
    expect(parseSpeed('0.75')).toBe(0.75)
    expect(parseSpeed('1')).toBe(1)
    expect(parseSpeed('2')).toBe(2)
    expect(parseSpeed('4')).toBe(1)
    expect(parseSpeed('banana')).toBe(1)
  })

  it('counts from one', () => {
    expect(counterText(0, 12)).toBe('1 of 12')
  })
})

describe('speeds above 1x', () => {
  it('offers 0.5 to 3x and parses each', () => {
    expect([...SPEED_OPTIONS]).toEqual([0.5, 0.75, 1, 1.5, 2, 3])
    for (const speed of SPEED_OPTIONS) expect(parseSpeed(String(speed))).toBe(speed)
  })

  it('keeps the speech rate at the whisper ceiling above 1x', () => {
    for (const speed of [1.5, 2, 3]) expect(whisperRate(speed)).toBe(WHISPER_RATE)
  })

  it('divides the caption hold by speeds above 1x, never under 500 ms, and leaves slower speeds alone', () => {
    expect(captionHoldMs('x'.repeat(100), 1)).toBe(6000)
    expect(captionHoldMs('x'.repeat(100), 0.5)).toBe(6000)
    expect(captionHoldMs('x'.repeat(100), 2)).toBe(3000)
    expect(captionHoldMs('', 3)).toBe(500)
  })
})

describe('hauntingStops', () => {
  const line = (id: number, text = 'x'): SpeechLine => ({ backendDOMNodeId: id, text, box: null })
  const audit = (hauntings: Array<{ id: string; nodeIds: number[] }>, parents: Record<string, number | null>): ClassifiedAudit => {
    const domNodes = Object.fromEntries(Object.entries(parents).map(([id, parentId]) => [id, { tag: 'div', parentId, attrs: {}, outerHTMLSnippet: '' }]))
    const base = makeAudit(hauntings.map(({ id, nodeIds }) => makeHaunting({ id, nodeIds })))
    return { ...base, raw: { ...base.raw, domNodes } }
  }

  it('matches a line on the haunting element itself', () => {
    const result = hauntingStops([line(5), line(7), line(9)], audit([{ id: 'a', nodeIds: [7] }], { '7': null }))
    expect(result.stops.map((stop) => stop.index)).toEqual([1])
    expect(result.leftOut).toBe(0)
  })

  it('falls back to the first spoken descendant', () => {
    const result = hauntingStops([line(5), line(11), line(12)], audit([{ id: 'a', nodeIds: [10] }], { '10': null, '11': 10, '12': 11 }))
    expect(result.stops.map((stop) => stop.index)).toEqual([1])
  })

  it('leaves out a haunting with no line and counts it', () => {
    const result = hauntingStops([line(5)], audit([{ id: 'a', nodeIds: [99] }], { '5': null, '99': null }))
    expect(result.stops).toEqual([])
    expect(result.leftOut).toBe(1)
  })

  it('sorts stops, merges hauntings on one line, and finds the neighbours', () => {
    const result = hauntingStops(
      [line(1), line(2), line(3)],
      audit(
        [
          { id: 'a', nodeIds: [3] },
          { id: 'b', nodeIds: [2] },
          { id: 'c', nodeIds: [2] },
        ],
        {},
      ),
    )
    expect(result.stops.map((stop) => [stop.index, stop.hauntings.length])).toEqual([
      [1, 2],
      [2, 1],
    ])
    expect(adjacentStop(result.stops, 0, 1)?.index).toBe(1)
    expect(adjacentStop(result.stops, 1, 1)?.index).toBe(2)
    expect(adjacentStop(result.stops, 2, 1)).toBeNull()
    expect(adjacentStop(result.stops, 1, -1)).toBeNull()
    expect(adjacentStop(result.stops, 2, -1)?.index).toBe(1)
  })
})
