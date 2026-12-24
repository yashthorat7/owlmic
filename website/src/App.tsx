import { useEffect, useState } from 'react'
import { DownloadModal } from './components/DownloadModal'
import { Footer } from './components/Footer'
import { Navbar } from './components/Navbar'
import { ContributionPage } from './pages/ContributionPage'
import { DocsPage } from './pages/DocsPage'
import { HomePage } from './pages/HomePage'
import { PlaygroundPage } from './pages/PlaygroundPage'
import { VersionsPage } from './pages/VersionsPage'
import { NAV_ITEMS, type RouteId } from './routes'
import type { PlatformAsset } from './data/releases'
import './styles/landing.css'
import './styles/pages.css'

/** Reads "#/docs/linux" as the docs page, opened at its Linux chapter. */
function readHash(): { route: RouteId; chapter?: string } {
  const [raw, chapter] = window.location.hash.replace(/^#\/?/, '').split('/')
  const match = NAV_ITEMS.find((item) => item.id === raw)
  return { route: match?.id ?? 'home', chapter }
}

export default function App() {
  const [{ route, chapter }, setPlace] = useState(readHash)
  const [downloadOpen, setDownloadOpen] = useState(false)
  const [downloadPlatform, setDownloadPlatform] = useState<
    PlatformAsset['id'] | undefined
  >(undefined)

  const openDownload = (platform?: PlatformAsset['id']) => {
    setDownloadPlatform(platform)
    setDownloadOpen(true)
  }

  const navigate = (next: RouteId) => {
    setPlace({ route: next })
    window.location.hash = next === 'home' ? '#/' : `#/${next}`
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    const onHashChange = () => {
      const place = readHash()
      setPlace(place)
      if (!place.chapter) window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    const page = NAV_ITEMS.find((item) => item.id === route)
    document.title =
      route === 'home' ? 'Owlmic' : `${page?.label ?? ''} | Owlmic`
  }, [route])

  useEffect(() => {
    if (!downloadOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDownloadOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [downloadOpen])

  return (
    <div className="site-shell">
      <Navbar
        activeRoute={route}
        onNavigate={navigate}
        onOpenDownload={() => openDownload()}
      />

      <main className="page-main">
        {route === 'home' && (
          <HomePage onOpenDownload={openDownload} onNavigate={navigate} />
        )}
        {route === 'playground' && (
          <PlaygroundPage onOpenDownload={() => openDownload()} />
        )}
        {route === 'docs' && (
          <DocsPage
            chapter={chapter}
            onChapter={(id) =>
              window.history.replaceState(null, '', `#/docs/${id}`)
            }
          />
        )}
        {route === 'contribution' && <ContributionPage />}
        {route === 'versions' && <VersionsPage />}
      </main>

      <Footer day={route === 'home' || route === 'contribution'} />

      {downloadOpen && (
        <DownloadModal
          initialPlatform={downloadPlatform}
          onClose={() => setDownloadOpen(false)}
          onNavigate={navigate}
        />
      )}
    </div>
  )
}
