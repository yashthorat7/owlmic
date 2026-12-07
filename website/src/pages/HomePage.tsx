import { CapabilityMarquee } from '../components/CapabilityMarquee'
import { LaunchVideo } from '../components/LaunchVideo'
import { PlatformIcon } from '../components/PlatformIcon'
import { PLATFORM_ASSETS, type PlatformAsset } from '../data/releases'

interface HomePageProps {
  onOpenDownload: (platform?: PlatformAsset['id']) => void
}

export function HomePage({ onOpenDownload }: HomePageProps) {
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

          <LaunchVideo />
        </section>
      </div>

      <CapabilityMarquee />
    </div>
  )
}
