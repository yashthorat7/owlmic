import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react'

export const clamp = (v: number, lo = 0, hi = 1) =>
  Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** How far p has travelled between two points, from 0 to 1. */
export const span = (p: number, from: number, to: number) =>
  clamp((p - from) / (to - from))
export const easeOut = (t: number) => 1 - (1 - t) ** 3
export const easeInOut = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
/** Moves towards a target at the same speed on 60 Hz and 120 Hz screens. */
export const damp = (from: number, to: number, rate: number, dt: number) =>
  lerp(to, from, Math.exp(-rate * dt))

type Frame = (now: number, dt: number) => void

// One loop for the whole page, so everything on screen moves in step.
const frames = new Set<Frame>()
let raf = 0
let last = 0

function loop(ms: number) {
  const dt = clamp((ms - last) / 1000, 0, 0.05)
  last = ms
  for (const frame of frames) frame(ms / 1000, dt)
  raf = frames.size > 0 ? requestAnimationFrame(loop) : 0
}

export function onFrame(frame: Frame): () => void {
  frames.add(frame)
  if (!raf) {
    last = performance.now()
    raf = requestAnimationFrame(loop)
  }
  return () => {
    frames.delete(frame)
  }
}

/** Where the visitor last pointed or touched. */
export const pointer = { x: 0, y: 0, at: -Infinity }

if (typeof window !== 'undefined') {
  const track = (e: PointerEvent) => {
    pointer.x = e.clientX
    pointer.y = e.clientY
    pointer.at = performance.now() / 1000
  }
  window.addEventListener('pointermove', track, { passive: true })
  window.addEventListener('pointerdown', track, { passive: true })
}

const calm = '(prefers-reduced-motion: reduce)'

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(calm)
      query.addEventListener('change', notify)
      return () => query.removeEventListener('change', notify)
    },
    () => window.matchMedia(calm).matches,
    () => false,
  )
}

export interface SceneFrame {
  /** Scroll progress through the scene, eased, from 0 to 1. */
  p: number
  now: number
  dt: number
  w: number
  h: number
  still: boolean
}

/**
 * Draws a scene while it is on screen. The page keeps the browser's own
 * scrolling; only the drawing eases towards the scroll position, which is what
 * keeps a stepped mouse wheel from looking stepped.
 *
 * With reduced motion the scene is drawn once, at the moment that explains it.
 */
export function useScene(
  track: RefObject<HTMLElement | null>,
  draw: (frame: SceneFrame) => void,
  stillAt: number,
) {
  const still = useReducedMotion()
  const latest = useRef(draw)

  useEffect(() => {
    latest.current = draw
  })

  useEffect(() => {
    const el = track.current
    const stage = el?.firstElementChild as HTMLElement | null | undefined
    if (!el || !stage) return

    if (still) {
      const paint = () =>
        latest.current({
          p: stillAt,
          now: 0,
          dt: 0,
          w: stage.clientWidth,
          h: stage.clientHeight,
          still: true,
        })
      paint()
      window.addEventListener('resize', paint)
      return () => window.removeEventListener('resize', paint)
    }

    let p = -1
    let stop: (() => void) | null = null
    const frame: Frame = (now, dt) => {
      const rect = el.getBoundingClientRect()
      const h = stage.clientHeight
      const room = rect.height - h
      const goal =
        room > 1
          ? clamp(-rect.top / room)
          : span(-rect.top, -window.innerHeight, rect.height)
      p = p < 0 ? goal : damp(p, goal, 11, dt)
      if (Math.abs(p - goal) < 0.0002) p = goal
      latest.current({ p, now, dt, w: stage.clientWidth, h, still: false })
    }
    // The first frame comes before the page shows, or the owl would flash in
    // the corner until the loop starts.
    const { top, bottom } = el.getBoundingClientRect()
    if (top < window.innerHeight && bottom > 0)
      frame(performance.now() / 1000, 0)

    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !stop) stop = onFrame(frame)
        if (!entry.isIntersecting && stop) {
          stop()
          stop = null
        }
      },
      { rootMargin: '15% 0px' },
    )
    watcher.observe(el)
    return () => {
      watcher.disconnect()
      stop?.()
    }
  }, [track, still, stillAt])
}
