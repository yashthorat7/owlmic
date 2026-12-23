import cameraIcon from '@shared/assets/icons/camera.svg?raw'
import micIcon from '@shared/assets/icons/mic.svg?raw'
import speakerIcon from '@shared/assets/icons/speaker.svg?raw'
import copy from '@shared/design/copy.json'
import { useRef, useState, type PointerEvent } from 'react'
import { SharedIcon } from '../components/SharedIcon'
import { clamp, damp, lerp, useScene, type SceneFrame } from './motion'
import { Owl } from './Owl'
import { createMind, rigOwl, type OwlMind, type OwlRig } from './owlRig'

const POINTS = 26
const BARS = 22

interface Rope {
  x: Float64Array
  y: Float64Array
  px: Float64Array
  py: Float64Array
}

function hang(ax: number, ay: number, bx: number, by: number): Rope {
  const rope: Rope = {
    x: new Float64Array(POINTS),
    y: new Float64Array(POINTS),
    px: new Float64Array(POINTS),
    py: new Float64Array(POINTS),
  }
  for (let i = 0; i < POINTS; i++) {
    const t = i / (POINTS - 1)
    rope.x[i] = rope.px[i] = lerp(ax, bx, t)
    rope.y[i] = rope.py[i] = lerp(ay, by, t) + Math.sin(t * Math.PI) * 60
  }
  return rope
}

/** Pull the cable out and the call carries on over Wi-Fi. */
export function CableScene() {
  const track = useRef<HTMLElement>(null)
  const phone = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const cord = useRef<SVGPathElement>(null)
  const plug = useRef<SVGGElement>(null)
  const air = useRef<SVGPathElement>(null)
  const sparks = useRef<SVGGElement>(null)
  const voice = useRef<SVGPathElement>(null)
  const echo = useRef<SVGPathElement>(null)
  const owl = useRef<SVGGElement>(null)
  const sim = useRef<{ rope: Rope; w: number; h: number } | null>(null)
  const bird = useRef<{ rig: OwlRig; mind: OwlMind } | null>(null)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const port = useRef({ x: 0, y: 0 })
  const wireless = useRef(0)
  const surprise = useRef(-9)
  const [plugged, setPlugged] = useState(true)

  const change = (next: boolean) => {
    setPlugged(next)
    surprise.current = performance.now() / 1000
  }

  const local = (e: PointerEvent<SVGGElement>) => {
    const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }

  const draw = ({ now, dt, w, h, still }: SceneFrame) => {
    const a = phone.current
    const b = screen.current
    if (!a || !b || !cord.current || !plug.current || !owl.current) return
    const ax = a.offsetLeft + a.offsetWidth
    const ay = a.offsetTop + a.offsetHeight * 0.72
    const bx = b.offsetLeft
    const by = b.offsetTop + b.offsetHeight * 0.7
    const floor = Math.min(h - 26, b.offsetTop + b.offsetHeight + 74)
    port.current = { x: bx, y: by }

    if (!sim.current || sim.current.w !== w || sim.current.h !== h) {
      sim.current = { rope: hang(ax, ay, bx, by), w, h }
    }
    const { x, y, px, py } = sim.current.rope
    const end = POINTS - 1
    const link = (Math.hypot(bx - ax, by - ay) * 1.16) / end
    // Fixed steps keep the cable behaving the same on every screen.
    const steps = still ? 160 : Math.max(1, Math.round(dt / 0.008))
    for (let k = 0; k < steps; k++) {
      for (let i = 1; i < POINTS; i++) {
        const vx = (x[i] - px[i]) * 0.985
        const vy = (y[i] - py[i]) * 0.985
        px[i] = x[i]
        py[i] = y[i]
        x[i] += vx
        y[i] += vy + 0.13
        if (y[i] > floor) {
          y[i] = floor
          px[i] = lerp(px[i], x[i], 0.35)
        }
      }
      for (let pass = 0; pass < 14; pass++) {
        x[0] = ax
        y[0] = ay
        if (drag.current) {
          x[end] = drag.current.x
          y[end] = drag.current.y
        } else if (plugged) {
          x[end] = lerp(x[end], bx, 0.3)
          y[end] = lerp(y[end], by, 0.3)
        }
        for (let i = 0; i < end; i++) {
          const dx = x[i + 1] - x[i]
          const dy = y[i + 1] - y[i]
          const d = Math.hypot(dx, dy) || 1
          const pull = ((d - link) / d) * 0.5
          x[i] += dx * pull
          y[i] += dy * pull
          x[i + 1] -= dx * pull
          y[i + 1] -= dy * pull
        }
      }
    }
    x[0] = ax
    y[0] = ay

    let d = `M${ax.toFixed(1)} ${ay.toFixed(1)}`
    for (let i = 1; i < end; i++) {
      d += `Q${x[i].toFixed(1)} ${y[i].toFixed(1)} ${((x[i] + x[i + 1]) / 2).toFixed(1)} ${((y[i] + y[i + 1]) / 2).toFixed(1)}`
    }
    cord.current.setAttribute(
      'd',
      `${d}L${x[end].toFixed(1)} ${y[end].toFixed(1)}`,
    )
    const seated = plugged && !drag.current
    // Until someone tries it, the plug gives a small tug now and then.
    const tug =
      seated && surprise.current < 0 && !still
        ? Math.max(0, Math.sin(now * 1.6)) ** 24 * Math.sin(now * 34) * 7
        : 0
    const angle = seated
      ? tug
      : (Math.atan2(y[end] - y[end - 2], x[end] - x[end - 2]) * 180) / Math.PI
    plug.current.setAttribute(
      'transform',
      `translate(${x[end].toFixed(1)} ${y[end].toFixed(1)}) rotate(${angle.toFixed(1)})`,
    )

    // Without the cable, the same voice hops through the air.
    const since = now - surprise.current
    wireless.current = damp(
      wireless.current,
      plugged ? 0 : since > 0.18 || still ? 1 : 0,
      still ? 999 : 7,
      still ? 1 : dt,
    )
    const sky = {
      ax: a.offsetLeft + a.offsetWidth * 0.5,
      ay: a.offsetTop - 14,
      bx: b.offsetLeft + b.offsetWidth * 0.32,
      by: b.offsetTop - 14,
    }
    const peak = Math.max(24, Math.min(sky.ay, sky.by) - h * 0.17)
    const mx = (sky.ax + sky.bx) / 2
    air.current!.setAttribute(
      'd',
      `M${sky.ax} ${sky.ay}Q${mx} ${peak} ${sky.bx} ${sky.by}`,
    )
    air.current!.style.opacity = String(wireless.current * 0.5)
    Array.from(sparks.current!.children).forEach((spark, i, all) => {
      const t = (now * 0.55 + i / all.length) % 1
      const at = t * end
      const n = Math.min(end - 1, Math.floor(at))
      const wx = lerp(x[n], x[n + 1], at - n)
      const wy = lerp(y[n], y[n + 1], at - n)
      const q = 1 - t
      const sx = q * q * sky.ax + 2 * q * t * mx + t * t * sky.bx
      const sy = q * q * sky.ay + 2 * q * t * peak + t * t * sky.by
      const flying = wireless.current > 0.5
      const fade = Math.sin(t * Math.PI) ** 0.5
      spark.setAttribute('cx', (flying ? sx : wx).toFixed(1))
      spark.setAttribute('cy', (flying ? sy : wy).toFixed(1))
      ;(spark as SVGElement).style.opacity = String(
        fade * (seated || flying ? Math.abs(wireless.current - 0.5) * 2 : 0),
      )
    })

    // The voice on the PC never breaks.
    let bars = ''
    for (let i = 0; i < BARS; i++) {
      const t = (still ? 2 : now) * 1.15 - i * 0.16
      const loud =
        (0.25 + 0.75 * Math.abs(Math.sin(t * 2.7 + Math.sin(t) * 1.3))) *
        clamp(Math.sin(t * 0.7) + 0.85, 0.12, 1) *
        Math.sin(((i + 0.8) / (BARS + 0.6)) * Math.PI)
      bars += `M${i * 10 + 5} ${(50 - loud * 44).toFixed(1)}V${(50 + loud * 44).toFixed(1)}`
    }
    voice.current!.setAttribute('d', bars)
    echo.current!.setAttribute('d', bars)

    bird.current ??= { rig: rigOwl(owl.current), mind: createMind(91) }
    const ox = b.offsetLeft + b.offsetWidth * 0.68
    const oy = b.offsetTop - 60
    const startled = since > 0 && since < 0.9
    bird.current.rig(
      bird.current.mind.think(
        now,
        dt,
        drag.current || since < 3
          ? { x: (x[end] - ox) / 260, y: (y[end] - oy) / 260 }
          : null,
        { brow: startled ? 18 : 0 },
      ),
    )
  }

  useScene(track, draw, 0.5)

  return (
    <section ref={track} className="lp-cable" aria-labelledby="lp-cable">
      <div className="lp-cable-stage">
        <div className="lp-cable-copy">
          <h2 id="lp-cable" className="lp-heading">
            Pull the cable. Keep talking.
          </h2>
          <p className="lp-body">
            Go ahead, pull it out. If both are on the same Wi-Fi, Owlmic
            switches over and your call carries on. Plug back in and it returns
            to the cable.
          </p>
        </div>

        <div ref={phone} className="lp-phone" aria-hidden="true">
          <img src="/owlmic-wordmark.svg" alt="" />
          <svg className="lp-phone-voice" viewBox="0 0 220 100">
            <path ref={echo} />
          </svg>
          <div className="lp-phone-tiles">
            <SharedIcon src={cameraIcon} size={22} />
            <span className="is-on">
              <SharedIcon src={micIcon} size={22} />
            </span>
            <SharedIcon src={speakerIcon} size={22} />
          </div>
        </div>

        <div ref={screen} className="lp-monitor" aria-hidden="true">
          <svg className="lp-monitor-owl" viewBox="20 20 435 440">
            <Owl ref={owl} />
          </svg>
          <svg className="lp-monitor-voice" viewBox="0 0 220 100">
            <path ref={voice} />
          </svg>
        </div>

        <svg className="lp-rope" aria-hidden="true">
          <path ref={air} className="lp-air" />
          <path ref={cord} className="lp-cord" />
          <g ref={sparks} className="lp-sparks">
            {Array.from({ length: 6 }, (_, i) => (
              <circle key={i} r={3.5} />
            ))}
          </g>
          <g
            ref={plug}
            className="lp-plug"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = local(e)
            }}
            onPointerMove={(e) => {
              if (!drag.current) return
              drag.current = local(e)
              const gap = Math.hypot(
                drag.current.x - port.current.x,
                drag.current.y - port.current.y,
              )
              if (plugged && gap > 44) change(false)
              if (!plugged && gap < 26) change(true)
            }}
            onPointerUp={() => {
              drag.current = null
            }}
            onPointerCancel={() => {
              drag.current = null
            }}
          >
            <rect
              className="lp-plug-reach"
              x="-58"
              y="-34"
              width="80"
              height="68"
            />
            <rect
              className="lp-plug-body"
              x="-30"
              y="-9"
              width="26"
              height="18"
              rx="5"
            />
            <rect
              className="lp-plug-tip"
              x="-4"
              y="-5.5"
              width="11"
              height="11"
              rx="2"
            />
          </g>
        </svg>

        <div className="lp-cable-status">
          <span role="status">
            {plugged
              ? copy.messages['link.usbDebugging']
              : copy.messages['link.wifi']}
          </span>
          <button
            type="button"
            className="lp-button lp-button--quiet"
            onClick={() => change(!plugged)}
          >
            {plugged ? 'Unplug the cable' : 'Plug it back in'}
          </button>
        </div>
      </div>
    </section>
  )
}
