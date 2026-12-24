import { useRef } from 'react'
import { LEADING, OTHERS, type Contributor } from '../data/credits'
import { REPO_URL } from '../data/releases'
import { LiveOwl } from '../landing/LiveOwl'
import { useReducedMotion } from '../landing/motion'
import { ParliamentScene } from '../landing/ParliamentScene'

const WAYS = [
  {
    title: 'Tell us what broke',
    detail:
      'There are more phones and PCs out there than we can ever test. Say which ones you have and what happened.',
    action: 'Report a bug',
    href: `${REPO_URL}/issues/new/choose`,
  },
  {
    title: 'Fix it yourself',
    detail:
      'The phone app is Kotlin, the PC app is Rust and this website is React. The guide shows how to set up each one.',
    action: 'Read the guide',
    href: `${REPO_URL}/blob/main/.github/CONTRIBUTING.md`,
  },
  {
    title: 'Bring an idea',
    detail: 'Something you wish it did? Start a conversation. No code needed.',
    action: 'Open discussions',
    href: `${REPO_URL}/discussions`,
  },
  {
    title: 'Give it a push',
    detail:
      'A star helps other people find Owlmic. If it saved you from buying a webcam, you can sponsor it too.',
    action: 'Star on GitHub',
    href: REPO_URL,
    also: {
      action: 'Sponsor',
      href: 'https://github.com/sponsors/diveshpatil9104',
    },
  },
]

export function ContributionPage() {
  const rows = useRef<Array<HTMLAnchorElement | null>>([])
  const join = useRef<HTMLElement>(null)
  const still = useReducedMotion()

  const row = (person: Contributor, i: number) => (
    <li key={person.handle}>
      <a
        ref={(el) => {
          rows.current[i] = el
        }}
        href={person.href}
        target="_blank"
        rel="noopener noreferrer"
      >
        <img src={person.avatar} alt="" width={96} height={96} loading="lazy" />
        <span className="crew-name">{person.name}</span>
        <span className="crew-did">{person.did}</span>
      </a>
    </li>
  )

  return (
    <div className="lp crew">
      <ParliamentScene
        onPick={(i) => {
          const target = rows.current[i] ?? join.current
          target?.scrollIntoView({
            behavior: still ? 'auto' : 'smooth',
            block: rows.current[i] ? 'center' : 'start',
          })
          rows.current[i]?.focus({ preventScroll: true })
        }}
      />

      <section className="crew-list" aria-label="Everyone who made Owlmic">
        <ul>{LEADING.map((person, i) => row(person, i))}</ul>
        {OTHERS.length > 0 && (
          <>
            <h2>And {OTHERS.length} more who made it better.</h2>
            <ul className="crew-others">
              {OTHERS.map((person, i) => row(person, LEADING.length + i))}
            </ul>
          </>
        )}
      </section>

      <section ref={join} className="crew-join" aria-labelledby="crew-join">
        <div className="crew-join-side">
          <h2 id="crew-join" className="lp-heading">
            There’s a seat free next to us.
          </h2>
          <LiveOwl seed={61} className="crew-join-owl" />
        </div>
        <ul className="crew-ways">
          {WAYS.map((way) => (
            <li key={way.title}>
              <h3>{way.title}</h3>
              <p>{way.detail}</p>
              <div className="lp-actions">
                {[way, ...(way.also ? [way.also] : [])].map((link) => (
                  <a
                    key={link.href}
                    className="lp-link"
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {link.action}
                  </a>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
