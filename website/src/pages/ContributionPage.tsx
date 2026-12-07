import coffeeIcon from '@shared/assets/icons/coffee.svg?raw'
import githubIcon from '@shared/assets/icons/github.svg?raw'
import usersIcon from '@shared/assets/icons/users.svg?raw'
import { SharedIcon } from '../components/SharedIcon'
import { CONTRIBUTORS } from '../data/credits'
import { REPO_URL } from '../data/releases'

export function ContributionPage() {
  return (
    <section aria-label="Contributors and support">
      <h1 className="sr-only">Contribution</h1>

      <div className="contrib-grid">
        {CONTRIBUTORS.map((person) => (
          <a
            key={person.handle}
            href={person.href}
            target="_blank"
            rel="noopener noreferrer"
            className="surface-card contrib-card"
          >
            <div
              className={`contrib-media ${person.isInvite ? 'contrib-media--invite' : ''}`}
            >
              {person.avatar ? (
                <img
                  src={person.avatar}
                  alt={person.name}
                  className={`contrib-avatar ${person.isIdenticon ? 'is-identicon' : ''}`}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <span className="contrib-invite-mark" aria-hidden="true">
                  <SharedIcon src={usersIcon} size={36} />
                </span>
              )}
            </div>
            <span className="contrib-body">
              <span className="row-title">
                {person.name}{' '}
                <span className="contrib-handle">{person.handle}</span>
              </span>
              <span className="row-sub">{person.meta}</span>
            </span>
          </a>
        ))}
      </div>

      <div className="surface-card donor-banner">
        <div className="donor-copy">
          <h2>Support Owlmic</h2>
          <p>Free, MIT-licensed, and zero telemetry.</p>
        </div>
        <div className="donor-actions">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="outline-button"
          >
            <SharedIcon src={githubIcon} size={16} />
            <span>Star on GitHub</span>
          </a>
          <a
            href="https://github.com/sponsors/diveshpatil9104"
            target="_blank"
            rel="noopener noreferrer"
            className="cta-button"
          >
            <SharedIcon src={coffeeIcon} size={16} />
            <span>Sponsor</span>
          </a>
        </div>
      </div>
    </section>
  )
}
