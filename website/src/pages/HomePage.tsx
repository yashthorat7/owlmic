import { CapabilityMarquee } from '../components/CapabilityMarquee'
import { PlatformIcon } from '../components/PlatformIcon'
import { PLATFORM_ASSETS, type PlatformAsset } from '../data/releases'
import type { RouteId } from '../routes'

interface HomePageProps {
  onNavigate: (route: RouteId) => void
  onOpenDownload: (platform?: PlatformAsset['id']) => void
}

export function HomePage({ onNavigate, onOpenDownload }: HomePageProps) {
  return (
    <div className="home-stack">
      <div className="container">
        <section className="hero" aria-labelledby="hero-title">
          <h1 id="hero-title" className="hero-title">
            Your phone is your PC’s
            <br />
            mic, camera and speaker.
          </h1>

          <div
            className="hero-downloads"
            aria-label="Download for your platform"
          >
            {PLATFORM_ASSETS.map((asset) => (
              <button
                key={asset.id}
                type="button"
                className="hero-dl-card"
                onClick={() => onOpenDownload(asset.id)}
              >
                <span className="icon-box">
                  <PlatformIcon platform={asset.id} size={18} />
                </span>
                <span className="hero-dl-text">
                  <span className="row-title">{asset.shortLabel}</span>
                  <span className="row-sub">{asset.meta}</span>
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="video-frame"
            aria-label="Open interactive playground"
            onClick={() => onNavigate('playground')}
          >
            <span className="video-dots" aria-hidden="true" />
            <img
              src="/icon.svg"
              className="video-owl"
              width={148}
              height={148}
              alt=""
              aria-hidden="true"
            />
            <span className="video-play-btn" aria-hidden="true">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M8 5.5v13l10.5-6.5L8 5.5z" />
              </svg>
            </span>
          </button>
        </section>
      </div>

      <CapabilityMarquee />
    </div>
  )
}
