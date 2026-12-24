import cameraIcon from '@shared/assets/icons/camera.svg?raw'
import copy from '@shared/design/copy.json'
import { useRef, useState } from 'react'
import { SharedIcon } from '../components/SharedIcon'
import type { PlatformAsset } from '../data/releases'
import { Owl } from './Owl'
import {
  clamp,
  easeInOut,
  easeOut,
  lerp,
  span,
  useScene,
  type SceneFrame,
} from './motion'
import {
  createMind,
  EYE_R,
  EYES,
  gazeAtPointer,
  OWL,
  rigOwl,
  type OwlMind,
  type OwlRig,
} from './owlRig'
import { createWebcam } from './webcam'

interface EyeSceneProps {
  onOpenDownload: (platform?: PlatformAsset['id']) => void
  onWatch: () => void
}

const FAMILY = [
  { name: 'Grandma', glasses: true },
  { name: 'Mum', glasses: false },
  { name: 'Sam', glasses: false },
]

function visitorPlatform(): { id?: PlatformAsset['id']; label: string } {
  const ua = navigator.userAgent
  if (/Android/i.test(ua))
    return { id: 'android', label: 'Get the Android app' }
  if (/Windows/i.test(ua))
    return { id: 'windows', label: 'Download for Windows' }
  if (/Linux|X11/i.test(ua)) return { id: 'linux', label: 'Download for Linux' }
  return { label: 'Download Owlmic' }
}

/** The owl wakes up, the page falls into its eye, and a call opens there. */
export function EyeScene({ onOpenDownload, onWatch }: EyeSceneProps) {
  const track = useRef<HTMLElement>(null)
  const layer = useRef<SVGSVGElement>(null)
  const owl = useRef<SVGGElement>(null)
  const hero = useRef<HTMLDivElement>(null)
  const story = useRef<HTMLDivElement>(null)
  const call = useRef<HTMLDivElement>(null)
  const flash = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const family = useRef<Array<SVGGElement | null>>([])
  const kit = useRef<{
    rig: OwlRig
    mind: OwlMind
    paint: ReturnType<typeof createWebcam>
    others: Array<{ rig: OwlRig; mind: OwlMind }>
    self: OwlMind
    born: number
  } | null>(null)
  const [platform] = useState(visitorPlatform)
  const [good, setGood] = useState(false)

  const draw = ({ p, now, dt, w, h: stageHeight, still }: SceneFrame) => {
    // Without motion the two halves of this scene sit one above the other.
    const h = still ? window.innerHeight : stageHeight
    if (!owl.current || !call.current || !canvas.current) return
    kit.current ??= {
      rig: rigOwl(owl.current),
      mind: createMind(3),
      self: createMind(11),
      paint: createWebcam(canvas.current),
      others: family.current.map((g, i) => ({
        rig: rigOwl(g!),
        mind: createMind(20 + i * 7),
      })),
      born: now,
    }
    const k = kit.current
    const age = still ? 9 : now - k.born
    const wide = w >= 900

    // The call window's resting place decides where the eye has to end up.
    const box = call.current
    const place = box.getBoundingClientRect()
    const frame = layer.current!.getBoundingClientRect()
    const cx = place.left - frame.left + place.width / 2
    const cy = place.top - frame.top + place.height / 2

    // Falling into the eye.
    const zoom = still ? 0 : easeInOut(span(p, 0.015, 0.3))
    if (zoom < 1) {
      const size = wide ? Math.min(w * 0.6, h * 1.08) : Math.min(w * 1.24, 620)
      const s0 = size / OWL.width
      const eye = EYES.left
      const startX = (wide ? w * 0.69 : w * 0.5) + (eye.x - 237.5) * s0
      const rise = (1 - easeOut(clamp((age - 0.15) / 1.5))) * h * 0.62
      // It peeks from the bottom edge, below the headline on wide screens and
      // below the buttons on phones.
      const words = hero.current!
      const title = words.firstElementChild as HTMLElement
      const above = words.offsetTop + (wide ? title : words).offsetHeight + 26
      const perch = Math.max(h * (wide ? 0.845 : 0.82), above + 188 * s0)
      const startY = perch + rise
      const far = Math.max(
        Math.hypot(cx, cy),
        Math.hypot(w - cx, cy),
        Math.hypot(cx, h - cy),
        Math.hypot(w - cx, h - cy),
      )
      const s1 = (far / EYE_R) * 1.1
      const s = s0 * (s1 / s0) ** zoom
      const travel = easeOut(clamp(zoom * 1.35))
      const ex = lerp(startX, cx, travel)
      const ey = lerp(startY, cy, travel)
      const gaze = gazeAtPointer(now, startX + 99 * s0, startY, 620)
      const asleep = age < 1.25
      const pose = k.mind.think(
        now,
        dt,
        // It wakes, looks at the headline, then finds the visitor.
        age < 2.3 ? { x: -0.75, y: -0.8 } : gaze,
        { lid: asleep ? 1 : 0, brow: asleep ? -9 : age < 1.9 ? 11 : 0 },
      )
      const held = 1 - clamp(zoom * 4)
      const shown = {
        ...pose,
        x: pose.x * held,
        y: pose.y * held,
        lid: pose.lid * held,
      }
      k.rig(shown)
      if (zoom > 0) {
        // The glint slides to the middle of the eye, where the call will open.
        const glint = glintParts(owl.current)
        const t = easeInOut(clamp(zoom * 1.25))
        glint.setAttribute('cx', lerp(eye.x + eye.glint, eye.x, t).toFixed(2))
        glint.setAttribute('cy', lerp(eye.y - 20, eye.y, t).toFixed(2))
        glint.setAttribute(
          'r',
          lerp(12.5, Math.min(12.5, (box.offsetHeight * 0.46) / s1), t).toFixed(
            3,
          ),
        )
      }
      const breath = 1 + Math.sin(now * 1.5) * 0.006 * held
      owl.current.setAttribute(
        'transform',
        `translate(${(ex - eye.x * s).toFixed(2)} ${(ey - eye.y * s * breath).toFixed(2)}) scale(${s.toFixed(4)} ${(s * breath).toFixed(4)})`,
      )
    }

    // The reflection in the eye opens into the call.
    const open = still ? 1 : easeInOut(span(p, 0.3, 0.42))
    const from = Math.min(
      box.offsetHeight * 0.46,
      ((Math.hypot(w, h) * 1.1) / EYE_R) * 12.5,
    )
    const insetY = lerp(box.offsetHeight / 2 - from, 0, open)
    const insetX = lerp(box.offsetWidth / 2 - from, 0, open)
    box.style.visibility = zoom >= 1 || still ? 'visible' : 'hidden'
    box.style.clipPath =
      open < 1
        ? `inset(${insetY.toFixed(1)}px ${insetX.toFixed(1)}px round ${lerp(from, 18, open).toFixed(1)}px)`
        : 'none'
    flash.current!.style.opacity = String(1 - span(open, 0.15, 0.85))
    layer.current!.style.visibility =
      !still && open > 0.02 ? 'hidden' : 'visible'

    const leave = still ? 0 : easeInOut(span(p, 0.03, 0.13))
    hero.current!.style.opacity = String(1 - leave)
    hero.current!.style.transform = `translate3d(0, ${(-leave * h * 0.12).toFixed(1)}px, 0)`
    hero.current!.style.visibility = leave >= 1 ? 'hidden' : 'visible'

    const arrive = still ? 1 : easeOut(span(p, 0.36, 0.46))
    story.current!.style.opacity = String(arrive)
    story.current!.style.transform = `translate3d(0, ${((1 - arrive) * 36).toFixed(1)}px, 0)`

    if (open > 0) {
      const quality = still ? 1 : span(p, 0.52, 0.78)
      const clear = quality > 0.9
      if (clear !== good) setGood(clear)
      const selfGaze = gazeAtPointer(
        now,
        place.left + place.width * 0.35,
        place.top + place.height * 0.5,
        520,
      )
      k.paint(now, quality, k.self.think(now, dt, selfGaze))
      k.others.forEach((other, i) => {
        // They lean in and squint at a bad picture, then light up.
        const seen = clear && now > 0 ? 1 : 0
        const pose = other.mind.think(
          now,
          dt,
          { x: -0.85, y: (1 - i) * 0.45 },
          { lid: seen || still ? 0 : 0.5, brow: seen ? 13 : -7 },
        )
        other.rig(pose)
      })
    }
  }

  useScene(track, draw, 1)

  return (
    <section ref={track} className="lp-track lp-eye" aria-labelledby="lp-title">
      <div className="lp-stage">
        <svg ref={layer} className="lp-owl-layer" aria-hidden="true">
          <Owl ref={owl} />
        </svg>

        <div ref={hero} className="lp-hero">
          <h1 id="lp-title" className="lp-display">
            Your phone is your PC’s mic, camera and speaker.
          </h1>
          <p className="lp-lead">
            Owlmic is a free app for Android, Windows and Linux. Connect over
            Wi-Fi or a cable, and your phone does the rest.
          </p>
          <div className="lp-actions">
            <button
              type="button"
              className="lp-button"
              onClick={() => onOpenDownload(platform.id)}
            >
              {platform.label}
            </button>
            <button type="button" className="lp-link" onClick={onWatch}>
              Watch the video
            </button>
          </div>
        </div>

        <div className="lp-camera">
          <div ref={story} className="lp-camera-copy">
            <h2 className="lp-heading">Grandma can finally see your face.</h2>
            <p className="lp-body">
              Your phone’s camera is probably much better than the one in your
              laptop. Owlmic puts it on your PC in 1080p at 60 frames a second.
              Pick Owlmic Cam in Zoom, Meet, Teams, Discord or OBS, like any
              other webcam.
            </p>
          </div>

          <div ref={call} className="lp-call">
            <div className="lp-call-you">
              <canvas
                ref={canvas}
                role="img"
                aria-label="Your picture in a video call, going from blocky to sharp"
              />
              <span className="lp-call-name">You</span>
            </div>
            <div className="lp-call-family">
              {FAMILY.map((person, i) => (
                <div key={person.name} className="lp-call-tile">
                  <svg viewBox="-10 -6 495 440" aria-hidden="true">
                    <Owl
                      ref={(g) => {
                        family.current[i] = g
                      }}
                      glasses={person.glasses}
                    />
                  </svg>
                  <span className="lp-call-name">{person.name}</span>
                </div>
              ))}
            </div>
            <div className="lp-call-bar">
              <SharedIcon src={cameraIcon} size={20} />
              <span key={String(good)} className="lp-swap">
                {good ? copy.names.camDevice : 'Built-in webcam'}
              </span>
            </div>
            <div ref={flash} className="lp-call-flash" />
          </div>
        </div>
      </div>
    </section>
  )
}

function glintParts(root: SVGGElement) {
  return root.querySelector<SVGElement>('[data-part="glint-left"]')!
}
