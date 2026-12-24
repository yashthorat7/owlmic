import { clamp, lerp } from './motion'
import { eyePath, EYES, glintAt, type OwlPose } from './owlRig'
import { OWL_PARTS } from './owlParts'

const shape = Object.fromEntries(
  Object.entries(OWL_PARTS).map(([name, d]) => [name, new Path2D(d)]),
) as Record<keyof typeof OWL_PARTS, Path2D>

// Pixels across the picture, from an old laptop webcam up to the real thing.
const WIDTHS = [18, 26, 40, 64, 110]

function paintRoom(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pose: OwlPose,
  now: number,
) {
  ctx.fillStyle = '#17171b'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#26262d'
  ctx.beginPath()
  ctx.arc(w * 0.79, h * 0.27, h * 0.15, 0, Math.PI * 2)
  ctx.fill()

  const s = (h * 0.8) / 421
  const breath = Math.sin(now * 1.7) * 2
  ctx.save()
  ctx.translate(w / 2 + pose.x * h * 0.03, h * 1.08 - breath * s)
  ctx.rotate(Math.sin(now * 0.8) * 0.018 + pose.x * 0.03)
  ctx.scale(s, s)
  ctx.translate(-237.5, -455)
  ctx.fillStyle = '#fff'
  ctx.fill(shape.body)
  ctx.fill(shape.wingLeft)
  ctx.fill(shape.wingRight)
  ctx.save()
  ctx.translate(pose.x * 4, pose.y * 3 - pose.brow)
  ctx.fill(shape.brow)
  ctx.restore()
  ctx.fillStyle = '#17171b'
  ctx.save()
  ctx.translate(pose.x * 8, pose.y * 6)
  ctx.fill(shape.beak)
  ctx.restore()
  ctx.translate(pose.x * 5, pose.y * 4)
  for (const side of ['left', 'right'] as const) {
    ctx.fillStyle = '#17171b'
    ctx.fill(new Path2D(eyePath(EYES[side].x, EYES[side].y, pose.lid)))
    const g = glintAt(side, pose)
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/**
 * Paints the visitor's own tile in the call. At low quality it is coarse,
 * grainy and drops frames; at 1 it is sharp and runs at the screen's rate.
 */
export function createWebcam(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const small = document.createElement('canvas')
  const smallCtx = small.getContext('2d', { willReadFrequently: true })!
  let lastFrame = -1
  let lastStep = -1

  return (now: number, quality: number, pose: OwlPose) => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.round(canvas.clientWidth * ratio)
    const h = Math.round(canvas.clientHeight * ratio)
    if (!w || !h) return
    const resized = canvas.width !== w || canvas.height !== h
    if (resized) {
      canvas.width = w
      canvas.height = h
    }
    const step = Math.floor(clamp(quality, 0, 0.9999) * (WIDTHS.length + 1))
    if (step >= WIDTHS.length) {
      paintRoom(ctx, w, h, pose, now)
      lastStep = step
      return
    }
    const gap = lerp(0.17, 0.05, step / WIDTHS.length)
    if (!resized && step === lastStep && now - lastFrame < gap) return
    lastFrame = now
    lastStep = step
    const sw = WIDTHS[step]
    const sh = Math.max(1, Math.round((sw * h) / w))
    small.width = sw
    small.height = sh
    paintRoom(smallCtx, sw, sh, pose, now)
    const image = smallCtx.getImageData(0, 0, sw, sh)
    const grain = lerp(64, 14, step / WIDTHS.length)
    const range = lerp(0.52, 0.92, step / WIDTHS.length)
    for (let i = 0; i < image.data.length; i += 4) {
      const v = image.data[i] * range + 22 + (Math.random() - 0.5) * grain
      image.data[i] = image.data[i + 1] = image.data[i + 2] = v
    }
    smallCtx.putImageData(image, 0, 0)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(small, 0, 0, w, h)
  }
}
