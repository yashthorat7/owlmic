import { clamp, damp, lerp, pointer } from './motion'

// Everything here is in the logo's own units.
export const OWL = { left: 29, top: 34, width: 417, bottom: 455 } as const
export const EYE_R = 60.5
export const EYES = {
  left: { x: 136.5, y: 222, glint: 20 },
  right: { x: 335, y: 222, glint: -19 },
} as const

export interface OwlPose {
  /** Where it looks, -1 to 1 on both axes. */
  x: number
  y: number
  /** 0 is wide open, 1 is asleep. */
  lid: number
  /** How far the brow lifts. */
  brow: number
  /** 0 is folded, 1 covers the eyes. */
  wings: number
}

/** An eye between two lids. Closed, it settles into a soft downward curve. */
export function eyePath(cx: number, cy: number, lid: number): string {
  const up = lerp((4 / 3) * EYE_R, -0.42 * EYE_R, lid)
  const down = lerp((4 / 3) * EYE_R, 0.84 * EYE_R, lid)
  const l = cx - EYE_R
  const r = cx + EYE_R
  return `M${l} ${cy}C${l} ${cy - up} ${r} ${cy - up} ${r} ${cy}C${r} ${cy + down} ${l} ${cy + down} ${l} ${cy}Z`
}

export function glintAt(side: 'left' | 'right', pose: OwlPose) {
  const eye = EYES[side]
  return {
    x: eye.x + eye.glint * (1 - Math.abs(pose.x) * 0.7) + pose.x * 27,
    y: eye.y - 20 * (1 - Math.abs(pose.y) * 0.6) + pose.y * 25,
    r: 12.5 * clamp(1 - pose.lid * 1.7),
  }
}

export type OwlRig = (pose: OwlPose) => void

/** Finds the moving parts of a drawn owl once, then poses it cheaply. */
export function rigOwl(root: SVGGElement): OwlRig {
  const part = (name: string) =>
    root.querySelector<SVGElement>(`[data-part="${name}"]`)!
  const face = part('face')
  const brow = part('brow')
  const beak = part('beak')
  const wings = [part('wing-left'), part('wing-right')]
  const sides = (['left', 'right'] as const).map((side) => ({
    side,
    eye: part(`eye-${side}`),
    glint: part(`glint-${side}`),
  }))
  let lid = -1

  return (pose) => {
    face.setAttribute(
      'transform',
      `translate(${(pose.x * 5).toFixed(2)} ${(pose.y * 4).toFixed(2)})`,
    )
    beak.setAttribute(
      'transform',
      `translate(${(pose.x * 8).toFixed(2)} ${(pose.y * 6).toFixed(2)})`,
    )
    brow.setAttribute(
      'transform',
      `translate(${(pose.x * 4).toFixed(2)} ${(pose.y * 3 - pose.brow).toFixed(2)})`,
    )
    for (const { side, eye, glint } of sides) {
      if (pose.lid !== lid) {
        eye.setAttribute('d', eyePath(EYES[side].x, EYES[side].y, pose.lid))
      }
      const g = glintAt(side, pose)
      glint.setAttribute('cx', g.x.toFixed(2))
      glint.setAttribute('cy', g.y.toFixed(2))
      glint.setAttribute('r', g.r.toFixed(2))
    }
    lid = pose.lid
    // Each wing swings up from its own middle to the middle of the eye.
    wings.forEach((wing, i) => {
      const side = i ? -1 : 1
      const from = i ? 399 : 72
      const to = i ? 341 : 130
      const w = pose.wings
      const x = lerp(from, to, w)
      const y = lerp(359, 238, w) - Math.sin(w * Math.PI) * 14
      wing.setAttribute(
        'transform',
        `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(w * 21 * side).toFixed(2)}) scale(${(1 + w * 0.52).toFixed(3)} ${(1 + w * 0.2).toFixed(3)}) translate(${-from} -359)`,
      )
    })
  }
}

export interface OwlMind {
  pose: OwlPose
  think: (
    now: number,
    dt: number,
    goal?: { x: number; y: number } | null,
    mood?: { lid?: number; brow?: number },
  ) => OwlPose
  blink: () => void
}

/** Blinks, glances and settles by itself. Each seed has its own rhythm. */
export function createMind(seed: number): OwlMind {
  let n = seed * 9301 + 49297
  const random = () => {
    n = (n * 9301 + 49297) % 233280
    return n / 233280
  }
  const pose: OwlPose = { x: 0, y: 0, lid: 0, brow: 0, wings: 0 }
  let rest = 0
  let blinkStart = -1
  let nextBlink = -1
  let nextGlance = 0
  let glance = { x: 0, y: 0 }
  let asked = false

  return {
    pose,
    blink: () => {
      asked = true
    },
    think: (now, dt, goal, mood = {}) => {
      if (nextBlink < 0) nextBlink = now + 1.5 + random() * 3
      if (asked || now > nextBlink) {
        asked = false
        blinkStart = now
        // Now and then it blinks twice, the way real eyes do.
        nextBlink = now + (random() < 0.22 ? 0.32 : 2.2 + random() * 4.2)
      }
      if (now > nextGlance) {
        glance = { x: (random() - 0.5) * 1.5, y: (random() - 0.45) * 0.9 }
        nextGlance = now + 1.1 + random() * 2.4
      }
      const to = goal ?? glance
      pose.x = damp(pose.x, clamp(to.x, -1, 1), goal ? 11 : 16, dt)
      pose.y = damp(pose.y, clamp(to.y, -1, 1), goal ? 11 : 16, dt)
      pose.brow = damp(pose.brow, mood.brow ?? 0, 9, dt)
      rest = damp(rest, mood.lid ?? 0, 7, dt)
      const since = now - blinkStart
      const shut =
        blinkStart < 0 || since > 0.24
          ? 0
          : since < 0.08
            ? since / 0.08
            : 1 - (since - 0.08) / 0.16
      pose.lid = clamp(Math.max(rest, shut))
      return pose
    },
  }
}

/** Points a gaze at the visitor's cursor, or nowhere once it has been still. */
export function gazeAtPointer(
  now: number,
  x: number,
  y: number,
  reach: number,
): { x: number; y: number } | null {
  if (now - pointer.at > 5) return null
  return { x: (pointer.x - x) / reach, y: (pointer.y - y) / reach }
}
