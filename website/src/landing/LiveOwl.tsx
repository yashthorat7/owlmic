import { useEffect, useRef } from 'react'
import { damp, useScene, type SceneFrame } from './motion'
import { Owl } from './Owl'
import {
  createMind,
  gazeAtPointer,
  rigOwl,
  type OwlMind,
  type OwlRig,
} from './owlRig'

export interface OwlMood {
  /** Leave out to let it follow the cursor. */
  look?: { x: number; y: number }
  lid?: number
  brow?: number
  wings?: number
}

interface LiveOwlProps {
  seed: number
  className?: string
  mood?: OwlMood
  glasses?: boolean
  headphones?: boolean
}

/** An owl that blinks, breathes and looks around by itself. */
export function LiveOwl({
  seed,
  className = '',
  mood = {},
  glasses,
  headphones,
}: LiveOwlProps) {
  const track = useRef<HTMLDivElement>(null)
  const owl = useRef<SVGGElement>(null)
  const bird = useRef<{ rig: OwlRig; mind: OwlMind } | null>(null)
  const wings = useRef(0)
  const latest = useRef(mood)

  useEffect(() => {
    latest.current = mood
  })

  const draw = ({ now, dt, still }: SceneFrame) => {
    if (!owl.current) return
    bird.current ??= { rig: rigOwl(owl.current), mind: createMind(seed) }
    const { look, ...rest } = latest.current
    const box = track.current!.getBoundingClientRect()
    const gaze =
      look ??
      gazeAtPointer(
        now,
        box.left + box.width / 2,
        box.top + box.height / 2,
        480,
      )
    const pose = bird.current.mind.think(now, dt, gaze, rest)
    wings.current = still
      ? (rest.wings ?? 0)
      : damp(wings.current, rest.wings ?? 0, 9, dt)
    bird.current.rig({ ...pose, wings: wings.current })
    const breath = 1 + Math.sin(now * 1.5 + seed) * 0.008
    owl.current.setAttribute(
      'transform',
      `translate(0 455) scale(1 ${breath.toFixed(4)}) translate(0 -455)`,
    )
  }

  useScene(track, draw, 1)

  return (
    <div ref={track} className={`live-owl ${className}`} aria-hidden="true">
      <svg viewBox="20 24 435 432">
        <Owl ref={owl} glasses={glasses} headphones={headphones} />
      </svg>
    </div>
  )
}
