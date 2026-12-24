import { useRef } from 'react'
import {
  easeInOut,
  easeOut,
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

/** The owl covers its eyes, then the sun comes up and turns the page white. */
export function DawnScene() {
  const track = useRef<HTMLElement>(null)
  const sun = useRef<SVGCircleElement>(null)
  const owl = useRef<SVGGElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const bird = useRef<{ rig: OwlRig; mind: OwlMind } | null>(null)

  const draw = ({ p, now, dt, w, h, still }: SceneFrame) => {
    if (!sun.current || !owl.current || !text.current) return
    bird.current ??= { rig: rigOwl(owl.current), mind: createMind(77) }
    const wide = w >= 900
    const size = wide
      ? Math.min(w * 0.34, h * 0.6)
      : Math.min(w * 0.62, h * 0.32)
    const s = size / 417
    const x = wide ? w * 0.25 : w * 0.5
    const y = wide ? h * 0.52 : h * 0.72

    const cover = still
      ? 1
      : easeInOut(span(p, 0.1, 0.32)) * (1 - easeInOut(span(p, 0.62, 0.78)))
    const pose = bird.current.mind.think(
      now,
      dt,
      p > 0.72 ? { x: 0.7, y: 0.3 } : gazeAtPointer(now, x, y, 560),
      { lid: cover > 0.5 ? 1 : 0, brow: p > 0.72 ? 10 : 0 },
    )
    bird.current.rig({ ...pose, wings: cover })
    const breath = 1 + Math.sin(now * 1.4) * 0.007
    owl.current.setAttribute(
      'transform',
      `translate(${x.toFixed(1)} ${(y + 210 * s).toFixed(1)}) scale(${s.toFixed(4)} ${(s * breath).toFixed(4)}) translate(-237.5 -455)`,
    )

    // A small sun clears the horizon first, then fills the morning.
    const rise = still ? 0 : easeOut(span(p, 0.6, 0.76))
    const fill = still ? 0 : easeInOut(span(p, 0.72, 0.97))
    const small = Math.min(w, h) * 0.2
    const cx = wide ? w * 0.62 : w * 0.5
    const cy = lerp(h + small, h * 0.8, rise)
    sun.current.setAttribute('cx', cx.toFixed(1))
    sun.current.setAttribute('cy', cy.toFixed(1))
    sun.current.setAttribute(
      'r',
      lerp(
        small * Math.min(1, rise * 4),
        Math.hypot(w, h) * 1.05,
        fill,
      ).toFixed(1),
    )
  }

  useScene(track, draw, 0.5)

  return (
    <section ref={track} className="lp-track lp-dawn" aria-labelledby="lp-dawn">
      <div className="lp-stage">
        <svg className="lp-sun" aria-hidden="true">
          <circle ref={sun} />
        </svg>
        <svg className="lp-dawn-owl" aria-hidden="true">
          <Owl ref={owl} />
        </svg>
        <div ref={text} className="lp-dawn-copy">
          <h2 id="lp-dawn" className="lp-heading">
            Nobody else is watching or listening.
          </h2>
          <p className="lp-body">
            There’s no account and no cloud. Your voice and picture go straight
            from your phone to your PC, encrypted over Wi-Fi, and nothing is
            recorded. The camera and mic stay off until you turn them on.
          </p>
        </div>
      </div>
    </section>
  )
}
