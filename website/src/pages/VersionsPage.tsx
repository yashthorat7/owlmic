import externalIcon from '@shared/assets/icons/external.svg?raw'
import { SharedIcon } from '../components/SharedIcon'
import { PLATFORM_ASSETS, VERSION_HISTORY } from '../data/releases'

export function VersionsPage() {
  return (
    <section aria-label="Release versions">
      <h1 className="sr-only">Versions</h1>

      <div className="versions-timeline">
        {VERSION_HISTORY.map((release) => (
          <article className="version-row" key={release.version}>
            <div className="version-rail">
              <span
                className={`version-pill mono ${release.latest ? 'is-latest' : ''}`}
              >
                v{release.version}
              </span>
              <span className="version-date mono">{release.date}</span>
            </div>

            <div className="surface-card version-card">
              <div className="version-top">
                <h2>{release.title}</h2>
                <a
                  href={release.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="outline-button"
                >
                  <span>GitHub Release</span>
                  <SharedIcon src={externalIcon} size={14} />
                </a>
              </div>

              <ul className="version-notes">
                {release.notes.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>

              {release.latest && (
                <div className="version-assets">
                  {PLATFORM_ASSETS.map((asset) => (
                    <a
                      key={asset.id}
                      href={asset.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="version-asset-link mono"
                    >
                      {asset.file}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
