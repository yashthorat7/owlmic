<div align="center">
  <br />

  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/brand-lockup-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/brand-lockup-light.svg" />
    <img src="shared/assets/readme/brand-lockup-dark.svg" alt="Owlmic" width="340" />
  </picture>

  <br /><br />

  <p><strong>Turn your Android phone into a studio mic, 1080p60 webcam, and speaker for your PC.</strong></p>
  <p>Local-first over USB or WiFi &mdash; zero cloud servers, zero accounts, under 4&nbsp;MB on desktop.</p>

  <p>
    <a href="https://github.com/diveshpatil9104/owlmic/releases"><img src="https://img.shields.io/github/v/release/diveshpatil9104/owlmic?style=flat-square&label=release&color=141416&labelColor=0A0A0A" alt="Latest Release" /></a>
    <a href="https://github.com/diveshpatil9104/owlmic/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/diveshpatil9104/owlmic/ci.yml?branch=main&style=flat-square&label=CI&color=141416&labelColor=0A0A0A" alt="CI Status" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/diveshpatil9104/owlmic?style=flat-square&color=141416&labelColor=0A0A0A" alt="MIT License" /></a>
    <a href="#supported-devices--os"><img src="https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20Android-141416?style=flat-square&labelColor=0A0A0A" alt="Platforms: Windows, Linux, Android" /></a>
    <a href="https://github.com/diveshpatil9104/owlmic/stargazers"><img src="https://img.shields.io/github/stars/diveshpatil9104/owlmic?style=flat-square&color=141416&labelColor=0A0A0A" alt="GitHub Stars" /></a>
    <a href="https://github.com/diveshpatil9104/owlmic/releases"><img src="https://img.shields.io/github/downloads/diveshpatil9104/owlmic/total?style=flat-square&color=141416&labelColor=0A0A0A" alt="Total Downloads" /></a>
  </p>

  <p>
    <a href="#quick-start"><strong>Download v1.2.1</strong></a>
    &nbsp;&middot;&nbsp;
    <a href="#architecture--wire-protocol-v3">Architecture</a>
    &nbsp;&middot;&nbsp;
    <a href="docs/README.md">Docs</a>
    &nbsp;&middot;&nbsp;
    <a href="docs/CHANGELOG.md">Changelog</a>
    &nbsp;&middot;&nbsp;
    <a href="https://owlmic.com">Website</a>
    &nbsp;&middot;&nbsp;
    <a href="https://github.com/diveshpatil9104/owlmic/discussions">Discussions</a>
  </p>
</div>

<br />

<p align="center">
  <img src="shared/assets/readme/hero-phone.png" alt="Owlmic Android client" height="420" />
  <img src="shared/assets/readme/hero-pc.png" alt="Owlmic Windows Direct2D flyout" height="350" />
</p>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/metric-1-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/metric-1-light.svg" />
    <img src="shared/assets/readme/metric-1-dark.svg" alt="Under 4 MB Win32 installer" width="156" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/metric-2-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/metric-2-light.svg" />
    <img src="shared/assets/readme/metric-2-dark.svg" alt="Under 10 ms USB audio latency" width="156" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/metric-3-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/metric-3-light.svg" />
    <img src="shared/assets/readme/metric-3-dark.svg" alt="Under 15 MB idle RAM in Rust" width="156" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/metric-4-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/metric-4-light.svg" />
    <img src="shared/assets/readme/metric-4-dark.svg" alt="1080p60 native virtual camera" width="156" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/metric-5-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/metric-5-light.svg" />
    <img src="shared/assets/readme/metric-5-dark.svg" alt="Local P2P with P-256 and AES-GCM" width="156" />
  </picture>
</p>

<br />

<div align="center">
  <video src="https://github.com/user-attachments/assets/9c19bdb4-6c7e-4889-ac40-da6f4b09c21d" width="820" controls autoplay muted loop playsinline></video>
</div>

<br />

---

## Capabilities

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/cap-1-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/cap-1-light.svg" />
    <img src="shared/assets/readme/cap-1-dark.svg" alt="1080p60 VCam: CameraX OpenGL into MediaCodec H.264 and NV12 ring" width="268" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/cap-2-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/cap-2-light.svg" />
    <img src="shared/assets/readme/cap-2-dark.svg" alt="Studio Audio DSP: 48 kHz Oboe capture with RNNoise gate and drift lock" width="268" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/cap-3-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/cap-3-light.svg" />
    <img src="shared/assets/readme/cap-3-dark.svg" alt="Zero-Drop Ladder: Plug in USB mid-call to upgrade off Wi-Fi seamlessly" width="268" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/cap-4-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/cap-4-light.svg" />
    <img src="shared/assets/readme/cap-4-dark.svg" alt="Speaker Loopback: Routes PC system audio to phone speaker or earbuds" width="268" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/cap-5-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/cap-5-light.svg" />
    <img src="shared/assets/readme/cap-5-dark.svg" alt="Local P2P Trust: NIST P-256 TOFU pairing and AES-256-GCM with zero cloud" width="268" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/cap-6-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/cap-6-light.svg" />
    <img src="shared/assets/readme/cap-6-dark.svg" alt="Pure Native Core: Win32 Direct2D and Rust threads with zero WebViews" width="268" />
  </picture>
</p>

<br />

<details>
<summary><strong>See how Owlmic stacks up against WO Mic, DroidCam, and AudioRelay</strong></summary>
<br />

| What You Get | Owlmic | WO Mic | DroidCam | AudioRelay |
| :--- | :--- | :--- | :--- | :--- |
| **Devices Included** | **Mic + 1080p60 Cam + Speaker** | Mic only | Camera (Mic paid) | Mic and Speaker only |
| **App Footprint** | **Under 4 MB (Rust + Direct2D)** | ~25 MB + drivers | ~35 MB | ~50 MB (Electron / Java) |
| **Wired Audio Latency** | **Under 10 ms (48 kHz PCM)** | 20 to 40 ms | 30 to 50 ms | 15 to 25 ms |
| **Switching Networks** | **Seamless automatic failover** | Manual reconnect | Manual reconnect | Manual reconnect |
| **Privacy** | **100% local, zero tracking** | Shows ads / closed source | Shows ads / watermark | Closed source / telemetry |
| **Price &amp; License** | **Free &amp; Open Source (MIT)** | Ads / Paid Pro | 480p cap on free tier | Freemium / Paid |

</details>

---

## Supported Devices &amp; OS

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/os-win-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/os-win-light.svg" />
    <img src="shared/assets/readme/os-win-dark.svg" alt="Windows 10 and 11: Owlmic Mic WASAPI, Owlmic Cam MF VCam DLL and DirectShow, Direct2D Tray" width="268" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/os-linux-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/os-linux-light.svg" />
    <img src="shared/assets/readme/os-linux-dark.svg" alt="Linux x86_64: PipeWire audio source, v4l2loopback video device, CLI and native dialogs, systemd service" width="268" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/os-android-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/os-android-light.svg" />
    <img src="shared/assets/readme/os-android-dark.svg" alt="Android 8.0+: Oboe and AAudio 48 kHz capture, CameraX GPU OpenGL, MediaCodec H.264" width="268" />
  </picture>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Works_With-OBS_Studio-0A0A0A?style=flat-square&labelColor=141416" alt="Works with OBS Studio" />
  <img src="https://img.shields.io/badge/Discord-0A0A0A?style=flat-square" alt="Discord" />
  <img src="https://img.shields.io/badge/Zoom-0A0A0A?style=flat-square" alt="Zoom" />
  <img src="https://img.shields.io/badge/Microsoft_Teams-0A0A0A?style=flat-square" alt="Microsoft Teams" />
  <img src="https://img.shields.io/badge/Google_Meet-0A0A0A?style=flat-square" alt="Google Meet" />
  <img src="https://img.shields.io/badge/Skype-0A0A0A?style=flat-square" alt="Skype" />
  <img src="https://img.shields.io/badge/Audacity_%26_DAWs-0A0A0A?style=flat-square" alt="Audacity and DAWs" />
</p>

---

## Architecture &amp; Wire Protocol v3

<p>Vertical signal flow from the Android client through the encrypted Wire Protocol v3 carrier ladder to the Rust desktop core and virtual OS audio/video devices. See the <a href="docs/technical/architecture.md">architecture overview</a> and <a href="docs/technical/protocol.md">Wire Protocol v3 spec</a>.</p>

<br />

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/architecture-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/architecture-light.svg" />
    <img src="shared/assets/readme/architecture-dark.svg" alt="Owlmic vertical monochrome architecture diagram showing signal flow from the Android client through the Wire Protocol v3 carrier ladder to the Rust desktop server and virtual mic, cam, and speaker loopback devices" width="840" />
  </picture>
</div>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/proto-control-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/proto-control-light.svg" />
    <img src="shared/assets/readme/proto-control-dark.svg" alt="Control Frame TCP 7653: u8 type, u24 BE length, JSON payload" width="268" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/proto-media-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/proto-media-light.svg" />
    <img src="shared/assets/readme/proto-media-dark.svg" alt="Media Datagram UDP 7655: 10-byte header with 16B AES-GCM tag" width="268" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/assets/readme/proto-trust-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="shared/assets/readme/proto-trust-light.svg" />
    <img src="shared/assets/readme/proto-trust-dark.svg" alt="Zero-trust local crypto: NIST P-256, HKDF-SHA256, AES-GCM, 64-pkt replay guard" width="268" />
  </picture>
</p>

<br />

| Priority | Carrier | Latency | Audio &amp; Video | Security | Best For |
| :---: | :--- | :---: | :--- | :--- | :--- |
| **1** | **USB Debugging** (`adb reverse`) | `< 10 ms` | 48 kHz PCM &middot; 1080p60 | P-256 Handshake | Streaming, studio recording, and gaming |
| **2** | **USB Tethering** (RNDIS / NCM) | `< 15 ms` | 48 kHz PCM &middot; 1080p60 | P-256 Handshake | Everyday plug and play wired connection |
| **3** | **WiFi LAN / Hotspot** | `< 25 ms` | Opus 48 kbps + FEC &middot; 1080p60 | AES-256-GCM | Moving freely around your desk or room |
| **4** | **Bluetooth RFCOMM** | `~45 ms` | Opus 24 kbps (audio only) | AES-256-GCM | Wireless audio backup when WiFi drops |

---

## Tech Stack

<p align="center">
  <img src="https://img.shields.io/badge/Rust_2024-0A0A0A?style=flat-square&logo=rust&logoColor=white" alt="Rust 2024" />
  <img src="https://img.shields.io/badge/Kotlin-0A0A0A?style=flat-square&logo=kotlin&logoColor=white" alt="Kotlin" />
  <img src="https://img.shields.io/badge/Jetpack_Compose-0A0A0A?style=flat-square&logo=jetpackcompose&logoColor=white" alt="Jetpack Compose" />
  <img src="https://img.shields.io/badge/C%2B%2B_Oboe-0A0A0A?style=flat-square&logo=cplusplus&logoColor=white" alt="C++ Oboe" />
  <img src="https://img.shields.io/badge/Win32_Direct2D-0A0A0A?style=flat-square&logo=windows&logoColor=white" alt="Win32 Direct2D" />
  <img src="https://img.shields.io/badge/PipeWire_%26_V4L2-0A0A0A?style=flat-square&logo=linux&logoColor=white" alt="Linux PipeWire and V4L2" />
</p>

| Subsystem | Stack | How It Runs Under the Hood |
| :--- | :--- | :--- |
| **Desktop Core** | Rust 2024 (13 workspace crates) | Supervised `std::thread` hubs with bounded `owlmic-hub` mailboxes and zero Tokio in core |
| **Desktop UI** | Win32 Direct2D / GDI &middot; Linux CLI &amp; Native Dialogs | Windows opens in under 15 ms with zero Electron/WebViews; Linux runs headless or interactive with native pairing prompts |
| **Virtual Hardware** | WASAPI &middot; Win11 MF (`owlmic_vcam.dll`) &middot; Win10 DS &middot; PipeWire &middot; `v4l2loopback` | Lock free atomic NV12 shared ring buffer and native `MFCreateVirtualCamera` |
| **Android Client** | Kotlin &middot; Jetpack Compose &middot; C++ JNI | Pure `#000000` OLED UI, zero allocation Oboe/AAudio capture, and CameraX with OpenGL ES |
| **Media &amp; DSP** | `libopus` &middot; `nnnoiseless` (RNNoise) &middot; Hardware `MediaCodec` | Adaptive jitter buffer, `±0.2%` cubic drift resampler, and `KEEP_ONLY_LATEST` video |
| **Protocol &amp; Trust** | Wire Protocol v3 &middot; NIST P-256 &middot; HKDF-SHA256 &middot; AES-256-GCM | Canonical JSON and binary framing verified by shared cross platform test vectors |

---

## Quick Start

| Platform | Package | Notes |
| :--- | :--- | :--- |
| **Windows 10 &amp; 11** | [`Owlmic-Setup-1.2.1.exe`](https://github.com/diveshpatil9104/owlmic/releases/download/v1.2.1/Owlmic-Setup-1.2.1.exe) | Under 4&nbsp;MB installer &mdash; sets up virtual mic, cam, and tray app |
| **Linux Lite (x86_64)** | [`Owlmic-v1.2.1-linux-x86_64-cli.tar.gz`](https://github.com/diveshpatil9104/owlmic/releases/download/v1.2.1/Owlmic-v1.2.1-linux-x86_64-cli.tar.gz) | ~3&nbsp;MB CLI binary + login service; PipeWire/PulseAudio, no extra desktop deps |
| **Linux Desktop (x86_64)** | [`AppImage`](https://github.com/diveshpatil9104/owlmic/releases/download/v1.2.1/Owlmic-v1.2.1-linux-x86_64.AppImage) &middot; [`.deb`](https://github.com/diveshpatil9104/owlmic/releases/download/v1.2.1/Owlmic-v1.2.1-linux-amd64.deb) &middot; [`.rpm`](https://github.com/diveshpatil9104/owlmic/releases/download/v1.2.1/Owlmic-v1.2.1-linux-x86_64.rpm) &middot; [`.tar.gz`](https://github.com/diveshpatil9104/owlmic/releases/download/v1.2.1/Owlmic-v1.2.1-linux-x86_64.tar.gz) | Launcher entry, icon, login service, and native pairing dialogs ([Guide](docs/user/install-linux.md)) |
| **Android 8.0+** | [`Owlmic-v1.2.1.apk`](https://github.com/diveshpatil9104/owlmic/releases/download/v1.2.1/Owlmic-v1.2.1.apk) | Install on phone, connect over USB or WiFi, and approve on PC |

### Linux: Owlmic Lite &amp; Desktop Install

```bash
# Owlmic Lite (minimal ~3 MB terminal UI + login service, zero heavy desktop deps)
curl -fsSL https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh -s -- --lite

# Full Desktop App (adds .desktop launcher, icon, and native pairing dialogs)
curl -fsSL https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh -s -- --desktop

# Using wget instead of curl (swap --lite for --desktop if preferred)
wget -qO- https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh -s -- --lite
```

- **Flags**: `--with-cam` (`ffmpeg` + `v4l2loopback` virtual webcam) &middot; `--with-usb` (`adb` for USB debugging) &middot; `--no-autostart` &middot; `--no-deps` &middot; `--uninstall`
- **Owlmic Lite controls**: Run `owlmic` for the minimal arrow-key menu (**Mic**, **Pair**). Press `Esc` to keep it running in the background or `q` (`owlmic quit`) to stop. Direct commands (`owlmic status`, `owlmic approve`, `owlmic mic on`) work anytime.

<br />

### Connect &amp; Start Streaming

1. **Connect your devices**: Plug in a USB cable (USB Tethering or USB Debugging gives you the fastest wired link) or join the same WiFi network.
2. **Approve once**: Open Owlmic on your phone, match the 4 digit code, and click **Pair (✓)** on Windows (or approve via dialog / `owlmic approve` on Linux).
3. **Pick Owlmic in your apps**: Select **Owlmic Mic** (or `Owlmic_Mic` on Linux) and **Owlmic Cam** inside Discord, OBS Studio, Zoom, Microsoft Teams, or Google Meet.

<br />

<details>
<summary><strong>Build from Source &amp; Verification CLI (<code>scripts/menu.py</code>)</strong></summary>
<br />

Everything for desktop, Android, invariant checks, and packaging runs cleanly through standard library Python 3 (`scripts/menu.py`):

```bash
git clone --recurse-submodules https://github.com/diveshpatil9104/owlmic.git
cd owlmic

# Interactive developer dashboard
python scripts/menu.py

# Direct CLI targets
python scripts/menu.py build windows   # creates releases/Owlmic-Setup-1.2.1.exe
python scripts/menu.py build linux     # creates releases/Owlmic-v1.2.1-linux-x86_64.tar.gz (+ .deb/.rpm/.AppImage on Linux)
python scripts/menu.py build android   # creates releases/Owlmic-v1.2.1.apk
python scripts/menu.py check           # runs invariants, rustfmt, clippy, tests, and Android lint
```

Packaging dependencies (`VB-CABLE` and `softcam.dll`) are pinned with SHA256 hashes in `scripts/packaging/windows/dependencies.json` for reproducible builds. Full prerequisites live in [`docs/technical/building.md`](docs/technical/building.md).

</details>

---

## Documentation

| For Everyday Users | Under the Hood (Technical Specs) |
| :--- | :--- |
| [Install on Windows](docs/user/install-windows.md) &middot; [Linux](docs/user/install-linux.md) &middot; [Android](docs/user/install-android.md) | [System Architecture](docs/technical/architecture.md) &middot; [Transporter](docs/technical/transporter.md) |
| [First Connection &amp; TOFU Pairing](docs/user/first-connection.md) | [Wire Protocol v3](docs/technical/protocol.md) &middot; [Security &amp; Crypto](docs/technical/security.md) |
| [Connection Levels &amp; Switching](docs/user/connection-levels.md) | [Audio &amp; Video Media Pipelines](docs/technical/media.md) |
| [Everyday Use](docs/user/everyday-use.md) &middot; [Troubleshooting](docs/user/troubleshooting.md) | [Virtual Devices](docs/technical/virtual-devices.md) &middot; [Design Language](docs/technical/design-language.md) |

Want to explore more or jump into the code? Browse the full index in [`docs/README.md`](docs/README.md) or read [`CONTRIBUTING.md`](.github/CONTRIBUTING.md) to get involved.

---

<details>
<summary><strong>Star History</strong></summary>
<br />

<div align="center">
  <a href="https://star-history.com/#diveshpatil9104/owlmic&Date">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=diveshpatil9104/owlmic&type=Date&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=diveshpatil9104/owlmic&type=Date" />
      <img alt="Owlmic Star History Chart" src="https://api.star-history.com/svg?repos=diveshpatil9104/owlmic&type=Date" width="100%" />
    </picture>
  </a>
</div>

</details>

<br />

<p align="center">
  Open source under the <a href="LICENSE">MIT License</a>
  &nbsp;&middot;&nbsp;
  <a href="scripts/packaging/windows/THIRD-PARTY-NOTICES.txt">Third party notices (VB-CABLE, softcam, RNNoise, Opus)</a>
  &nbsp;&middot;&nbsp;
  <a href="https://github.com/diveshpatil9104/owlmic/issues">Say hello or report an issue</a>
</p>
