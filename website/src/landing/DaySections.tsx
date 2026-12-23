import { useRef } from 'react'
import { PlatformIcon } from '../components/PlatformIcon'
import { CONTRIBUTORS } from '../data/credits'
import { REPO_URL, type PlatformAsset } from '../data/releases'
import type { RouteId } from '../routes'
import { Owl } from './Owl'
import { useReducedMotion, useScene, type SceneFrame } from './motion'
import {
  createMind,
  gazeAtPointer,
  rigOwl,
  type OwlMind,
  type OwlRig,
} from './owlRig'

const STEPS = [
  {
    title: 'Install Owlmic on your PC.',
    detail: 'It runs on Windows 10 and 11, and on almost any Linux.',
  },
  {
    title: 'Install it on your phone.',
    detail:
      'Any phone with Android 8 or newer. Android asks you to allow the install the first time.',
  },
  {
    title: 'Put both on the same Wi-Fi.',
    detail:
      'Open Owlmic on each, check that they show the same four digits, and allow it. A USB cable works too, with USB debugging turned on.',
  },
]

const DOWNLOADS: ReadonlyArray<{
  id: PlatformAsset['id']
  name: string
  detail: string
}> = [
  {
    id: 'windows',
    name: 'Windows',
    detail: 'Installer for Windows 10 and 11, about 4 MB',
  },
  {
    id: 'linux',
    name: 'Linux',
    detail: 'One command, AppImage, .deb, .rpm or .tar.gz',
  },
  { id: 'android', name: 'Android', detail: 'APK for Android 8 and newer' },
]

export function StartSection({
  onOpenDownload,
}: {
  onOpenDownload: (platform?: PlatformAsset['id']) => void
}) {
  return (
    <section className="lp-start" aria-labelledby="lp-start">
      <div className="lp-start-grid">
        <h2 id="lp-start" className="lp-heading">
          Give your phone a second job.
        </h2>
        <ol className="lp-steps">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <span className="lp-step-number" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <ul className="lp-downloads">
        {DOWNLOADS.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => onOpenDownload(item.id)}>
              <PlatformIcon platform={item.id} size={30} />
              <span className="lp-download-name">{item.name}</span>
              <span className="lp-download-detail">{item.detail}</span>
              <span className="lp-download-action">Download</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function PeopleSection({
  onNavigate,
}: {
  onNavigate: (route: RouteId) => void
}) {
  const people = CONTRIBUTORS.filter((person) => !person.isInvite)
  return (
    <section className="lp-people" aria-labelledby="lp-people">
      <h2 id="lp-people" className="lp-people-text">
        Owlmic is free and open source. It’s made by{' '}
        {people.map((person, i) => (
          <span key={person.handle}>
            {i === people.length - 1 && 'and '}
            <a href={person.href} target="_blank" rel="noopener noreferrer">
              {person.avatar && (
                <img
                  src={person.avatar}
                  alt=""
                  width={64}
                  height={64}
                  loading="lazy"
                />
              )}
              {person.name}
            </a>
            {i === people.length - 1 ? '.' : ', '}
          </span>
        ))}{' '}
        You can join them.
      </h2>
      <div className="lp-actions">
        <a
          className="lp-button lp-button--ink"
          href={REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          See the code on GitHub
        </a>
        <button
          type="button"
          className="lp-link"
          onClick={() => onNavigate('contribution')}
        >
          How to help
        </button>
      </div>
    </section>
  )
}

const HOP: Keyframe[] = [
  { transform: 'none', easing: 'ease-out' },
  { transform: 'scale(1.08, 0.86)', offset: 0.14, easing: 'ease-out' },
  {
    transform: 'translateY(-26%) scale(0.96, 1.06)',
    offset: 0.46,
    easing: 'ease-in',
  },
  { transform: 'scale(1.06, 0.92)', offset: 0.8, easing: 'ease-out' },
  { transform: 'none' },
]

/** The owl perches on its own name and watches the visitor leave. */
export function Farewell() {
  const track = useRef<HTMLDivElement>(null)
  const owl = useRef<SVGGElement>(null)
  const bird = useRef<{ rig: OwlRig; mind: OwlMind } | null>(null)
  const still = useReducedMotion()

  const draw = ({ now, dt }: SceneFrame) => {
    if (!owl.current) return
    bird.current ??= { rig: rigOwl(owl.current), mind: createMind(33) }
    const box = owl.current.ownerSVGElement!.getBoundingClientRect()
    bird.current.rig(
      bird.current.mind.think(
        now,
        dt,
        gazeAtPointer(
          now,
          box.left + box.width / 2,
          box.top + box.height / 2,
          480,
        ),
      ),
    )
  }

  useScene(track, draw, 1)

  return (
    <div ref={track} className="lp-farewell">
      <div>
        <button
          type="button"
          className="lp-farewell-owl"
          aria-label="Say hello to the owl"
          onClick={(e) => {
            bird.current?.mind.blink()
            if (!still) e.currentTarget.animate(HOP, 620)
          }}
        >
          <svg viewBox="20 24 435 436" aria-hidden="true">
            <Owl ref={owl} />
          </svg>
        </button>
        <img
          className="lp-farewell-name"
          src="/owlmic-wordmark.svg"
          alt="Owlmic"
        />
      </div>
    </div>
  )
}
