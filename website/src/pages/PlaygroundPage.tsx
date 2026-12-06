import { useEffect, useRef, useState } from 'react'

const MIN_W = 1180
const MIN_H = 660

export function PlaygroundPage() {
  const stageRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [box, setBox] = useState({ w: MIN_W, h: MIN_H, scale: 1 })

  const handlePrototypeLoad = () => {
    const doc = iframeRef.current?.contentDocument
    if (!doc) return
    const style = doc.createElement('style')
    style.textContent = `
      html, body, .desktop-bg { background: #000000 !important; }
      * { scrollbar-width: none !important; -ms-overflow-style: none !important; }
      *::-webkit-scrollbar { display: none !important; }
    `
    doc.head.appendChild(style)
  }

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const update = () => {
      const { clientWidth: w, clientHeight: h } = el
      if (w <= 0 || h <= 0) return
      const scale = Math.min(1, w / MIN_W, h / MIN_H)
      setBox({ w: w / scale, h: h / scale, scale })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <section
      ref={stageRef}
      className="playground-stage"
      aria-label="Interactive prototype playground"
    >
      <div
        className="playground-viewport"
        style={{
          width: box.w,
          height: box.h,
          transform: `translate(-50%, -50%) scale(${box.scale})`,
        }}
      >
        <iframe
          ref={iframeRef}
          src="/prototypes/index.html"
          title="Owlmic Interactive Prototype"
          onLoad={handlePrototypeLoad}
          className="prototype-frame"
        />
      </div>
    </section>
  )
}
