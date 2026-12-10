# Quick Start

## Get started

1. **Install on Desktop & Phone** — Run `Owlmic-Setup-1.2.0.exe` on Windows, install via CLI (`curl -fsSL https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh`) or `.AppImage`/`.deb`/`.rpm`/`.tar.gz` on Linux, then install `Owlmic-v1.2.0.apk` on Android 8.0+.
2. **Connect & Pair** — Plug in a USB cable for sub-10 ms wired transport or join the same Wi-Fi router and verify the 4-digit P-256 pairing code on your PC tray.
3. **Select Devices in Apps** — Pick `Owlmic Mic` as your microphone and `Owlmic Cam` as your webcam in Discord, OBS Studio, Zoom, Teams, Meet, or Camera.
4. **Toggle Capture Live** — Audio, camera, and speaker start muted by default. Tap any tile on your phone or click the PC tray flyout — both sides sync immediately.

## System overview

```svg
<svg viewBox="0 0 720 210" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Owlmic client server transport diagram">
  <rect x="16" y="24" width="184" height="162" rx="12" fill="#0c0c0e" stroke="#4b4b54" stroke-width="1.5"/>
  <text x="108" y="54" fill="#ffffff" font-size="14" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">Android Phone</text>
  <text x="108" y="76" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="Inter, sans-serif">Client (OwlmicService)</text>
  <rect x="34" y="96" width="148" height="24" rx="6" fill="#121216" stroke="#2e2e35"/>
  <text x="108" y="112" fill="#ffffff" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">AAudio 48 kHz + RNNoise</text>
  <rect x="34" y="128" width="148" height="24" rx="6" fill="#121216" stroke="#2e2e35"/>
  <text x="108" y="144" fill="#ffffff" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">CameraX 1080p60 H.264</text>

  <line x1="200" y1="68" x2="254" y2="68" stroke="#ffffff" stroke-width="1.5"/>
  <line x1="200" y1="105" x2="254" y2="105" stroke="#9a9aa0" stroke-width="1.5"/>
  <line x1="200" y1="142" x2="254" y2="142" stroke="#9a9aa0" stroke-width="1.5" stroke-dasharray="4 4"/>

  <rect x="254" y="34" width="212" height="142" rx="12" fill="#0c0c0e" stroke="#2e2e35" stroke-width="1.5"/>
  <text x="360" y="60" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">4-Tier Auto-Switching Link</text>
  <text x="360" y="88" fill="#ffffff" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">1. USB ADB (TCP :7653)</text>
  <text x="360" y="110" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">2. USB Tether (UDP :7655)</text>
  <text x="360" y="132" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">3. Wi-Fi LAN (AES-256-GCM)</text>
  <text x="360" y="154" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">4. Bluetooth RFCOMM</text>

  <line x1="466" y1="68" x2="520" y2="68" stroke="#ffffff" stroke-width="1.5"/>
  <line x1="466" y1="105" x2="520" y2="105" stroke="#9a9aa0" stroke-width="1.5"/>
  <line x1="466" y1="142" x2="520" y2="142" stroke="#9a9aa0" stroke-width="1.5" stroke-dasharray="4 4"/>

  <rect x="520" y="24" width="184" height="162" rx="12" fill="#0c0c0e" stroke="#4b4b54" stroke-width="1.5"/>
  <text x="612" y="54" fill="#ffffff" font-size="14" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">PC Companion</text>
  <text x="612" y="76" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="Inter, sans-serif">Server (Windows / Linux)</text>
  <rect x="538" y="96" width="148" height="24" rx="6" fill="#121216" stroke="#2e2e35"/>
  <text x="612" y="112" fill="#ffffff" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">Owlmic Mic + Loopback</text>
  <rect x="538" y="128" width="148" height="24" rx="6" fill="#121216" stroke="#2e2e35"/>
  <text x="612" y="144" fill="#ffffff" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">Owlmic Cam (NV12 60fps)</text>
</svg>
```

> **Role invariant**: Your Android phone is always the **client** and your PC is always the **server** (`TCP :7653`, `UDP :7654/:7655`). Every media and control packet stays strictly local — never routed through external servers.

## Select Owlmic in your apps

| App                     | Audio Input                         | Video Source                         |
| :---------------------- | :---------------------------------- | :----------------------------------- |
| **Discord**             | `Owlmic Mic (Owlmic)`               | `Owlmic Cam`                         |
| **OBS Studio**          | Audio Input Capture -> `Owlmic Mic` | Video Capture Device -> `Owlmic Cam` |
| **Zoom / Teams / Meet** | Microphone -> `Owlmic Mic`          | Camera -> `Owlmic Cam`               |
| **Windows Camera**      | —                                   | Switch camera -> `Owlmic Cam`        |
