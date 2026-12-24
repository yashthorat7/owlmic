import { useRef, useState } from 'react'
import { CONTRIBUTORS } from '../data/credits'
import { clamp, pointer, useScene, type SceneFrame } from './motion'
import { Owl } from './Owl'
import {
  createMind,
  gazeAtPointer,
  rigOwl,
  type OwlMind,
  type OwlRig,
} from './owlRig'

interface Seat {
  x: number
  /** Which wire, counted from the front. */
  row: number
  size: number
}

interface Flock {
  seats: Seat[]
  /** Per wire: how many owls, the biggest one, and the room for names. */
  rows: Array<{ count: number; size: number; names: number }>
}

// How many owls fit on each wire, from the front one to the furthest.
const WIDE = [9, 12, 15, 18, 21]
const NARROW = [4, 5, 6, 7, 8, 8, 8, 8, 8]
const FREE = Math.min(CONTRIBUTORS.length, 60)
const INSET = 0.025

/** Seats everyone on as few wires as possible, nearest and biggest first. */
function settle(w: number, h: number, wide: boolean): Flock {
  const caps = wide ? WIDE : NARROW
  const total = FREE + 1
  let used = 1
  let room = caps[0]
  while (room < total) room += caps[used++]

  const flock: Flock = { seats: [], rows: [] }
  const biggest = wide ? 186 * Math.min(1.3, w / 1440, h / 760) : w * 0.27
  let left = total
  for (let row = 0; row < used; row++) {
    const count =
      row === used - 1 ? left : Math.round((caps[row] / room) * total)
    left -= count
    const slot = (w * (1 - 2 * INSET)) / count
    flock.rows.push({
      count,
      size: Math.min(biggest * 0.9 ** row, slot * 0.88),
      names: slot < (wide ? 120 : 84) ? 22 : 40,
    })
  }

  // The free seat closes the front wire, where it is easiest to see.
  let person = 0
  flock.rows.forEach(({ count, size }, row) => {
    for (let k = 0; k < count; k++) {
      const free = row === 0 && k === count - 1
      const i = free ? FREE : person++
      flock.seats[i] = {
        x: INSET + ((1 - 2 * INSET) * (k + 0.5)) / count,
        row,
        size: size * (free ? 0.9 : [0.94, 1, 0.8, 0.88, 0.78, 0.84][i % 6]),
      }
    }
  })
  return flock
}

const FALL = 0.5
const HOP = 0.46

interface Bird {
  rig: OwlRig
  mind: OwlMind
  lands: number
  hopped: number
}

/** How far a wire dips after something lands on it. */
const dip = (since: number, weight: number) =>
  since < 0 ? 0 : Math.exp(-3.6 * since) * Math.sin(since * 15) * weight * 0.11

/** Everyone who made Owlmic lands on a wire, next to one free seat. */
export function ParliamentScene({
  onPick,
}: {
  onPick: (index: number) => void
}) {
  const track = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const copy = useRef<HTMLDivElement>(null)
  const owls = useRef<Array<SVGGElement | null>>([])
  const names = useRef<Array<SVGTextElement | null>>([])
  const spots = useRef<Array<SVGRectElement | null>>([])
  const wires = useRef<Array<SVGPathElement | null>>([])
  const birds = useRef<Bird[] | null>(null)
  const flock = useRef<
    (Flock & { key: string; floor: number; height: number }) | null
  >(null)
  const greeted = useRef<number | null>(null)
  const [near, setNear] = useState<number | null>(null)

  const draw = ({ now, dt, w, still }: SceneFrame) => {
    if (owls.current.length <= FREE) return
    birds.current ??= owls.current.map((g, i) => ({
      rig: rigOwl(g!),
      mind: createMind(200 + i * 17),
      lands: now + 0.55 + i * Math.min(0.17, 1.9 / FREE),
      hopped: -9,
    }))
    if (greeted.current !== null) {
      const bird = birds.current[greeted.current]
      if (now > bird.lands && now - bird.hopped > 0.9) bird.hopped = now
      greeted.current = null
    }
    const wide = w >= 900
    const view = window.innerHeight
    const top = copy.current!.offsetTop + copy.current!.offsetHeight
    const key = `${w} ${view} ${top}`
    const moved = flock.current?.key !== key
    if (!flock.current || moved) {
      flock.current = { ...settle(w, view, wide), key, floor: 0, height: 0 }
      const tall = flock.current.rows.reduce(
        (sum, row, i) => sum + row.size + (i > 0 ? row.names : 0),
        top + (wide ? 48 : 40),
      )
      flock.current.floor =
        wide && flock.current.rows.length === 1
          ? Math.max(84, view * 0.17)
          : wide
            ? 96
            : 64
      flock.current.height = Math.max(
        tall + flock.current.floor,
        wide ? view : 0,
      )
      stage.current!.style.height = `${flock.current.height}px`
    }
    const { seats, rows, floor, height } = flock.current
    const levels: number[] = []
    rows.forEach((_, row) => {
      levels.push(
        row === 0
          ? height - floor
          : levels[row - 1] - rows[row - 1].size - rows[row].names,
      )
    })

    const restAt = (x: number, row: number) =>
      levels[row] + view * (wide ? 0.09 : 0.055) * x * (1 - x)
    const wireAt = (x: number, row: number) => {
      let y = restAt(x, row) + Math.sin(now + x * 5) * 1.4
      if (still) return y
      seats.forEach((seat, i) => {
        if (seat.row !== row || i === FREE) return
        const bird = birds.current![i]
        const reach =
          Math.max(0, 1 - Math.abs(x - seat.x) * rows[row].count * 0.46) ** 2
        y +=
          reach *
          (dip(now - bird.lands, seat.size) +
            dip(now - bird.hopped - HOP, seat.size * 0.6))
      })
      return y
    }

    wires.current.forEach((wire, row) => {
      if (!wire) return
      if (row >= levels.length) {
        wire.setAttribute('d', '')
        return
      }
      let d = ''
      for (let k = 0; k <= 40; k++) {
        const x = k / 40
        d += `${k ? 'L' : 'M'}${(x * w).toFixed(1)} ${wireAt(x, row).toFixed(1)}`
      }
      wire.setAttribute('d', d)
    })

    // When the cursor comes near the free seat, everyone looks at it.
    const freeX = seats[FREE].x * w
    const box = track.current!.getBoundingClientRect()
    const freeY = levels[seats[FREE].row]
    const interested =
      now - pointer.at < 4 &&
      Math.hypot(pointer.x - freeX, pointer.y - box.top - freeY + 80) < 190

    seats.forEach((seat, i) => {
      const bird = birds.current![i]
      const s = seat.size / 417
      const x = seat.x * w
      const feet = wireAt(seat.x, seat.row)
      const free = i === FREE
      const fall = still || free ? 1 : clamp((now - bird.lands + FALL) / FALL)
      const hop = still ? 1 : clamp((now - bird.hopped) / HOP)
      const lift =
        (1 - fall * fall) * Math.max(40, feet - seat.size - top) +
        4 * hop * (1 - hop) * seat.size * 0.33
      const squash = still
        ? 0
        : Math.max(
            0,
            Math.exp(-9 * Math.max(0, now - bird.lands)) *
              (now > bird.lands ? 0.16 : 0),
            Math.exp(-11 * Math.max(0, now - bird.hopped - HOP)) *
              (now > bird.hopped + HOP ? 0.12 : 0),
          )
      const middle = feet - 210 * s
      const gaze =
        interested && !free
          ? {
              x: clamp((freeX - x) / 260, -1, 1),
              y: clamp((freeY - feet) / 260, -1, 1),
            }
          : gazeAtPointer(now, x, box.top + middle, 420)
      const pose = bird.mind.think(now, dt, gaze, {
        brow: interested ? 9 : 0,
      })
      const flap =
        lift > 4 && !still ? 0.1 + Math.abs(Math.sin(now * 24)) * 0.13 : 0
      bird.rig({ ...pose, wings: flap })
      const breath = 1 + Math.sin(now * 1.3 + i * 1.9) * 0.008
      // They drop in from below the headline, never across it.
      if (!free) owls.current[i]!.style.opacity = String(clamp(fall * 3))
      owls.current[i]!.setAttribute(
        'transform',
        `translate(${x.toFixed(1)} ${(feet - lift).toFixed(1)}) scale(${(s * (1 + squash * 0.7)).toFixed(4)} ${(s * breath * (1 - squash)).toFixed(4)}) translate(-237.5 -449)`,
      )
      if (!moved) return

      const rest = restAt(seat.x, seat.row)
      const name = names.current[i]!
      name.setAttribute('x', x.toFixed(1))
      name.setAttribute(
        'y',
        (rest + (wide && seat.row === 0 ? 44 : 27)).toFixed(1),
      )
      // Names that would run into each other wait until their owl is met.
      name.classList.toggle('is-shy', rows[seat.row].names < 40)
      // The owl hops, but the place to point at stays still.
      const spot = spots.current[i]!
      spot.setAttribute('x', (x - seat.size / 2).toFixed(1))
      spot.setAttribute('y', (rest - seat.size).toFixed(1))
      spot.setAttribute('width', seat.size.toFixed(1))
      spot.setAttribute('height', seat.size.toFixed(1))
    })
  }

  useScene(track, draw, 1)

  return (
    <section ref={track} className="crew-hero">
      <div ref={stage} className="crew-stage">
        <div ref={copy} className="crew-copy">
          <h1 className="lp-heading">
            A group of owls is called a parliament. This one made Owlmic.
          </h1>
        </div>
        <svg className="crew-wires" aria-hidden="true">
          {NARROW.map((_, row) => (
            <path
              key={row}
              ref={(el) => {
                wires.current[row] = el
              }}
              className="lp-wire-line"
            />
          ))}
          {Array.from({ length: FREE + 1 }, (_, i) => (
            <g
              key={i}
              className={`crew-owl ${i === FREE ? 'crew-owl--free' : ''} ${near === i ? 'is-near' : ''}`}
              onPointerEnter={() => {
                setNear(i)
                greeted.current = i
              }}
              onPointerLeave={() => setNear(null)}
              onClick={() => onPick(i)}
            >
              <rect
                ref={(el) => {
                  spots.current[i] = el
                }}
              />
              <Owl
                ref={(g) => {
                  owls.current[i] = g
                }}
                glasses={CONTRIBUTORS[i]?.handle === 'aipd506'}
              />
              <text
                ref={(el) => {
                  names.current[i] = el
                }}
              >
                {i === FREE ? 'You?' : CONTRIBUTORS[i].short}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </section>
  )
}
