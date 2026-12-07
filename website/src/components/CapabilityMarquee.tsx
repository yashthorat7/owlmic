interface MarqueeCardData {
  id: string
  label: string
  image: string
}

const ROW_TOP: ReadonlyArray<MarqueeCardData> = [
  {
    id: 'usb-adb',
    label: 'Sub-10 ms USB Debugging',
    image: '/infographics/card-01.jpg',
  },
  {
    id: 'usb-tether',
    label: 'Plug-and-play USB Tethering',
    image: '/infographics/card-02.jpg',
  },
  {
    id: 'wifi-lan',
    label: 'Local Wi-Fi, zero cloud',
    image: '/infographics/card-03.jpg',
  },
  {
    id: 'bluetooth',
    label: 'Automatic Bluetooth backup',
    image: '/infographics/card-04.jpg',
  },
  {
    id: 'camera-1080p',
    label: '1080p60 webcam & framing',
    image: '/infographics/card-05.jpg',
  },
  {
    id: 'mic-48khz',
    label: '48 kHz RNNoise microphone',
    image: '/infographics/card-06.jpg',
  },
]

const ROW_BOTTOM: ReadonlyArray<MarqueeCardData> = [
  {
    id: 'speaker-loopback',
    label: 'PC speaker audio loopback',
    image: '/infographics/card-07.jpg',
  },
  {
    id: 'make-before-break',
    label: 'Zero-drop cable switching',
    image: '/infographics/card-08.jpg',
  },
  {
    id: 'p256-tofu',
    label: '4-digit P-256 device pairing',
    image: '/infographics/card-09.jpg',
  },
  {
    id: 'aes-gcm',
    label: 'AES-256-GCM wireless crypto',
    image: '/infographics/card-10.jpg',
  },
  {
    id: 'rust-core',
    label: 'Under 4 MB Rust & Direct2D',
    image: '/infographics/card-11.jpg',
  },
  {
    id: 'win-linux',
    label: 'Native Windows & Linux drivers',
    image: '/infographics/card-12.jpg',
  },
]

function MarqueeRow({
  items,
  reverse = false,
}: {
  items: ReadonlyArray<MarqueeCardData>
  reverse?: boolean
}) {
  return (
    <div className="marquee-row">
      <div
        className={`marquee-track ${reverse ? 'marquee-track--reverse' : ''}`}
      >
        {[0, 1].map((dup) => (
          <div
            className="marquee-group"
            key={dup}
            aria-hidden={dup === 1 || undefined}
          >
            {items.map((item) => (
              <article className="marquee-card" key={`${dup}-${item.id}`}>
                <img
                  className="marquee-art"
                  src={item.image}
                  alt={dup === 0 ? item.label : ''}
                  loading="lazy"
                  decoding="async"
                />
                <p className="marquee-sentence">{item.label}</p>
              </article>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function CapabilityMarquee() {
  return (
    <section className="marquee-section" aria-label="Capabilities">
      <MarqueeRow items={ROW_TOP} />
      <MarqueeRow items={ROW_BOTTOM} reverse />
    </section>
  )
}
