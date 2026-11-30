import type { ClassifiedAudit, Haunting } from '@the-unseen/core'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useHoldGhostsStill } from '../contexts/GhostsContext'
import { useReducedMotion } from '../contexts/ReducedMotionContext'
import { useSound } from '../contexts/SoundContext'
import { useScale } from '../hooks/useScale'
import type { PngSize } from '../hooks/useScale'
import { screenshotEndpoint } from '../utils/audit-source'
import type { AuditSource } from '../utils/audit-source'
import { fogOpacityForStyle, fogPatches } from '../utils/fog-density'
import { createFogPainter } from '../utils/fog-canvas'
import type { FogPainter } from '../utils/fog-canvas'
import {
  exorcisedMessage,
  nextFocusId,
  previewResetMessage,
  previewScore,
  spiritSightOpenMessage,
  takesFormDurationMs,
  withoutPreviewed,
} from '../utils/fix-preview'
import { HAUNTED_FILTER, OVERLAY_FADE_OUT_MS, hauntedExtent, revealedCount, waveCenter, waveProgress } from '../utils/fog-wave'
import { hauntingDisplayName } from '../utils/haunting-display'
import { buildAxLookup, buildElementTexts } from '../utils/overlay-label'
import { hitRect, placeOverlays, stackingLevels } from '../utils/overlay-geometry'
import type { Rect } from '../utils/overlay-geometry'
import { pickSpokenHaunting, speakWhisper } from '../utils/whisper-speech'
import { HauntingDetailDialog } from './HauntingDetailDialog'
import { HauntingOverlay, OverlayDefs } from './HauntingOverlay'
import { HauntingSidebar } from './HauntingSidebar'
import { LensNav } from './LensNav'
import { OverlayLegend } from './OverlayLegend'

type SpiritSightViewProps = {
  source: AuditSource
  audit: ClassifiedAudit
  basePath: string
}

type DialogState = { haunting: Haunting }

/** Where focus goes after a previewed fix or a reset: an overlay button by haunting id, or the sidebar heading. */
type FocusTarget = { kind: 'overlay'; id: string } | { kind: 'sidebar' }

const NO_IDS: ReadonlySet<string> = new Set()

/** Closed eye while Spirit Sight is off, open eye while it is on. Decorative: the button's name is its text. */
function EyeIcon({ open }: { open: boolean }): ReactElement {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {open ? (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <path d="M2 10c2.5 4 6 6 10 6s7.5-2 10-6M6 14l-2 3M12 16v3M18 14l2 3" />
      )}
    </svg>
  )
}

type TipProps = { text: string; anchor: Rect; bounds: { width: number; height: number } }

/**
 * The label of the hovered or focused marker, drawn above its box (below it when there is no room),
 * clamped to the stage. The button keeps its own aria-label; this is plain visible text.
 */
function OverlayTip({ text, anchor, bounds }: TipProps): ReactElement {
  const { width: boundsWidth, height: boundsHeight } = bounds
  const ref = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const tip = ref.current
    if (tip === null) return
    const gap = 6
    const width = tip.offsetWidth
    const height = tip.offsetHeight
    const above = anchor.y - gap - height
    const top = above >= 0 ? above : anchor.y + anchor.height + gap
    const left = anchor.x + anchor.width / 2 - width / 2
    const next = { left: Math.max(0, Math.min(left, boundsWidth - width)), top: Math.max(0, Math.min(top, boundsHeight - height)) }
    setPlace((previous) => (previous?.left === next.left && previous.top === next.top ? previous : next))
  }, [text, anchor.x, anchor.y, anchor.width, anchor.height, boundsWidth, boundsHeight])
  return (
    <div ref={ref} className="overlay-tip" style={{ left: place?.left ?? 0, top: place?.top ?? 0, visibility: place === null ? 'hidden' : 'visible' }}>
      {text}
    </div>
  )
}

/** The skip link that must come first in the tab order lives in the app shell's slot. */
function HauntingListSkipLink(): ReactElement | null {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => setSlot(document.getElementById('skip-link-slot')), [])
  return slot === null
    ? null
    : createPortal(
        <a href="#haunting-list" className="skip-link">
          Skip to the haunting list
        </a>,
        slot,
      )
}

function escapableNodeIds(audit: ClassifiedAudit): ReadonlySet<string> {
  const ids = audit.raw.tabWalkResult.cycles.filter((cycle) => cycle.escapable === true).flatMap((cycle) => cycle.nodeIds)
  return new Set(ids)
}

export function SpiritSightView({ source, audit, basePath }: SpiritSightViewProps): ReactElement {
  const reducedMotion = useReducedMotion()
  // Spirit Sight's opening whisper follows the header Sound toggle only.
  const { ambientEnabled: soundEnabled } = useSound()

  const [open, setOpen] = useState(false)
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(NO_IDS)
  const [closing, setClosing] = useState(false)
  const [status, setStatus] = useState('')
  const [natural, setNatural] = useState<PngSize | null>(null)
  const [imageFailed, setImageFailed] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  // The overlay button whose label is shown as a tooltip (hovered or focused).
  const [tipId, setTipId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<DialogState | null>(null)
  // Fix preview (task 3.2): hauntings taken out of this view only. The audit is never changed or re-run.
  const [previewed, setPreviewed] = useState<ReadonlySet<string>>(NO_IDS)
  const [departing, setDeparting] = useState<ReadonlySet<string>>(NO_IDS)
  // True once the fog wave has passed (or at once under reduced motion): the fog then stays until Spirit Sight closes.
  const [fogSettled, setFogSettled] = useState(false)

  const frameRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const veilRef = useRef<HTMLDivElement>(null)
  const painterRef = useRef<{ canvas: HTMLCanvasElement; painter: FogPainter | null } | null>(null)
  const dialogTrigger = useRef<HTMLElement | null>(null)
  const focusTarget = useRef<FocusTarget | null>(null)
  const takesFormTimers = useRef<number[]>([])

  const scale = useScale(natural, frameRef)
  const pngWidth = natural?.width ?? audit.raw.viewportWidth
  const axLookup = useMemo(() => buildAxLookup(audit.raw.axNodes), [audit])
  const elementTexts = useMemo(() => buildElementTexts(audit.hauntings, axLookup, audit.raw.domNodes), [audit, axLookup])
  const labels = useMemo(() => new Map([...elementTexts].map(([id, text]) => [id, text.label] as const)), [elementTexts])
  const placed = useMemo(() => placeOverlays(audit.hauntings, pngWidth), [audit, pngWidth])
  const levels = useMemo(() => stackingLevels(placed.map((item) => item.box)), [placed])
  const escapable = useMemo(() => escapableNodeIds(audit), [audit])
  const hauntingCount = audit.hauntings.length
  const previewing = previewed.size > 0
  // What the sidebar, the status line and the reveal wave see: the audit minus the previewed hauntings.
  const shown = useMemo((): ClassifiedAudit => {
    if (previewed.size === 0) return audit
    const remaining = withoutPreviewed(audit.hauntings, previewed)
    return { ...audit, hauntings: remaining, score: previewScore(remaining) }
  }, [audit, previewed])
  const activePlaced = useMemo(() => placed.filter((item) => !previewed.has(item.haunting.id)), [placed, previewed])
  // Denser fog over the contrast hauntings that are still there; a previewed fix lifts its fog.
  const patches = useMemo(
    () => (scale === null ? [] : fogPatches(activePlaced, audit.raw.textNodeStyles, scale.scaleFactor)),
    [activePlaced, audit, scale],
  )

  // The reveal effect reads these through a ref so a resize or re-render never restarts the wave.
  // The wave reveals every placed haunting (`rendered` hides the previewed ones), so a reset after
  // reopening during a preview brings their overlays back; only the spoken pick skips previewed ones.
  const snapshot = {
    scale,
    placed,
    activePlaced,
    patches,
    audit: shown,
    auditedScore: audit.score,
    previewing,
    soundEnabled,
    reducedMotion,
    revealed,
    previewedIds: previewed,
  }
  const latest = useRef(snapshot)
  latest.current = snapshot

  const readNaturalSize = useCallback((): void => {
    const image = imgRef.current
    if (image === null || image.naturalWidth <= 0 || image.naturalHeight <= 0) return
    const next = { width: image.naturalWidth, height: image.naturalHeight }
    setNatural((previous) => (previous?.width === next.width && previous.height === next.height ? previous : next))
  }, [])

  useLayoutEffect(readNaturalSize, [readNaturalSize])

  const announceOpen = useCallback((): void => {
    const { audit: current, activePlaced: items, soundEnabled: sound, reducedMotion: reduced, previewing: inPreview, auditedScore } =
      latest.current
    setStatus(spiritSightOpenMessage(current.hauntings.length, current.score, inPreview ? { auditedScore } : undefined))
    const spoken = pickSpokenHaunting(items.map((item) => item.haunting))
    if (sound && !reduced && spoken?.speech !== undefined) speakWhisper(spoken.speech)
  }, [])

  /** One fog painter per canvas element; null when the browser has no 2D canvas. */
  const fogPainter = useCallback((): FogPainter | null => {
    const canvas = canvasRef.current
    if (canvas === null) return null
    if (painterRef.current?.canvas !== canvas) painterRef.current = { canvas, painter: createFogPainter(canvas) }
    return painterRef.current.painter
  }, [])

  const hasScale = scale !== null

  useEffect(() => {
    if (!open) return undefined
    setClosing(false)
    if (!hasScale) return undefined
    const items = latest.current.placed
    const allIds = new Set(items.map((item) => item.haunting.id))
    const veil = veilRef.current
    const finish = (): void => {
      setRevealed(allIds)
      setFogSettled(true)
      announceOpen()
    }
    // Closing Spirit Sight clears the fog and the haunted filter at once.
    const clearFog = (): void => {
      painterRef.current?.painter?.clear()
      if (veil !== null) veil.style.height = '0px'
    }
    const painter = latest.current.reducedMotion ? null : fogPainter()
    if (painter === null) {
      // Reduced motion (or no 2D canvas): the final haunted state at once, no wave.
      finish()
      return clearFog
    }
    const ys = items.map((item) => item.box.y)
    const start = performance.now()
    let shownCount = 0
    let frame = 0
    const tick = (now: number): void => {
      const current = latest.current.scale
      if (current === null) return
      const elapsed = now - start
      const progress = waveProgress(elapsed)
      const center = waveCenter(progress, current.scaledHeight)
      const count = revealedCount(center, ys, current.scaleFactor)
      if (count !== shownCount) {
        shownCount = count
        setRevealed(new Set(items.slice(0, count).map((item) => item.haunting.id)))
      }
      if (progress >= 1) {
        // The settle effect below paints the fog that stays; nothing is cleared here.
        finish()
        return
      }
      if (veil !== null) veil.style.height = `${hauntedExtent(center, current.scaledHeight)}px`
      painter.paint(center, latest.current.patches, elapsed)
      frame = requestAnimationFrame(tick)
    }
    if (veil !== null) veil.style.height = '0px'
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      clearFog()
    }
  }, [open, hasScale, announceOpen, fogPainter])

  // The haunted state that stays once the wave has passed. Repainted when the canvas is resized
  // (a resize wipes it) and when a previewed fix lifts a patch of fog.
  useLayoutEffect(() => {
    if (!open || !fogSettled || scale === null) return
    if (veilRef.current !== null) veilRef.current.style.height = '100%'
    fogPainter()?.settle(patches)
  }, [open, fogSettled, scale, patches, fogPainter])

  useEffect(() => {
    if (open) return undefined
    setStatus('')
    setFogSettled(false)
    if (latest.current.revealed.size === 0) return undefined
    if (latest.current.reducedMotion) {
      setRevealed(NO_IDS)
      return undefined
    }
    setClosing(true)
    const timer = window.setTimeout(() => {
      setRevealed(NO_IDS)
      setClosing(false)
    }, OVERLAY_FADE_OUT_MS)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (dialog !== null || dialogTrigger.current === null) return
    dialogTrigger.current.focus()
    dialogTrigger.current = null
  }, [dialog])

  const openDialog = useCallback((haunting: Haunting, trigger: HTMLElement): void => {
    dialogTrigger.current = trigger
    setDialog({ haunting })
  }, [])
  const closeDialog = useCallback((): void => setDialog(null), [])

  useEffect(
    () => () => {
      takesFormTimers.current.forEach((timer) => window.clearTimeout(timer))
      takesFormTimers.current = []
    },
    [],
  )

  /** Simulates a source-code fix in this view only: no request, no change to the page, no re-audit. */
  const previewFix = useCallback(
    (haunting: Haunting): void => {
      const { revealed: shownIds, reducedMotion: reduced, previewedIds } = latest.current
      const nextPreviewed = new Set(previewedIds)
      nextPreviewed.add(haunting.id)
      const remaining = withoutPreviewed(audit.hauntings, nextPreviewed)
      const remainingShown = new Set(remaining.map((item) => item.id).filter((id) => shownIds.has(id)))
      const nextId = nextFocusId(
        placed.map((item) => item.haunting.id),
        haunting.id,
        remainingShown,
      )
      dialogTrigger.current = null
      focusTarget.current = nextId === null ? { kind: 'sidebar' } : { kind: 'overlay', id: nextId }
      setPreviewed(nextPreviewed)
      setDeparting((previous) => new Set(previous).add(haunting.id))
      setStatus(exorcisedMessage(hauntingDisplayName(haunting.type), remaining.length, previewScore(remaining)))
      setDialog(null)
      const timer = window.setTimeout(() => {
        setDeparting((previous) => {
          const next = new Set(previous)
          next.delete(haunting.id)
          return next
        })
      }, takesFormDurationMs(reduced))
      takesFormTimers.current.push(timer)
    },
    [audit, placed],
  )

  const resetPreview = useCallback((): void => {
    takesFormTimers.current.forEach((timer) => window.clearTimeout(timer))
    takesFormTimers.current = []
    focusTarget.current = { kind: 'sidebar' }
    setPreviewed(NO_IDS)
    setDeparting(NO_IDS)
    setStatus(previewResetMessage(audit.score))
  }, [audit])

  useEffect(() => {
    const target = focusTarget.current
    if (target === null || dialog !== null) return
    focusTarget.current = null
    if (target.kind === 'overlay') {
      const button = Array.from(document.querySelectorAll<HTMLElement>('.haunting-overlay-button')).find(
        (element) => element.dataset.hauntingId === target.id,
      )
      if (button !== undefined) {
        button.focus()
        return
      }
    }
    document.getElementById('haunting-list')?.focus()
  }, [previewed, dialog])

  const rendered = placed
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => revealed.has(item.haunting.id) && (!previewed.has(item.haunting.id) || departing.has(item.haunting.id)))
  const interactive = rendered.filter(({ item }) => !previewed.has(item.haunting.id))
  // The whole time the overlay is open (from the click on the toggle, before any reveal) the painting ghost holds still.
  useHoldGhostsStill(open || rendered.length > 0)
  const tipItem = interactive.find(({ item }) => item.haunting.id === tipId)
  const tipRect =
    tipItem === undefined || scale === null
      ? null
      : hitRect(tipItem.item.box, scale.scaleFactor, { width: scale.scaledWidth, height: scale.scaledHeight })
  const imageSize = scale === null ? undefined : { width: scale.scaledWidth, height: scale.scaledHeight }

  return (
    <>
      <HauntingListSkipLink />
      <div className="lens-bar">
        <LensNav basePath={basePath} current="spirit" />
      </div>
      <div className="spirit-toolbar">
        {hauntingCount > 0 ? (
          <button type="button" className="button button-primary" aria-pressed={open} onClick={() => setOpen((previous) => !previous)}>
            <EyeIcon open={open} />
            Open Spirit Sight
          </button>
        ) : null}
        <p className="status-line" role="status" data-reserved={open || status !== '' ? 'true' : undefined}>
          {status}
        </p>
        {/* With no hauntings there is nothing to reveal, so the way to the next audit is the primary action. */}
        <Link to="/" className={hauntingCount > 0 ? 'button' : 'button button-primary'}>
          Audit another site
        </Link>
      </div>
      {hauntingCount > 0 ? <OverlayLegend /> : null}
      <div className="spirit-layout">
        <HauntingSidebar
          audit={shown}
          labels={labels}
          onOpen={openDialog}
          onActiveChange={setActiveId}
          preview={previewing ? { auditedScore: audit.score, audited: audit.hauntings, takenOut: previewed, onReset: resetPreview } : undefined}
        />
        <div className="stage-frame" ref={frameRef}>
          <div className="spirit-stage" style={imageSize}>
            <img
              ref={imgRef}
              src={screenshotEndpoint(source)}
              alt="Audited page screenshot"
              style={imageSize}
              onLoad={readNaturalSize}
              onError={() => setImageFailed(true)}
            />
            {scale !== null ? (
              <>
                {/* The haunted look (dimmed, desaturated) grows down with the wave and stays while open. */}
                <div className="haunted-veil" ref={veilRef} aria-hidden="true" style={{ backdropFilter: HAUNTED_FILTER, WebkitBackdropFilter: HAUNTED_FILTER }} />
                {/* The fog sits under the overlays, so they glow on top of it. */}
                <canvas
                  id="spirit-sight"
                  ref={canvasRef}
                  aria-hidden="true"
                  width={Math.round(scale.scaledWidth)}
                  height={Math.round(scale.scaledHeight)}
                  style={{ opacity: open ? 1 : 0 }}
                />
                {rendered.length > 0 ? (
                  <svg
                    className="haunting-overlay"
                    aria-hidden="true"
                    focusable="false"
                    width={scale.scaledWidth}
                    height={scale.scaledHeight}
                    viewBox={`0 0 ${scale.pngWidth} ${scale.pngHeight}`}
                  >
                    <OverlayDefs />
                    {rendered.map(({ item }) => (
                      <HauntingOverlay
                        key={item.haunting.id}
                        haunting={item.haunting}
                        box={item.box}
                        reducedMotion={reducedMotion}
                        fogOpacity={fogOpacityForStyle(audit.raw.textNodeStyles[String(item.haunting.nodeIds[0])])}
                        escapable={item.haunting.nodeIds.some((id) => escapable.has(String(id)))}
                        active={activeId === item.haunting.id}
                        fadingOut={closing}
                        takesForm={previewed.has(item.haunting.id)}
                      />
                    ))}
                  </svg>
                ) : null}
                {interactive.length > 0 ? (
                  <div className="overlay-buttons">
                    {interactive.map(({ item, index }) => {
                      const rect = hitRect(item.box, scale.scaleFactor, { width: scale.scaledWidth, height: scale.scaledHeight })
                      const label = labels.get(item.haunting.id) ?? ''
                      const banner = item.haunting.type === 'SilentTongue'
                      return (
                        <button
                          key={item.haunting.id}
                          type="button"
                          className={`haunting-overlay-button ${closing ? 'overlay-leave' : 'overlay-enter'}${banner ? ' is-banner' : ''}`}
                          aria-label={label}
                          data-haunting-id={item.haunting.id}
                          style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height, zIndex: levels[index] }}
                          onClick={(event) => openDialog(item.haunting, event.currentTarget)}
                          onFocus={() => {
                            setActiveId(item.haunting.id)
                            setTipId(item.haunting.id)
                          }}
                          onBlur={() => {
                            setActiveId(null)
                            setTipId(null)
                          }}
                          onMouseEnter={() => {
                            setActiveId(item.haunting.id)
                            setTipId(item.haunting.id)
                          }}
                          onMouseLeave={() => {
                            setActiveId(null)
                            setTipId(null)
                          }}
                        >
                          {banner ? 'The spirits speak a garbled tongue' : null}
                        </button>
                      )
                    })}
                    {tipRect === null ? null : <OverlayTip text={labels.get(tipId ?? '') ?? ''} anchor={tipRect} bounds={{ width: scale.scaledWidth, height: scale.scaledHeight }} />}
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
          {imageFailed ? <p className="image-error">The screenshot could not be loaded.</p> : null}
        </div>
      </div>
      {dialog !== null ? (
        <HauntingDetailDialog
          haunting={dialog.haunting}
          elementLabel={elementTexts.get(dialog.haunting.id)?.element ?? ''}
          auditedUrl={audit.raw.auditedUrl}
          onClose={closeDialog}
          onPreviewFix={previewFix}
        />
      ) : null}
    </>
  )
}
