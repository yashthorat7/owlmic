import { useEffect, useState } from 'react'
import { MarkdownDoc } from '../components/MarkdownDoc'
import { DOC_SECTIONS } from '../data/docs'

export function DocsPage() {
  const [activeId, setActiveId] = useState(DOC_SECTIONS[0].id)

  useEffect(() => {
    const onScroll = () => {
      const threshold = 160
      let current = DOC_SECTIONS[0].id
      for (const section of DOC_SECTIONS) {
        const el = document.getElementById(`doc-${section.id}`)
        if (el && el.getBoundingClientRect().top <= threshold) {
          current = section.id
        }
      }
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 40
      ) {
        current = DOC_SECTIONS[DOC_SECTIONS.length - 1].id
      }
      setActiveId(current)
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const jumpToSection = (id: string) => {
    setActiveId(id)
    document
      .getElementById(`doc-${id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="docs-layout" aria-label="Documentation">
      <aside className="docs-sidebar" aria-label="Doc sections">
        {DOC_SECTIONS.map((section) => (
          <button
            key={section.id}
            type="button"
            className={`docs-nav-btn ${activeId === section.id ? 'is-active' : ''}`}
            onClick={() => jumpToSection(section.id)}
          >
            {section.label}
          </button>
        ))}
      </aside>

      <article className="docs-content">
        <h1 className="sr-only">Documentation</h1>

        {DOC_SECTIONS.map((section, idx) => (
          <section
            key={section.id}
            id={`doc-${section.id}`}
            className="docs-chapter"
          >
            <h2 className={idx === 0 ? 'sr-only' : 'docs-chapter-title'}>
              {section.title}
            </h2>
            <MarkdownDoc markdown={section.markdown} />
          </section>
        ))}
      </article>
    </section>
  )
}
