import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MarkdownDoc } from '../components/MarkdownDoc'
import { DOC_GROUPS, DOC_SECTIONS } from '../data/docs'
import { searchDocs } from '../data/docsSearch'
import { LiveOwl, type OwlMood } from '../landing/LiveOwl'
import { useReducedMotion } from '../landing/motion'

const COMMON = [
  'The phone can’t find my PC',
  'People say I’m too quiet',
  'Windows says it needs a repair',
  'It stops when the screen turns off',
]

// Written the way people ask, mapped to the words the docs use.
const ASKS: Record<string, string> = {
  [COMMON[0]]: 'Looking for your PC',
  [COMMON[1]]: 'Too quiet',
  [COMMON[2]]: 'Needs a repair',
  [COMMON[3]]: 'Screen off disconnects',
}

function moodFor(query: string, found: number): OwlMood {
  if (!query) return {}
  if (found === 0) return { look: { x: 0, y: -0.2 }, brow: 14 }
  return { look: { x: Math.min(1, query.length / 24) - 0.9, y: 0.95 }, brow: 2 }
}

export function DocsPage({
  chapter,
  onChapter,
}: {
  chapter?: string
  onChapter: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(DOC_SECTIONS[0].id)
  const links = useRef<Record<string, HTMLAnchorElement | null>>({})
  const perch = useRef<HTMLDivElement>(null)
  const seat = useRef<number | null>(null)
  const jump = useRef<HTMLDetailsElement>(null)
  const still = useReducedMotion()
  const hits = searchDocs(ASKS[query] ?? query)

  const show = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
    el.classList.remove('is-found')
    void el.offsetWidth
    el.classList.add('is-found')
  }

  const open = (id: string) => {
    onChapter(id)
    show(`doc-${id}`)
    if (jump.current) jump.current.open = false
  }

  useEffect(() => {
    if (chapter) document.getElementById(`doc-${chapter}`)?.scrollIntoView()
  }, [chapter])

  useEffect(() => {
    const onScroll = () => {
      const line = window.innerHeight * 0.35
      let current = DOC_SECTIONS[0].id
      for (const { id } of DOC_SECTIONS) {
        const el = document.getElementById(`doc-${id}`)
        if (el && el.getBoundingClientRect().top <= line) current = id
      }
      setActive(current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // The small owl hops to the chapter being read.
  useLayoutEffect(() => {
    const link = links.current[active]
    const owl = perch.current
    if (!link || !owl) return
    const y = link.offsetTop + link.offsetHeight / 2
    const from = seat.current
    seat.current = y
    owl.style.transform = `translateY(${y}px)`
    if (from === null || from === y || still) return
    owl.animate(
      [
        { transform: `translateY(${from}px)`, easing: 'ease-out' },
        {
          transform: `translate(-16px, ${Math.min(from, y) + Math.abs(y - from) * 0.3 - 10}px) rotate(${y > from ? 12 : -12}deg)`,
          easing: 'ease-in',
          offset: 0.5,
        },
        {
          transform: `translateY(${y}px) scale(1.12, 0.84)`,
          offset: 0.82,
          easing: 'ease-out',
        },
        { transform: `translateY(${y}px)` },
      ],
      440,
    )
  }, [active, still])

  const chapterList = (perched: boolean) =>
    DOC_GROUPS.map((group) => (
      <div key={group} className="docs-group">
        <h2>{group}</h2>
        <ul>
          {DOC_SECTIONS.filter((section) => section.group === group).map(
            ({ id, title }) => (
              <li key={id}>
                <a
                  ref={(el) => {
                    if (perched) links.current[id] = el
                  }}
                  href={`#/docs/${id}`}
                  aria-current={active === id ? 'true' : undefined}
                  onClick={(e) => {
                    e.preventDefault()
                    open(id)
                  }}
                >
                  {title}
                </a>
              </li>
            ),
          )}
        </ul>
      </div>
    ))

  return (
    <div className="lp docs">
      <section className="docs-ask" aria-labelledby="docs-ask">
        <h1 id="docs-ask" className="lp-display">
          Ask the owl.
        </h1>
        <p className="lp-lead">
          It has read everything about Owlmic, so you don’t have to.
        </p>

        <form
          className="docs-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            if (hits[0]) show(hits[0].id)
          }}
        >
          <LiveOwl
            seed={17}
            glasses
            className={`docs-owl ${query && hits.length === 0 ? 'is-puzzled' : ''}`}
            mood={moodFor(query, hits.length)}
          />
          <input
            type="search"
            value={query}
            placeholder="What do you need?"
            aria-label="Search the docs"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>

        <div className="docs-answers">
          <p className="sr-only" role="status">
            {query &&
              `${hits.length} ${hits.length === 1 ? 'answer' : 'answers'}`}
          </p>
          {query === '' && (
            <ul className="docs-common">
              {COMMON.map((question) => (
                <li key={question}>
                  <button
                    type="button"
                    className="lp-link"
                    onClick={() => setQuery(question)}
                  >
                    {question}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {hits.length > 0 && (
            <ul className="docs-hits">
              {hits.map((hit) => (
                <li key={hit.id}>
                  <button type="button" onClick={() => show(hit.id)}>
                    <span className="docs-hit-title">{hit.title}</span>
                    <span className="docs-hit-text">
                      {hit.text || hit.chapter}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {query !== '' && hits.length === 0 && (
            <p className="docs-none">
              The owl doesn’t know that one. Try fewer words, or{' '}
              <a
                href="https://github.com/diveshpatil9104/owlmic/discussions"
                target="_blank"
                rel="noopener noreferrer"
              >
                ask people on GitHub
              </a>
              .
            </p>
          )}
        </div>
      </section>

      <div className="docs-book">
        <nav className="docs-side" aria-label="Chapters">
          <div className="docs-list">
            <div ref={perch} className="docs-perch">
              <LiveOwl seed={29} glasses mood={{ look: { x: 1, y: 0.2 } }} />
            </div>
            {chapterList(true)}
          </div>
        </nav>

        <article className="docs-pages">
          {DOC_SECTIONS.map(({ id, title, nodes }) => (
            <section key={id} id={`doc-${id}`} className="docs-chapter">
              <h2 className="lp-heading">{title}</h2>
              <MarkdownDoc id={id} nodes={nodes} />
            </section>
          ))}
        </article>
      </div>

      <details ref={jump} className="docs-jump">
        <summary>{DOC_SECTIONS.find(({ id }) => id === active)?.title}</summary>
        <nav aria-label="Chapters">{chapterList(false)}</nav>
      </details>
    </div>
  )
}
