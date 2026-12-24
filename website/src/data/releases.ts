export const VERSION = '1.2.1'
export const REPO_URL = 'https://github.com/diveshpatil9104/owlmic'
export const RELEASES_URL = `${REPO_URL}/releases`
export const LINUX_INSTALL_SH =
  'https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh'
export const LINUX_CURL_CMD = `curl -fsSL ${LINUX_INSTALL_SH} | sh`
export const LINUX_WGET_CMD = `wget -qO- ${LINUX_INSTALL_SH} | sh`

export interface LinuxFormatLink {
  label: string
  hint: string
  href: string
}

export const LINUX_FORMATS: ReadonlyArray<LinuxFormatLink> = [
  {
    label: 'Lite',
    hint: 'Terminal only',
    href: `${RELEASES_URL}/download/v${VERSION}/Owlmic-v${VERSION}-linux-x86_64-cli.tar.gz`,
  },
  {
    label: 'AppImage',
    hint: 'Any distro',
    href: `${RELEASES_URL}/download/v${VERSION}/Owlmic-v${VERSION}-linux-x86_64.AppImage`,
  },
  {
    label: '.deb',
    hint: 'Debian / Ubuntu',
    href: `${RELEASES_URL}/download/v${VERSION}/Owlmic-v${VERSION}-linux-amd64.deb`,
  },
  {
    label: '.rpm',
    hint: 'Fedora / openSUSE',
    href: `${RELEASES_URL}/download/v${VERSION}/Owlmic-v${VERSION}-linux-x86_64.rpm`,
  },
  {
    label: '.tar.gz',
    hint: 'Static musl',
    href: `${RELEASES_URL}/download/v${VERSION}/Owlmic-v${VERSION}-linux-x86_64.tar.gz`,
  },
]

export interface PlatformAsset {
  id: 'windows' | 'linux' | 'android'
  platform: string
  shortLabel: string
  file: string
  meta: string
  href: string
}

export const PLATFORM_ASSETS: ReadonlyArray<PlatformAsset> = [
  {
    id: 'windows',
    platform: 'Windows 10 / 11 (x86_64)',
    shortLabel: 'Windows',
    file: `Owlmic-Setup-${VERSION}.exe`,
    meta: 'Installer · < 4 MB',
    href: `${RELEASES_URL}/download/v${VERSION}/Owlmic-Setup-${VERSION}.exe`,
  },
  {
    id: 'linux',
    platform: 'Linux (x86_64)',
    shortLabel: 'Linux',
    file: `Owlmic-v${VERSION}-linux-x86_64.tar.gz`,
    meta: 'Static binary · All distros',
    href: `${RELEASES_URL}/download/v${VERSION}/Owlmic-v${VERSION}-linux-x86_64.tar.gz`,
  },
  {
    id: 'android',
    platform: 'Android 8.0+ (APK)',
    shortLabel: 'Android APK',
    file: `Owlmic-v${VERSION}.apk`,
    meta: 'Oboe + CameraX',
    href: `${RELEASES_URL}/download/v${VERSION}/Owlmic-v${VERSION}.apk`,
  },
]

export interface VersionRelease {
  version: string
  date: string
  title: string
  notes: ReadonlyArray<string>
  href: string
}

export const VERSION_HISTORY: ReadonlyArray<VersionRelease> = [
  {
    version: '1.2.1',
    date: '2026-12-23',
    title: 'Fixes for Android 8 and 9, and a calmer Windows panel',
    notes: [
      'Owlmic no longer crashes when you open it on Android 8 or 9.',
      'The Windows panel stays open until you click outside it, press Esc or click the tray icon.',
      'You can turn off Quiet PC speakers in the Windows tray menu. If you unmute Windows yourself, Owlmic leaves it that way.',
      'Owlmic Lite is new for Linux: a small terminal app that runs in the background.',
      'On Linux, your mic no longer plays through the PC’s own speakers.',
    ],
    href: `${RELEASES_URL}/tag/v1.2.1`,
  },
  {
    version: '1.2.0',
    date: '2026-12-11',
    title: 'Linux, for real',
    notes: [
      'Mic, camera and speaker all work on Linux, from the desktop or the terminal.',
      'One command installs it on most distros. There’s also an AppImage, .deb, .rpm and .tar.gz.',
      'Speaker sounds better over Wi-Fi and copes better with a shaky connection.',
      'Help and Privacy are easier to read in both apps.',
    ],
    href: `${RELEASES_URL}/tag/v1.2.0`,
  },
  {
    version: '1.1.4',
    date: '2026-12-05',
    title: 'Camera fixes',
    notes: [
      'Owlmic Cam is no longer flipped the wrong way round.',
      'The PC app starts on Windows 10 PCs that don’t have the newer camera parts.',
      'Little Flower reported both of these.',
    ],
    href: `${RELEASES_URL}/tag/v1.1.4`,
  },
  {
    version: '1.1.0',
    date: '2026-11-28',
    title: 'Steadier connections',
    notes: [
      'The camera keeps going when you move between Wi-Fi and USB.',
      'Speaker sound is smoother.',
      'USB closes down properly when you quit Owlmic on Windows.',
    ],
    href: `${RELEASES_URL}/tag/v1.1.0`,
  },
  {
    version: '1.0.0',
    date: '2026-11-28',
    title: 'The first full release',
    notes: [
      'A new name. Until now it was called Mikey.',
      'Your phone became a speaker for the PC too.',
      'The first build for Linux.',
      'One black and white look on the phone and the PC. Change a setting on one and the other follows.',
    ],
    href: `${RELEASES_URL}/tag/v1.0.0`,
  },
  {
    version: '0.1.0',
    date: '2026-09-30',
    title: 'The first preview',
    notes: [
      'An Android phone as a mic and webcam for a Windows PC, over USB, Wi-Fi or Bluetooth.',
      'No account and no cloud, from the first day.',
    ],
    href: `${RELEASES_URL}/tag/v0.1.0`,
  },
]
