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
  latest?: boolean
  title: string
  notes: ReadonlyArray<string>
  href: string
}

export const VERSION_HISTORY: ReadonlyArray<VersionRelease> = [
  {
    version: '1.2.1',
    date: '2026-12-23',
    latest: true,
    title: 'Android 8 and 9 fix, Windows panel fixes & Owlmic Lite',
    notes: [
      'Fixed the crash on launch on Android 8 and 9.',
      'The Windows panel stays open after launch until you click outside it, press Esc or click the tray icon.',
      'Added a Quiet PC speakers switch to the Windows tray menu, and unmuting Windows by hand is now respected.',
      'Added Owlmic Lite for Linux, a small terminal app that runs in the background, and kept the mic off the PC speakers.',
    ],
    href: `${RELEASES_URL}/tag/v1.2.1`,
  },
  {
    version: '1.2.0',
    date: '2026-12-10',
    title: 'Universal Linux runtime, static packages & Wi-Fi speaker stability',
    notes: [
      'Implemented PipeWire/PulseAudio virtual mic and speaker loopback, YUYV v4l2loopback camera, interactive CLI/daemon mode, and native Linux pairing dialogs.',
      'Added static x86_64 musl Linux packages (.tar.gz, .deb, .rpm, AppImage) and universal one-line install.sh script.',
      'Raised Wi-Fi speaker Opus minimum bitrate floor to 48 kbps and widened jitter buffering stability.',
      'Polished Help & Privacy views across Android and Windows, updated notification icon, and launched the redesigned docs site.',
    ],
    href: `${RELEASES_URL}/tag/v1.2.0`,
  },
  {
    version: '1.1.4',
    date: '2026-12-03',
    title: 'Windows 10 VCam compatibility & mirror fix',
    notes: [
      'Loads Windows 11 Media Foundation APIs dynamically so Windows 10 starts cleanly.',
      'Aligns horizontal camera mirroring across phone and PC virtual camera previews.',
      'Sets camera.mirror default to on in shared settings.',
    ],
    href: `${RELEASES_URL}/tag/v1.1.4`,
  },
  {
    version: '1.1.0',
    date: '2026-11-28',
    title: 'USB ADB cleanup & mid-stream carrier recovery',
    notes: [
      'Hardened Windows ADB process-tree cleanup with Job Objects and bounded timeouts.',
      'Improved Oboe speaker burst sync and WASAPI loopback queue headroom.',
      'Keeps the virtual camera active across Wi-Fi to USB carrier switches.',
    ],
    href: `${RELEASES_URL}/tag/v1.1.0`,
  },
  {
    version: '1.0.0',
    date: '2026-11-28',
    title: 'Linux companion, OLED Bento UI & Hive Mind sync',
    notes: [
      'Added Linux PipeWire virtual mic, v4l2loopback camera, and systemd service.',
      'Unified the OLED Bento UI across Android Compose and Win32 Direct2D.',
      'Added bidirectional settings sync, RNNoise voice isolation, and Opus speaker loopback.',
    ],
    href: `${RELEASES_URL}/tag/v1.0.0`,
  },
  {
    version: '0.1.0',
    date: '2026-09-30',
    title: 'Initial release: Rust core & Wire Protocol v3',
    notes: [
      'Built the supervised Rust server and Android Oboe + CameraX client.',
      'Added 4-tier carrier switching across USB Debugging, Tethering, Wi-Fi, and Bluetooth.',
      'Implemented NIST P-256 TOFU pairing and AES-256-GCM wireless media encryption.',
    ],
    href: `${RELEASES_URL}/tag/v0.1.0`,
  },
]
