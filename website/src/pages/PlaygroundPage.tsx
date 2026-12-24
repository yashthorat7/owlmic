import checkIcon from '@shared/assets/icons/check.svg?raw'
import { useEffect, useRef, useState } from 'react'
import { SharedIcon } from '../components/SharedIcon'
import { LiveOwl, type OwlMood } from '../landing/LiveOwl'
import { pointer } from '../landing/motion'

// The prototype keeps its own code. This only arranges it: the phone on one
// side, and the PC panel inside a drawn monitor on the other.
const WIDE = { w: 868, h: 736 }
const NARROW = { w: 420, h: 1392 }

const ARRANGE = `
html, body, .desktop-bg { background: #000 !important; }
* { scrollbar-width: none !important; }
*::-webkit-scrollbar { display: none !important; }
.device-mobile { border: 3px solid #4b4b54 !important; box-shadow: none !important; }
#phoneZone { left: 0 !important; right: auto !important; width: 380px; top: 0 !important; bottom: 0 !important; }
#sandboxPanel { display: none !important; top: 0 !important; right: 0 !important; box-shadow: none !important; }
.show-controls #sandboxPanel { display: flex !important; }
body::before, body::after { content: ''; position: fixed; right: 0; bottom: 58px; width: 468px; height: 402px; border: 3px solid #4b4b54; border-radius: 18px; }
body::after { bottom: 18px; right: 174px; width: 120px; height: 40px; border: 0; border-radius: 0; background: #4b4b54; clip-path: polygon(24% 0, 76% 0, 84% 88%, 100% 88%, 100% 100%, 0 100%, 0 88%, 16% 88%); }
#winTaskbar { left: auto !important; right: 3px !important; bottom: 61px !important; width: 462px; border-radius: 0 0 15px 15px; }
#winTaskbar > div:first-child { display: none; }
.pc-flyout-anchor, .pc-flyout-anchor.is-tray-open { right: 15px !important; bottom: 119px !important; }
.pc-window { box-shadow: none !important; }
#btnTrayChevron, .tray-app-btn:not(#btnTrayOwl) { display: none !important; }
#trayOverflowFlyout, #trayOverflowFlyout.is-hidden { position: static !important; transform: none !important; opacity: 1 !important; pointer-events: auto !important; padding: 0 !important; border: 0 !important; background: none !important; box-shadow: none !important; backdrop-filter: none !important; }
@media (max-width: 600px) {
  body::before { top: 116px; bottom: auto; right: 0; width: 420px; }
  body::after { top: 518px; bottom: auto; right: 150px; }
  #winTaskbar { top: 467px !important; bottom: auto !important; width: 414px; }
  .pc-flyout-anchor, .pc-flyout-anchor.is-tray-open { top: 147px !important; bottom: auto !important; right: 54px !important; }
  #phoneZone { top: 584px !important; width: 420px; }
  #sandboxPanel { display: none !important; }
}
`

interface AppState {
  connected: boolean
  mic: boolean
  camera: boolean
  speaker: boolean
  cable: boolean
}

type TaskId = keyof AppState

const ASLEEP: AppState = {
  connected: false,
  mic: false,
  camera: false,
  speaker: false,
  cable: false,
}

const TASKS: ReadonlyArray<{ id: TaskId; title: string; detail: string }> = [
  {
    id: 'connected',
    title: 'Let the phone in',
    detail: 'Pixel 8 wants to pair. Press the white tick on the PC.',
  },
  {
    id: 'mic',
    title: 'Turn on the mic',
    detail: 'Use the phone or the PC. They always change together.',
  },
  {
    id: 'camera',
    title: 'Turn on the camera',
    detail: 'The picture shows up on both.',
  },
  {
    id: 'speaker',
    title: 'Hear the PC on your phone',
    detail: 'Turn on the speaker, then look at the owl.',
  },
  {
    id: 'cable',
    title: 'Plug in the cable',
    detail: 'Owlmic moves from Wi-Fi to USB by itself.',
  },
]

function readState(doc: Document): AppState {
  const on = (id: string) =>
    doc.getElementById(id)?.classList.contains('is-on') ?? false
  return {
    connected: !doc
      .getElementById('m-appLayout')
      ?.classList.contains('is-disconnected'),
    mic: on('m-btnMic'),
    camera: on('m-btnCam'),
    speaker: on('m-btnSpk'),
    cable:
      doc.querySelector<HTMLElement>('#m-headerTransport [data-icon]')?.dataset
        .icon === 'usb',
  }
}

function moodFor(app: AppState): OwlMood {
  if (!app.connected) return { lid: 0.62, brow: -3 }
  if (app.camera) return { brow: 9 }
  return { brow: app.mic ? 13 : 4 }
}

export function PlaygroundPage({
  onOpenDownload,
}: {
  onOpenDownload: () => void
}) {
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const watcher = useRef<MutationObserver | null>(null)
  const [size, setSize] = useState({ ...WIDE, scale: 1 })
  const [app, setApp] = useState(ASLEEP)
  const [done, setDone] = useState(ASLEEP)
  const [controls, setControls] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const fit = () => {
      const base = window.innerWidth < 900 ? NARROW : WIDE
      const room =
        base === WIDE ? (window.innerHeight - 104) / base.h : Infinity
      setSize({
        ...base,
        scale: Math.min(1.3, el.clientWidth / base.w, Math.max(0.72, room)),
      })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    window.addEventListener('resize', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
      watcher.current?.disconnect()
    }
  }, [])

  useEffect(() => {
    frame.current?.contentDocument?.body?.classList.toggle(
      'show-controls',
      controls,
    )
  }, [controls])

  const arrange = () => {
    const el = frame.current
    const doc = el?.contentDocument
    const layout = doc?.getElementById('m-appLayout')
    if (!el || !doc || !layout) return
    const style = doc.createElement('style')
    style.textContent = ARRANGE
    doc.head.appendChild(style)

    // The owl sits outside the frame, so it needs to hear where the cursor is.
    const follow = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      const scale = box.width / el.clientWidth
      pointer.x = box.left + e.clientX * scale
      pointer.y = box.top + e.clientY * scale
      pointer.at = performance.now() / 1000
    }
    doc.addEventListener('pointermove', follow, { passive: true })
    doc.addEventListener('pointerdown', follow, { passive: true })

    const update = () => {
      const next = readState(doc)
      setApp((was) =>
        TASKS.every(({ id }) => was[id] === next[id]) ? was : next,
      )
      setDone((was) =>
        TASKS.some(({ id }) => next[id] && !was[id])
          ? {
              connected: was.connected || next.connected,
              mic: was.mic || next.mic,
              camera: was.camera || next.camera,
              speaker: was.speaker || next.speaker,
              cable: was.cable || next.cable,
            }
          : was,
      )
    }
    watcher.current?.disconnect()
    watcher.current = new MutationObserver(update)
    watcher.current.observe(layout, {
      attributes: true,
      attributeFilter: ['class'],
      childList: true,
      subtree: true,
    })
    update()
    setReady(true)
  }

  const press = (selector: string) =>
    frame.current?.contentDocument
      ?.querySelectorAll<HTMLElement>(selector)
      .forEach((el) => el.click())

  const startOver = () => {
    press('#s-phoneReset, #s-pcReset')
    setDone(ASLEEP)
  }

  const next = TASKS.find(({ id }) => !done[id])

  return (
    <section className="lp pg">
      <div className="pg-copy">
        <h1 className="lp-heading">
          <span>Press everything.</span> <span>Nothing can break.</span>
        </h1>
        <p className="lp-body">
          This is a practice copy of the phone app and the PC panel. It never
          uses your real mic or camera.
        </p>

        <ol className="pg-tasks">
          {TASKS.map((task) => (
            <li
              key={task.id}
              className={
                done[task.id] ? 'is-done' : task === next ? 'is-next' : ''
              }
            >
              <span className="pg-tick" aria-hidden="true">
                {done[task.id] && <SharedIcon src={checkIcon} size={16} />}
              </span>
              <div>
                <h2>
                  {task.title}
                  {done[task.id] && <span className="sr-only"> (done)</span>}
                </h2>
                {task === next && (
                  <div className="pg-detail">
                    <p>{task.detail}</p>
                    {task.id === 'cable' && (
                      <button
                        type="button"
                        className="lp-button lp-button--quiet"
                        onClick={() =>
                          press('.sim-link[data-sim-link="USB"]:not(.is-on)')
                        }
                      >
                        Plug it in
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>

        <div className="pg-end" role="status">
          {!next && (
            <>
              <p>That’s the whole app. Now try it with your own phone.</p>
              <button
                type="button"
                className="lp-button"
                onClick={onOpenDownload}
              >
                Download Owlmic
              </button>
            </>
          )}
        </div>

        <div className="pg-extra">
          <button type="button" className="lp-link" onClick={startOver}>
            Start over
          </button>
          <button
            type="button"
            className="lp-link pg-controls"
            aria-pressed={controls}
            onClick={() => setControls(!controls)}
          >
            {controls ? 'Hide extra controls' : 'Show extra controls'}
          </button>
        </div>
      </div>

      <div
        ref={stage}
        className="pg-stage"
        style={{ height: size.h * size.scale }}
      >
        <div
          className={`pg-table ${ready ? 'is-ready' : ''}`}
          style={{
            width: size.w,
            height: size.h,
            transform: `scale(${size.scale})`,
          }}
        >
          <iframe
            ref={frame}
            src="/prototypes/index.html"
            title="Practice copy of Owlmic on a phone and a PC"
            onLoad={arrange}
          />
          <LiveOwl
            seed={91}
            className={`pg-owl ${app.connected ? 'is-awake' : ''}`}
            mood={moodFor(app)}
            headphones={app.speaker}
          />
        </div>
      </div>
    </section>
  )
}
