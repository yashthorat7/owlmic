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

function readHashRoute(): RouteId {
  const raw = window.location.hash.replace(/^#\/?/, '')
  const match = NAV_ITEMS.find((item) => item.id === raw)
  return match ? match.id : 'home'
}

export default function App() {
  const [route, setRoute] = useState<RouteId>(readHashRoute)
  const [downloadOpen, setDownloadOpen] = useState(false)
  const [downloadPlatform, setDownloadPlatform] = useState<
    PlatformAsset['id'] | undefined
  >(undefined)

  const openDownload = (platform?: PlatformAsset['id']) => {
    setDownloadPlatform(platform)
    setDownloadOpen(true)
  }

  const navigate = (next: RouteId) => {
    setRoute(next)
    window.location.hash = next === 'home' ? '#/' : `#/${next}`
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    const onHashChange = () => {
      setRoute(readHashRoute())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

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
        floating={route === 'home'}
        onNavigate={navigate}
        onOpenDownload={() => openDownload()}
      />

      <main
        className={`page-main ${route === 'playground' ? 'page-main--flush' : ''} ${route === 'home' ? 'page-main--bleed' : ''}`}
      >
        {route === 'home' && (
          <HomePage onOpenDownload={openDownload} onNavigate={navigate} />
        )}
        {route === 'playground' && <PlaygroundPage />}
        {route === 'docs' && (
          <div className="container">
            <DocsPage />
          </div>
        )}
        {route === 'contribution' && (
          <div className="container">
            <ContributionPage />
          </div>
        )}
        {route === 'versions' && (
          <div className="container">
            <VersionsPage />
          </div>
        )}
      </main>

      <Footer day={route === 'home'} />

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
