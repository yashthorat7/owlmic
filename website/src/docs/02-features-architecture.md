# How it works

Your phone is always the **client** and your PC is always the **server** (`TCP :7653`, `UDP :7654/:7655`). Sound, picture and settings stay on your own network or cable. They never pass through a server on the internet.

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

## What each part does

- **Microphone**: Captures hardware-timed AAudio/Oboe audio at `48,000 Hz` in `10 ms` packets (`480` samples) with real-time RNNoise suppression, automatic gain leveling, voice isolation (echo gating), and `-12 dB` to `+12 dB` trim.
- **Webcam**: Streams CameraX hardware H.264 video (`24` / `30` / `60` fps, `auto` / `480p` / `720p` / `1080p`) into native PC virtual camera drivers (`Owlmic Cam`).
- **Speaker**: Captures system playback audio via WASAPI (Windows) or PipeWire (Linux) and streams it to your phone speaker or earbuds. On Windows it can mute the PC speakers at the same time (`speaker.quietPc`).
- **Switching links**: Moves from Wi-Fi or Bluetooth to USB on its own. It checks that the cable works in the background first, then moves the streams over.
- **Settings on both sides**: Every switch and slider stays the same on the phone and the PC.
- **Encryption**: Pairing uses NIST P-256 keys and a 4-digit code you compare by eye, and all wireless media is encrypted with `AES-256-GCM`.

## The path of sound and picture

```svg
<svg viewBox="0 0 720 220" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Owlmic media pipeline diagram">
  <rect x="20" y="20" width="210" height="52" rx="10" fill="#0c0c0e" stroke="#2e2e35" stroke-width="1.5"/>
  <text x="125" y="42" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">Phone Mic (AAudio)</text>
  <text x="125" y="60" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">48 kHz PCM / Opus</text>

  <rect x="20" y="84" width="210" height="52" rx="10" fill="#0c0c0e" stroke="#2e2e35" stroke-width="1.5"/>
  <text x="125" y="106" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">Phone Cam (CameraX)</text>
  <text x="125" y="124" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">H.264 1200 B slices</text>

  <rect x="20" y="148" width="210" height="52" rx="10" fill="#0c0c0e" stroke="#2e2e35" stroke-width="1.5"/>
  <text x="125" y="170" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">Phone Speaker Out</text>
  <text x="125" y="188" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">Oboe playback burst</text>

  <path d="M230 46 H490" stroke="#ffffff" stroke-width="1.5"/>
  <path d="M230 110 H490" stroke="#ffffff" stroke-width="1.5"/>
  <path d="M490 174 H230" stroke="#9a9aa0" stroke-width="1.5" stroke-dasharray="5 4"/>

  <rect x="300" y="34" width="120" height="152" rx="10" fill="#121216" stroke="#4b4b54" stroke-width="1.5"/>
  <text x="360" y="76" fill="#ffffff" font-size="12" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">Rust Core</text>
  <text x="360" y="98" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">RNNoise DSP</text>
  <text x="360" y="118" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">Jitter Buffer</text>
  <text x="360" y="138" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">NV12 Frame</text>
  <text x="360" y="158" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">AES-256-GCM</text>

  <rect x="490" y="20" width="210" height="52" rx="10" fill="#0c0c0e" stroke="#2e2e35" stroke-width="1.5"/>
  <text x="595" y="42" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">Owlmic Mic</text>
  <text x="595" y="60" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">WASAPI / PipeWire</text>

  <rect x="490" y="84" width="210" height="52" rx="10" fill="#0c0c0e" stroke="#2e2e35" stroke-width="1.5"/>
  <text x="595" y="106" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">Owlmic Cam</text>
  <text x="595" y="124" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">MF / DirectShow / V4L2</text>

  <rect x="490" y="148" width="210" height="52" rx="10" fill="#0c0c0e" stroke="#2e2e35" stroke-width="1.5"/>
  <text x="595" y="170" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">System Audio Capture</text>
  <text x="595" y="188" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">WASAPI / PipeWire Loopback</text>
</svg>
```

## Ports and numbers

| Parameter                | Value                    | Description                                                  |
| :----------------------- | :----------------------- | :----------------------------------------------------------- |
| **TCP Control Port**     | `7653`                   | Bidirectional JSON control framing and USB ADB media stream  |
| **UDP Discovery Port**   | `7654`                   | LAN multicast/broadcast discovery (`OWLMIC?3` / `OWLMIC!3`)  |
| **UDP Media Port**       | `7655`                   | Low-latency encrypted datagrams over Wi-Fi and USB tethering |
| **Audio Sample Rate**    | `48,000 Hz`              | `10 ms` intervals (`480` samples; `20 ms` over Bluetooth)    |
| **Max Video Packet**     | `1,200 bytes`            | MTU-safe H.264 slice chunk (`<= 1,232 bytes` UDP packet)     |
| **Heartbeat / Timeouts** | `1,000 ms` / `2.5–3.5 s` | Fast link failure detection with automatic carrier failover  |
