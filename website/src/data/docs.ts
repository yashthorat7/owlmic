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
import buildingMd from '../docs/12-building.md?raw'
import { parseMarkdown } from './markdown'

export const DOC_GROUPS = ['Install', 'Use it', 'Look inside'] as const

const page = (
  id: string,
  group: (typeof DOC_GROUPS)[number],
  title: string,
  markdown: string,
) => ({ id, group, title, nodes: parseMarkdown(markdown) })

export const DOC_SECTIONS = [
  page('quickstart', 'Install', 'Quick start', quickstartMd),
  page('windows', 'Install', 'Windows', windowsMd),
  page('linux', 'Install', 'Linux', linuxMd),
  page('android', 'Install', 'Android', androidMd),
  page('using-phone', 'Use it', 'The phone app', usingPhoneMd),
  page('using-pc', 'Use it', 'The PC app', usingPcMd),
  page('pairing-connections', 'Use it', 'Connections', pairingMd),
  page('all-settings', 'Use it', 'Every setting', allSettingsMd),
  page('troubleshooting', 'Use it', 'Fixing problems', troubleshootingMd),
  page('how-it-works', 'Look inside', 'How it works', featuresMd),
  page('protocol', 'Look inside', 'Security', protocolMd),
  page('building', 'Look inside', 'Build it yourself', buildingMd),
]
