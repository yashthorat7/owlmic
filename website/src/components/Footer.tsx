import copy from '@shared/design/copy.json'
import { RELEASES_URL, REPO_URL, VERSION } from '../data/releases'

export function Footer({ day = false }: { day?: boolean }) {
  return (
    <footer className={`footer ${day ? 'footer--day' : ''}`}>
      <div className="container footer-inner">
        <span className="footer-copy">
          {copy.names.product} v{VERSION} · {copy.names.tagline}
        </span>
        <div className="footer-links">
          <a
            href={`${REPO_URL}/blob/main/LICENSE`}
            target="_blank"
            rel="noopener noreferrer"
          >
            MIT License
          </a>
          <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
            Releases
          </a>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </div>
      </div>
    </footer>
  )
}
