# Operating Phone UI

## Daily startup sequence

1. **Open Owlmic on Android** — Unlock your phone and open **Owlmic** (or tap the persistent service notification).
2. **Wait for Auto-Connect** — The app reconnects within seconds using your fastest permitted transport (`USB` -> `Wi-Fi` -> `Bluetooth`).
3. **Enable Required Streams** — `Camera`, `Mic`, and `Speaker` default to **OFF** on every launch for privacy. Tap any bottom tile to begin streaming.

## Phone dashboard layout

```svg
<svg viewBox="0 0 640 240" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Android phone interface diagram">
  <rect x="200" y="10" width="240" height="220" rx="22" fill="#000000" stroke="#4b4b54" stroke-width="1.5"/>
  <rect x="212" y="24" width="132" height="28" rx="6" fill="#0c0c0e" stroke="#2e2e35"/>
  <text x="278" y="42" fill="#ffffff" font-size="12" font-weight="600" text-anchor="middle" font-family="JetBrains Mono, monospace">OWLMIC</text>
  <rect x="350" y="24" width="36" height="28" rx="6" fill="#0c0c0e" stroke="#2e2e35"/>
  <text x="368" y="42" fill="#ffffff" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">?</text>
  <rect x="392" y="24" width="36" height="28" rx="6" fill="#0c0c0e" stroke="#2e2e35"/>
  <text x="410" y="42" fill="#ffffff" font-size="12" text-anchor="middle" font-family="JetBrains Mono, monospace">@</text>

  <rect x="212" y="58" width="216" height="114" rx="10" fill="#0c0c0e" stroke="#2e2e35"/>
  <text x="320" y="106" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">Preview &amp; Waveform Stage</text>
  <text x="320" y="128" fill="#9a9aa0" font-size="11" text-anchor="middle" font-family="Inter, sans-serif">Tap waveform -> Mic sheet · Top-right -> Hide/Mirror/Flip</text>

  <rect x="212" y="178" width="68" height="36" rx="8" fill="#121216" stroke="#2e2e35"/>
  <text x="246" y="200" fill="#ffffff" font-size="11" text-anchor="middle" font-family="Inter, sans-serif">Camera</text>
  <rect x="286" y="178" width="68" height="36" rx="8" fill="#121216" stroke="#2e2e35"/>
  <text x="320" y="200" fill="#ffffff" font-size="11" text-anchor="middle" font-family="Inter, sans-serif">Mic</text>
  <rect x="360" y="178" width="68" height="36" rx="8" fill="#121216" stroke="#2e2e35"/>
  <text x="394" y="200" fill="#ffffff" font-size="11" text-anchor="middle" font-family="Inter, sans-serif">Speaker</text>
</svg>
```

## Controls & gestures

- **Camera, Mic & Speaker Tiles**: Tap any bottom tile to enable or disable its hardware stream. All three remain dimmed until connected to your PC.
- **Mic Settings Sheet (Tap Waveform)**: Shows a full-canvas waveform (or floating bottom capsule when camera is active). Tap it to adjust:
  - **Voice Isolation**: Suppresses sound coming out of your phone speaker so callers never hear echo.
  - **Auto Level**: Normalizes speech volume whether the phone sits next to you or across a desk.
  - **Noise Reduction (`0–10`)**: Slides from `0` (raw signal) up to strong RNNoise background filtering.
  - **Gain (`-12` to `+12 dB`)**: Applies trim after auto leveling in `3 dB` steps (`0 dB` default).
- **Camera Controls**: Starts on front camera with your local view mirrored (`camera.mirror`), while the PC virtual webcam receives the unmirrored upright frame. Tap top-right overlays to **Hide Preview** (`camera.hidePreview`), **Mirror**, or **Flip Front/Back**.
- **Link Tile (`@`)**: Displays the active carrier (`Wi-Fi`, `USB Debugging`, `USB Tethering`, `Bluetooth`) or gently pulses while searching. Tap it to view paired PCs, add a PC by IP (`+`), block/unblock a computer, trigger **Reconnect**, or toggle allowed carriers.
- **Help (`?`) & Landscape Rotation**: Access the 3-step setup guide, credits, privacy policy, and app version. Rotating the phone sideways keeps tiles stationary while cleanly rotating preview overlays and sheets.
- **Notification Controls**: Active sessions keep a foreground notification offering **Pause Mic** and **Stop All**.
