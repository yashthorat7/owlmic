import { useRef } from 'react'
import { PlatformIcon } from '../components/PlatformIcon'
import { PLATFORM_ASSETS, VERSION, VERSION_HISTORY } from '../data/releases'
import { GrowingUp } from '../landing/GrowingUp'
import { useReducedMotion } from '../landing/motion'

const day = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const NAMES = { windows: 'Windows', linux: 'Linux', android: 'Android' }

export function VersionsPage() {
  const track = useRef<HTMLElement>(null)
  const releases = useRef<Array<HTMLElement | null>>([])
  const still = useReducedMotion()

  return (
    <section ref={track} className="lp ver">
      <div className="ver-stage">
        <GrowingUp track={track} releases={releases} />
      </div>

      <div className="ver-story">
        <header>
          <h1 className="lp-display">How Owlmic grew up.</h1>
          <p className="lp-lead">Keep scrolling to go back in time.</p>
        </header>

        {VERSION_HISTORY.map((release, i) => (
          <article
            key={release.version}
            ref={(el) => {
              releases.current[i] = el
            }}
          >
            <p className="ver-number">{release.version}</p>
            <h2>{release.title}</h2>
            <time dateTime={release.date}>
              {day.format(new Date(release.date))}
            </time>
            <ul>
              {release.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
            {release.version === VERSION && (
              <div className="ver-downloads">
                {PLATFORM_ASSETS.map((asset) => (
                  <a
                    key={asset.id}
                    href={asset.href}
                    className="lp-button lp-button--quiet"
                    aria-label={`Download ${release.version} for ${NAMES[asset.id]}`}
                  >
                    <PlatformIcon platform={asset.id} size={20} />
                    {NAMES[asset.id]}
                  </a>
                ))}
              </div>
            )}
            <a
              className="lp-link"
              href={release.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Release ${release.version} on GitHub`}
            >
              Everything in this release
            </a>
          </article>
        ))}

        <div className="ver-end">
          <button
            type="button"
            className="lp-button"
            onClick={() =>
              window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' })
            }
          >
            Grow up again
          </button>
        </div>
      </div>
    </section>
  )
}
