import quickstartMd from '../docs/01-quickstart.md?raw'
import featuresMd from '../docs/02-features-architecture.md?raw'
import usingPhoneMd from '../docs/03-using-phone.md?raw'
import usingPcMd from '../docs/04-using-pc.md?raw'
import allSettingsMd from '../docs/05-all-settings.md?raw'
import pairingMd from '../docs/06-pairing-connections.md?raw'
import windowsMd from '../docs/07-windows.md?raw'
import linuxMd from '../docs/08-linux.md?raw'
import androidMd from '../docs/09-android.md?raw'
import protocolMd from '../docs/10-protocol-security.md?raw'
import troubleshootingMd from '../docs/11-troubleshooting-build.md?raw'

export interface DocsSection {
  id: string
  label: string
  title: string
  markdown: string
}

export const DOC_SECTIONS: ReadonlyArray<DocsSection> = [
  {
    id: 'quickstart',
    label: 'Quick Start',
    title: 'Quick Start',
    markdown: quickstartMd,
  },
  {
    id: 'how-it-works',
    label: 'How It Works & Features',
    title: 'How It Works & Features',
    markdown: featuresMd,
  },
  {
    id: 'using-phone',
    label: 'Operating Phone UI',
    title: 'Operating the Android App',
    markdown: usingPhoneMd,
  },
  {
    id: 'using-pc',
    label: 'Operating PC Tray',
    title: 'Operating the PC Companion',
    markdown: usingPcMd,
  },
  {
    id: 'all-settings',
    label: 'All Settings',
    title: 'All Settings Reference',
    markdown: allSettingsMd,
  },
  {
    id: 'pairing-connections',
    label: 'Pairing & Carriers',
    title: 'Pairing & Connection Levels',
    markdown: pairingMd,
  },
  {
    id: 'windows',
    label: 'Windows Setup',
    title: 'Windows Installation & Drivers',
    markdown: windowsMd,
  },
  {
    id: 'linux',
    label: 'Linux Setup',
    title: 'Linux PipeWire & V4L2 Setup',
    markdown: linuxMd,
  },
  {
    id: 'android',
    label: 'Android Setup',
    title: 'Android APK & Battery Setup',
    markdown: androidMd,
  },
  {
    id: 'protocol',
    label: 'Protocol & Security',
    title: 'Wire Protocol & Encryption',
    markdown: protocolMd,
  },
  {
    id: 'troubleshooting-build',
    label: 'Troubleshooting & Build',
    title: 'Troubleshooting & Building from Source',
    markdown: troubleshootingMd,
  },
]
