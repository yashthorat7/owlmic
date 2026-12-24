import { useRef, type RefObject } from 'react'
import {
  clamp,
  damp,
  easeInOut,
  lerp,
  span,
  useScene,
  type SceneFrame,
} from './motion'
import { Owl } from './Owl'
import {
  createMind,
  gazeAtPointer,
  rigOwl,
  type OwlMind,
  type OwlRig,
} from './owlRig'

const SHELL_BASE =
  'M-14 262L42 222L98 270L152 220L208 268L264 218L320 270L374 222L432 268L489 262C489 398 384 476 237.5 476C91 476-14 398-14 262Z'
const SHELL_TOP =
  'M-14 262L42 222L98 270L152 220L208 268L264 218L320 270L374 222L432 268L489 262C489 74 366-96 237.5-96C109-96-14 74-14 262Z'

/**
 * The owl on its wire, as old as the release being read. It gets younger on
 * the way down the page and ends up back in its egg.
 */
export function GrowingUp({
  track,
  releases,
}: {
  track: RefObject<HTMLElement | null>
  releases: RefObject<Array<HTMLElement | null>>
}) {
  const owl = useRef<SVGGElement>(null)
  const inner = useRef<SVGGElement>(null)
  const base = useRef<SVGPathElement>(null)
  const top = useRef<SVGPathElement>(null)
  const wire = useRef<SVGPathElement>(null)
  const bird = useRef<{ rig: OwlRig; mind: OwlMind } | null>(null)
  const age = useRef(-1)
  const last = useRef(0)
  const hopped = useRef(-9)

  const draw = ({ now, dt, w, h, still }: SceneFrame) => {
    if (!inner.current || !wire.current) return
    bird.current ??= { rig: rigOwl(inner.current), mind: createMind(121) }
    const wide = window.innerWidth >= 900
    const items = releases.current.filter((el) => el !== null)
    const final = items.length

    // Which release sits at reading height, with fractions in between.
    const line = window.innerHeight * (wide ? 0.42 : 0.62)
    let goal = 0
    if (!still) {
      items.forEach((el, i) => {
        const box = el.getBoundingClientRect()
        if (box.top <= line) goal = i + clamp((line - box.top) / box.height)
      })
    }
    age.current =
      age.current < 0 ? goal : damp(age.current, goal, still ? 1e3 : 7, dt)
    const a = age.current

    const step = Math.round(a)
    if (step !== last.current) {
      last.current = step
      if (a < final - 0.8) hopped.current = now
    }

    const grown = 1 - easeInOut(span(a, 0, final - 0.7))
    const nest = easeInOut(span(a, final - 0.95, final - 0.55))
    const close = easeInOut(span(a, final - 0.5, final - 0.1))
    const full = Math.min(w * 0.72, h * (wide ? 0.56 : 0.62)) / 421
    const s = full * lerp(0.4, 1, grown)

    const hop = still ? 1 : clamp((now - hopped.current) / 0.4)
    const landed = now - hopped.current - 0.4
    const dip =
      landed > 0 && !still
        ? Math.exp(-4 * landed) * Math.sin(landed * 15) * 13
        : 0
    const x = w * 0.5
    const feet = h * (wide ? 0.78 : 0.9) + dip
    wire.current.setAttribute(
      'd',
      `M-40 ${(feet - dip - 14).toFixed(1)}Q${x.toFixed(1)} ${(feet + dip + 14).toFixed(1)} ${(w + 40).toFixed(1)} ${(feet - dip - 14).toFixed(1)}`,
    )

    const box = owl.current!.ownerSVGElement!.getBoundingClientRect()
    const reading = wide ? { x: 0.8, y: 0.15 } : { x: 0, y: 0.9 }
    const pose = bird.current.mind.think(
      now,
      dt,
      gazeAtPointer(now, box.left + x, box.top + feet - 210 * s, 520) ??
        (Math.sin(now * 0.7) > -0.3 ? reading : null),
      { lid: nest * 0.55, brow: lerp(8, 0, grown) },
    )
    bird.current.rig(pose)

    const lift = 4 * hop * (1 - hop) * 44
    const breath = 1 + Math.sin(now * lerp(2.4, 1.4, grown)) * 0.009
    // Every few seconds something moves inside the egg.
    const beat = now % 4.2
    const wobble =
      close > 0.98 && beat < 1.1 ? Math.sin(beat * 23) * (1.1 - beat) * 3.4 : 0
    owl.current!.setAttribute(
      'transform',
      `translate(${x.toFixed(1)} ${(feet - lift).toFixed(1)}) rotate(${wobble.toFixed(2)}) scale(${s.toFixed(4)}) translate(-237.5 ${(-lerp(449, 472, nest)).toFixed(1)})`,
    )
    // Chicks are wider for their height, and their ear tufts are still short.
    inner.current.setAttribute(
      'transform',
      `translate(237.5 455) scale(${lerp(lerp(1.06, 1, grown), 0.94, nest).toFixed(4)} ${(breath * lerp(lerp(0.93, 1, grown), 0.88, nest)).toFixed(4)}) translate(-237.5 -455)`,
    )
    base.current!.setAttribute(
      'transform',
      `translate(237.5 476) scale(${nest.toFixed(3)}) translate(-237.5 -476)`,
    )
    top.current!.style.opacity = close > 0.01 ? '1' : '0'
    top.current!.setAttribute(
      'transform',
      `translate(${lerp(120, 0, close).toFixed(1)} ${lerp(-900, 0, close).toFixed(1)}) rotate(${lerp(34, 0, close).toFixed(1)} 237 100)`,
    )
  }

  useScene(track, draw, 0)

  return (
    <svg className="ver-owl" aria-hidden="true">
      <path ref={wire} className="lp-wire-line" />
      <g ref={owl}>
        <Owl ref={inner} />
        <path ref={base} className="ver-shell" d={SHELL_BASE} />
        <path ref={top} className="ver-shell" d={SHELL_TOP} />
      </g>
    </svg>
  )
}
