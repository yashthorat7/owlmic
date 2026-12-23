import { useRef, useState } from 'react'
import { damp, lerp, span, useScene, type SceneFrame } from './motion'

const TAU = Math.PI * 2

/** The loudness of someone talking: phrases, made of syllables, with breaths. */
function speech(t: number): number {
  const phrase = Math.min(
    1,
    Math.max(0, Math.sin(t * 0.83) + 0.62 + 0.3 * Math.sin(t * 0.31)),
  )
  const syllable =
    0.28 + 0.72 * Math.abs(Math.sin(t * 4.1 + Math.sin(t * 1.3) * 1.4))
  const grain = 0.72 + 0.28 * Math.sin(t * 19 + Math.sin(t * 7.3) * 2)
  return phrase * syllable * grain
}

const hash = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453
  return v - Math.floor(v)
}

/** Room noise is stripped away until only the voice is left. */
export function MicScene() {
  const track = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const slider = useRef<HTMLInputElement>(null)
  const value = useRef<HTMLOutputElement>(null)
  const noise = useRef(1)
  const [held, setHeld] = useState<number | null>(null)

  const draw = ({ p, now, dt, still }: SceneFrame) => {
    const el = canvas.current
    if (!el || !slider.current || !value.current) return
    const level = held ?? Math.round(span(p, 0.22, 0.72) * 10)
    if (held === null && slider.current.value !== String(level)) {
      slider.current.value = String(level)
      slider.current.style.setProperty('--at', `${level * 10}%`)
    }
    value.current.textContent = String(level)
    noise.current = still
      ? 0
      : damp(noise.current, (1 - level / 10) ** 1.3, 6, dt)

    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.round(el.clientWidth * ratio)
    const h = Math.round(el.clientHeight * ratio)
    if (el.width !== w || el.height !== h) {
      el.width = w
      el.height = h
    }
    const ctx = el.getContext('2d')!
    ctx.clearRect(0, 0, w, h)

    const pitch = (el.clientWidth < 700 ? 9 : 14) * ratio
    const bar = pitch * 0.46
    const count = Math.ceil(w / pitch) + 1
    const mid = h / 2
    const t = still ? 2.1 : now
    const loud = noise.current

    ctx.lineCap = 'round'
    ctx.lineWidth = bar
    if (loud > 0.01) {
      ctx.strokeStyle = '#55555e'
      ctx.beginPath()
      for (let i = 0; i < count; i++) {
        // A fan hums, keys clatter, and a car goes by.
        const tickAt = Math.floor(t * 15 + hash(i) * 7)
        const hum = 0.3 + 0.12 * Math.sin(t * TAU * 1.9 + i * 0.7)
        const hiss = hash(i * 3.1 + tickAt) * 0.42
        const keys = hash(tickAt * 1.7 + Math.floor(i / 5)) > 0.93 ? 0.45 : 0
        const car =
          0.4 * Math.exp(-(((i / count - ((t * 0.12) % 1.6) + 0.3) * 5) ** 2))
        const a = (hum + hiss + keys + car) * loud * mid * 0.86
        const x = i * pitch
        ctx.moveTo(x, mid - a)
        ctx.lineTo(x, mid + a)
      }
      ctx.stroke()
    }

    ctx.strokeStyle = '#fff'
    ctx.beginPath()
    for (let i = 0; i < count; i++) {
      const x = i * pitch
      const edge = Math.sin((i / (count - 1)) * Math.PI) ** 0.6
      const a = Math.min(
        mid - bar,
        speech(t * 0.9 - i * 0.045 + 40) * mid * lerp(1.3, 0.66, loud) * edge,
      )
      ctx.moveTo(x, mid - a)
      ctx.lineTo(x, mid + a)
    }
    ctx.stroke()
  }

  useScene(track, draw, 1)

  return (
    <section ref={track} className="lp-track lp-mic" aria-labelledby="lp-mic">
      <div className="lp-stage">
        <div className="lp-mic-copy">
          <h2 id="lp-mic" className="lp-heading">
            They hear you, not the fan.
          </h2>
          <div>
            <p className="lp-body">
              Owlmic turns down the fan, the keyboard and the street, and keeps
              your voice at an even level when you lean back.
            </p>
            <label className="lp-slider">
              <span>
                Noise reduction <output ref={value}>0</output>
              </span>
              <input
                ref={slider}
                type="range"
                min={0}
                max={10}
                step={1}
                defaultValue={0}
                onChange={(e) => {
                  const next = Number(e.target.value)
                  e.target.style.setProperty('--at', `${next * 10}%`)
                  setHeld(next)
                }}
              />
            </label>
          </div>
        </div>
        <canvas
          ref={canvas}
          className="lp-wave"
          role="img"
          aria-label="Sound bars. Gray room noise shrinks away and leaves a white voice."
        />
      </div>
    </section>
  )
}
