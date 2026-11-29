import type { ClassifiedAudit, Haunting, SpeechLine } from '@the-unseen/core'
import { WHISPER_RATE } from './whisper-speech'

/** Speeds offered by the Whisper walk (requirement 14.4). Above 1x the speech rate stays capped; the pauses and caption holds shorten. */
export const SPEED_OPTIONS = [0.5, 0.75, 1, 1.5, 2, 3] as const
export type WhisperSpeed = (typeof SPEED_OPTIONS)[number]

export const MIN_WHISPER_RATE = 0.4
/** Shortest time a caption stays up in captions-only mode, in ms. */
export const MIN_CAPTION_MS = 1500
/** Time per character in captions-only mode, in ms. */
export const CAPTION_MS_PER_CHAR = 60
/** Shortest caption hold at any speed, in ms. */
export const MIN_CAPTION_HOLD_MS = 500
/** Gap between two utterances at 1x, in ms. A faster speed shortens the gap instead of raising the rate. */
export const PAUSE_AT_1X_MS = 400

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/** `rate = clamp(0.85 * speed, 0.4, 0.85)`: never above the whisper ceiling (requirement 14.2). */
export function whisperRate(speed: number): number {
  return clamp(WHISPER_RATE * speed, MIN_WHISPER_RATE, WHISPER_RATE)
}

/** How long a caption stays when nothing is spoken: `max(1500 ms, 60 ms x characters)`. */
export function captionDelayMs(text: string): number {
  return Math.max(MIN_CAPTION_MS, CAPTION_MS_PER_CHAR * text.length)
}

/** How long a caption stays in captions-only mode at a speed: the caption delay divided by speeds above 1x, never under 500 ms. */
export function captionHoldMs(text: string, speed: number): number {
  return Math.max(MIN_CAPTION_HOLD_MS, captionDelayMs(text) / Math.max(speed, 1))
}

/** A rough speaking time: the caption delay, stretched when the rate is below the ceiling. */
export function estimateSpeechMs(text: string, rate: number): number {
  return (captionDelayMs(text) * WHISPER_RATE) / clamp(rate, MIN_WHISPER_RATE, WHISPER_RATE)
}

/** The utterance is treated as finished after twice its estimated duration (requirement 14.11). */
export function utteranceTimeoutMs(text: string, rate: number): number {
  return 2 * estimateSpeechMs(text, rate)
}

/** The gap before the next utterance; shorter at higher speeds. */
export function pauseBetweenMs(speed: number): number {
  return Math.round(PAUSE_AT_1X_MS / Math.max(speed, 0.1))
}

export function clampIndex(index: number, length: number): number {
  if (length <= 0) return 0
  return clamp(Math.trunc(index), 0, length - 1)
}

/** Reads a `<select>` value back into one of the offered speeds (1x when unknown). */
export function parseSpeed(value: string): WhisperSpeed {
  const parsed = Number(value)
  return SPEED_OPTIONS.find((option) => option === parsed) ?? 1
}

export function counterText(index: number, total: number): string {
  return `${index + 1} of ${total}`
}

export function speedLabel(speed: WhisperSpeed): string {
  return `${speed}×`
}

export type HauntingStop = { index: number; hauntings: readonly Haunting[] }

export type HauntingStops = {
  stops: readonly HauntingStop[]
  /** Primary hauntings with no line in the track, so no stop. */
  leftOut: number
}

/** Whether `ancestorId` is a proper ancestor of `nodeId` in the DOM, following `parentId`. */
function isDomDescendant(domNodes: ClassifiedAudit['raw']['domNodes'], nodeId: number, ancestorId: number): boolean {
  const seen = new Set<number>()
  let current = domNodes[String(nodeId)]?.parentId ?? null
  while (current !== null && !seen.has(current)) {
    if (current === ancestorId) return true
    seen.add(current)
    current = domNodes[String(current)]?.parentId ?? null
  }
  return false
}

function stopIndex(track: readonly SpeechLine[], haunting: Haunting, domNodes: ClassifiedAudit['raw']['domNodes']): number {
  const ids = new Set(haunting.nodeIds)
  const exact = track.findIndex((line) => line.backendDOMNodeId !== 0 && ids.has(line.backendDOMNodeId))
  if (exact >= 0) return exact
  return track.findIndex(
    (line) => line.backendDOMNodeId !== 0 && haunting.nodeIds.some((id) => isDomDescendant(domNodes, line.backendDOMNodeId, id)),
  )
}

/**
 * The lines of the walk that sit on a haunted element: for each primary haunting, the first line
 * whose element is one of its nodes, else the first line of a descendant of one. Sorted, one stop per index.
 */
export function hauntingStops(track: readonly SpeechLine[], audit: ClassifiedAudit): HauntingStops {
  const byIndex = new Map<number, Haunting[]>()
  let leftOut = 0
  for (const haunting of audit.hauntings) {
    const index = stopIndex(track, haunting, audit.raw.domNodes)
    if (index < 0) {
      leftOut += 1
    } else {
      byIndex.set(index, [...(byIndex.get(index) ?? []), haunting])
    }
  }
  const stops = [...byIndex.entries()].sort(([a], [b]) => a - b).map(([index, hauntings]) => ({ index, hauntings }))
  return { stops, leftOut }
}

/** The stop strictly after (`1`) or before (`-1`) an index, or null. */
export function adjacentStop(stops: readonly HauntingStop[], index: number, direction: 1 | -1): HauntingStop | null {
  const candidates = direction === 1 ? stops.filter((stop) => stop.index > index) : stops.filter((stop) => stop.index < index).reverse()
  return candidates[0] ?? null
}
