# Protocol & Security

## Privacy-first guarantees

- **Zero Telemetry & Zero Cloud**: No accounts, no crash analytics, no STUN/TURN relays. Discovery and media stay inside USB or your local subnet.
- **Hardware Sensors Off by Default**: Every session starts with Mic, Camera, and Speaker switched **OFF**. Neither side can remotely capture audio/video without your paired key and active session.
- **Per-Device Blocking**: Rejecting or blocking a phone/PC immediately drops active links and ignores all future discovery probes until explicitly unblocked.

## Cryptographic handshake & framing

```svg
<svg viewBox="0 0 720 170" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="P-256 and AES-256-GCM handshake diagram">
  <rect x="18" y="34" width="150" height="96" rx="10" fill="#0c0c0e" stroke="#2e2e35" stroke-width="1.5"/>
  <text x="93" y="66" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">1. NIST P-256 ECDH</text>
  <text x="93" y="88" fill="#9a9aa0" font-size="11" text-anchor="middle" font-family="JetBrains Mono, monospace">Ephemeral + Identity</text>
  <text x="93" y="106" fill="#9a9aa0" font-size="11" text-anchor="middle" font-family="JetBrains Mono, monospace">TOFU Pinning</text>

  <path d="M168 82 H204" stroke="#ffffff" stroke-width="1.5"/>

  <rect x="204" y="34" width="150" height="96" rx="10" fill="#0c0c0e" stroke="#2e2e35" stroke-width="1.5"/>
  <text x="279" y="66" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">2. HKDF-SHA256</text>
  <text x="279" y="88" fill="#9a9aa0" font-size="11" text-anchor="middle" font-family="JetBrains Mono, monospace">4-digit safety code</text>
  <text x="279" y="106" fill="#9a9aa0" font-size="11" text-anchor="middle" font-family="JetBrains Mono, monospace">256-bit session keys</text>

  <path d="M354 82 H390" stroke="#ffffff" stroke-width="1.5"/>

  <rect x="390" y="34" width="150" height="96" rx="10" fill="#0c0c0e" stroke="#2e2e35" stroke-width="1.5"/>
  <text x="465" y="66" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">3. AES-256-GCM</text>
  <text x="465" y="88" fill="#9a9aa0" font-size="11" text-anchor="middle" font-family="JetBrains Mono, monospace">96-bit nonce + Seq</text>
  <text x="465" y="106" fill="#9a9aa0" font-size="11" text-anchor="middle" font-family="JetBrains Mono, monospace">Replay sliding window</text>

  <path d="M540 82 H576" stroke="#ffffff" stroke-width="1.5"/>

  <rect x="576" y="34" width="126" height="96" rx="10" fill="#121216" stroke="#4b4b54" stroke-width="1.5"/>
  <text x="639" y="68" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">Proto v3</text>
  <text x="639" y="90" fill="#9a9aa0" font-size="11" text-anchor="middle" font-family="JetBrains Mono, monospace">24 B Header</text>
  <text x="639" y="108" fill="#9a9aa0" font-size="11" text-anchor="middle" font-family="JetBrains Mono, monospace">&lt;= 1 MiB frame</text>
</svg>
```

## Wire Protocol v3 frame types

| Type   | Name                 | Carrier            | Payload Format                                                |
| :----- | :------------------- | :----------------- | :------------------------------------------------------------ |
| `0x01` | `CONTROL_JSON`       | TCP / RFCOMM       | JSON command, capability sync, pairing, `SWITCH`, settings    |
| `0x10` | `MEDIA_MIC_PCM`      | USB ADB / Tether   | Raw `48 kHz` signed 16-bit PCM microphone frames              |
| `0x11` | `MEDIA_MIC_OPUS`     | Wi-Fi / Bluetooth  | Opus compressed low-latency microphone packets                |
| `0x20` | `MEDIA_SPEAKER_PCM`  | USB ADB / Tether   | Raw `48 kHz` stereo desktop loopback audio                    |
| `0x21` | `MEDIA_SPEAKER_OPUS` | Wi-Fi / Bluetooth  | Opus compressed system speaker loopback audio                 |
| `0x30` | `MEDIA_VIDEO_H264`   | TCP / UDP `1200 B` | MTU-safe H.264 NAL slice chunks (`NV12` on virtual cam)       |
| `0x3F` | `KEEPALIVE`          | TCP / UDP          | Heartbeat probe (`1,000 ms`) driving carrier switch decisions |
