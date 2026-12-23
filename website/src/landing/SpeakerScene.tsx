import { useRef, useState } from 'react'
import { hoot } from './hoot'
import {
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

// Where each owl sits along the wire, and how big it is.
const WIDE = [
  { x: 0.1, size: 150 },
  { x: 0.265, size: 208 },
  { x: 0.42, size: 118 },
  { x: 0.645, size: 262 },
  { x: 0.875, size: 172 },
]
const NARROW = [
  { x: 0.05, size: 84 },
  { x: 0.295, size: 100 },
  { x: 0.495, size: 54 },
  { x: 0.74, size: 118 },
  { x: 1.005, size: 78 },
]
const AWAKE = 3

/** A row of owls nods off while one stays up, listening through the phone. */
export function SpeakerScene() {
  const track = useRef<HTMLElement>(null)
  const wire = useRef<SVGPathElement>(null)
  const rings = useRef<SVGGElement>(null)
  const owls = useRef<Array<SVGGElement | null>>([])
  const birds = useRef<Array<{ rig: OwlRig; mind: OwlMind }> | null>(null)
  const called = useRef(-9)
  const puff = useRef(0)
  const [hoots, setHoots] = useState(0)

  const draw = ({ p, now, dt, w, h, still }: SceneFrame) => {
    if (!wire.current || !rings.current) return
    birds.current ??= owls.current.map((g, i) => ({
      rig: rigOwl(g!),
      mind: createMind(50 + i * 13),
    }))
    const wide = w >= 900
    const seats = wide ? WIDE : NARROW
    const scale = wide
      ? Math.min(1.12, w / 1440, h / 860)
      : Math.min(1.3, w / 390)
    const y0 = h * (wide ? 0.835 : 0.86)
    const sag = h * 0.035
    const at = (x: number) =>
      y0 + sag * 4 * x * (1 - x) + Math.sin(now * 0.9 + x * 5) * 1.6
    wire.current.setAttribute(
      'd',
      `M-20 ${at(0).toFixed(1)}Q${w / 2} ${(2 * at(0.5) - (at(0) + at(1)) / 2).toFixed(1)} ${w + 20} ${at(1).toFixed(1)}`,
    )

    const since = now - called.current
    const calling = since < 1.5
    puff.current = damp(puff.current, calling ? 1 : 0, 12, dt)

    seats.forEach((seat, i) => {
      const bird = birds.current![i]
      const s = (seat.size * scale) / 417
      const x = seat.x * w
      const feet = at(seat.x)
      if (i === AWAKE) {
        const beat = still ? 0 : Math.abs(Math.sin(now * Math.PI * 1.45)) * 9
        const gaze = gazeAtPointer(now, x, feet - 200 * s, 560)
        const pose = bird.mind.think(
          now,
          dt,
          calling ? { x: 0, y: -0.5 } : gaze,
          {
            lid: calling ? 0.55 : 0,
            brow: calling ? 12 : 4,
          },
        )
        bird.rig(pose)
        const grow = 1 + puff.current * 0.045
        owls.current[i]!.setAttribute(
          'transform',
          `translate(${x.toFixed(1)} ${feet.toFixed(1)}) rotate(${(Math.sin(now * Math.PI * 1.45) * 1.1).toFixed(2)}) scale(${(s * grow).toFixed(4)} ${(s * grow * (1 - beat / 700)).toFixed(4)}) translate(-237.5 -449)`,
        )
        rings.current!.setAttribute(
          'transform',
          `translate(${x.toFixed(1)} ${(feet - 185 * s).toFixed(1)})`,
        )
        Array.from(rings.current!.children).forEach((ring, k) => {
          const life = span(since, k * 0.3, k * 0.3 + 1.5)
          ring.setAttribute('r', lerp(150 * s, 520 * s, life).toFixed(1))
          ;(ring as SVGElement).style.opacity = String(
            life > 0 && life < 1 ? (1 - life) * 0.55 : 0,
          )
        })
        return
      }
      const order = i > AWAKE ? i - 1 : i
      const sleep = still
        ? 1
        : easeInOut(span(p, 0.16 + order * 0.13, 0.34 + order * 0.13))
      const slow = Math.sin(now * (still ? 0 : 1.15) + i * 1.7)
      const pose = bird.mind.think(
        now,
        dt,
        sleep > 0.4 ? { x: 0, y: 0.5 } : null,
        { lid: sleep, brow: lerp(0, -3, sleep) },
      )
      bird.rig({ ...pose, lid: Math.max(sleep, pose.lid) })
      const breath = 1 + slow * lerp(0.006, 0.017, sleep)
      owls.current[i]!.setAttribute(
        'transform',
        `translate(${x.toFixed(1)} ${feet.toFixed(1)}) rotate(${(sleep * (i % 2 ? 4.5 : -4)).toFixed(2)}) scale(${s.toFixed(4)} ${(s * breath * lerp(1, 0.955, sleep)).toFixed(4)}) translate(-237.5 -449)`,
      )
    })
  }

  useScene(track, draw, 1)

  return (
    <section
      ref={track}
      className="lp-track lp-speaker"
      aria-labelledby="lp-speaker"
    >
      <div className="lp-stage">
        <div className="lp-speaker-copy">
          <h2 id="lp-speaker" className="lp-heading">
            Everyone else can stay asleep.
          </h2>
          <div>
            <p className="lp-body">
              Play your PC’s sound through your phone, or the earbuds connected
              to it. On Windows, the PC’s own speakers go quiet by themselves.
            </p>
            <div className="lp-hoot">
              <button
                type="button"
                className="lp-button lp-button--quiet"
                onClick={() => {
                  hoot()
                  called.current = performance.now() / 1000
                  setHoots((n) => n + 1)
                }}
              >
                Play a hoot
              </button>
              <span role="status">
                {hoots === 0
                  ? ''
                  : hoots < 4
                    ? 'Nobody woke up.'
                    : 'Still asleep. You can stop now.'}
              </span>
            </div>
          </div>
        </div>
        <svg className="lp-wire" aria-hidden="true">
          <g ref={rings} className="lp-rings">
            <circle />
            <circle />
            <circle />
          </g>
          <path ref={wire} className="lp-wire-line" />
          {WIDE.map((_, i) => (
            <Owl
              key={i}
              ref={(g) => {
                owls.current[i] = g
              }}
              headphones={i === AWAKE}
            />
          ))}
        </svg>
      </div>
    </section>
  )
}
