import { useRef } from 'react'
import { LaunchVideo } from '../components/LaunchVideo'
import type { PlatformAsset } from '../data/releases'
import { CableScene } from '../landing/CableScene'
import { DawnScene } from '../landing/DawnScene'
import { Farewell, PeopleSection, StartSection } from '../landing/DaySections'
import { EyeScene } from '../landing/EyeScene'
import { MicScene } from '../landing/MicScene'
import { SpeakerScene } from '../landing/SpeakerScene'
import type { RouteId } from '../routes'
import '../styles/landing.css'

interface HomePageProps {
  onOpenDownload: (platform?: PlatformAsset['id']) => void
  onNavigate: (route: RouteId) => void
}

export function HomePage({ onOpenDownload, onNavigate }: HomePageProps) {
  const video = useRef<HTMLElement>(null)

  return (
    <div className="lp">
      <EyeScene
        onOpenDownload={onOpenDownload}
        onWatch={() =>
          video.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      />
      <MicScene />
      <SpeakerScene />
      <CableScene />
      <section
        ref={video}
        className="lp-video"
        aria-label="Owlmic in 32 seconds"
      >
        <LaunchVideo />
      </section>
      <DawnScene />
      <div className="lp-day">
        <StartSection onOpenDownload={onOpenDownload} />
        <PeopleSection onNavigate={onNavigate} />
        <Farewell />
      </div>
    </div>
  )
}
