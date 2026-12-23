# Operating PC Tray

## Opening & pairing from the tray

1. **Click the Owl Tray Icon (Windows) or Run `owlmic` (Linux)** — Open the Windows taskbar flyout (`< 15 ms` native Win32 Direct2D launch, no Chromium runtime) or use interactive CLI / native pairing dialogs on Linux.
2. **Verify Paired Phones** — Pending phones show a **4-digit safety code**. Confirm both devices display the exact same digits and click approve (or block).
3. **Control Any Stream Live** — Toggle Camera, Mic, Speaker, or audio sliders from your desktop; Hive Mind pushes every state change directly to your phone.

## PC tray flyout architecture

```svg
<svg viewBox="0 0 640 240" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="PC tray flyout layout diagram">
  <rect x="200" y="10" width="240" height="220" rx="14" fill="#000000" stroke="#4b4b54" stroke-width="1.5"/>
  <rect x="212" y="22" width="216" height="42" rx="8" fill="#0c0c0e" stroke="#2e2e35"/>
  <text x="224" y="40" fill="#ffffff" font-size="12" font-weight="600" font-family="Inter, sans-serif">DESKTOP-PC · 192.168.x.x</text>
  <text x="224" y="56" fill="#9a9aa0" font-size="11" font-family="JetBrains Mono, monospace">USB Debugging · Copy IP</text>

  <rect x="212" y="70" width="216" height="104" rx="8" fill="#0c0c0e" stroke="#2e2e35"/>
  <text x="320" y="114" fill="#ffffff" font-size="13" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">Active Canvas</text>
  <text x="320" y="136" fill="#9a9aa0" font-size="11" text-anchor="middle" font-family="Inter, sans-serif">PC List · Mic DSP · Camera Preview</text>

  <rect x="212" y="182" width="216" height="36" rx="8" fill="#121216" stroke="#2e2e35"/>
  <text x="320" y="204" fill="#ffffff" font-size="11" text-anchor="middle" font-family="JetBrains Mono, monospace">Link | Cam | Mic | Spk | Help</text>
</svg>
```

## Flyout tools & behaviors

- **Tooltip Health Indicator**: Hovering the tray icon reveals connection state and whether Windows drivers are healthy or report **"Needs a repair"**.
- **Device & IP Header**: Displays your PC hostname, copyable LAN IP addresses (`tcp :7653`), active paired phone, and previously seen devices.
- **Connection Drawer**: Toggle **USB Debugging**, **USB Tethering**, **Wi-Fi**, or **Bluetooth** independently on the server and refresh nearby listeners.
- **Mic Waveform & DSP Controls**: Displays real-time voice level meters alongside synced sliders for Noise Reduction (`0–10`), Gain (`-12` to `+12 dB`), Auto Level, and Voice Isolation.
- **Camera Framing & Ratio**: Switch aspect ratios (`Full`, `16:9`, `4:3`, `2:1`, `1:1`, `1:2`, `3:4`, `9:16`), **Fill** vs **Fit** cropping, lens flip, mirror, and local preview toggle.
- **Speaker Loopback (`speaker.quietPc`)**: When Speaker streaming turns on, Owlmic automatically mutes your PC's local speakers so playback goes exclusively to your phone without echoing in the room. To keep them playing, right-click the Owlmic tray icon and uncheck **Quiet PC speakers**; unmuting Windows yourself while Speaker runs also keeps it unmuted.
