# Pairing & Carriers

## First-time TOFU pairing workflow

1. **Discover & Initiate** — Open Owlmic on both PC and phone. Tap your PC name on Android (or tap `+` and enter the IP shown in the PC tray).
2. **Generate Session Code** — Both endpoints perform a NIST `P-256` Diffie-Hellman key exchange and derive a matching **4-digit safety code** (HKDF-SHA256).
3. **Verify & Approve** — Confirm both screens show identical digits, then click **Approve** on your PC tray (`120,000 ms` approval timeout).
4. **Auto-Reconnect Forever** — Both public keys are stored locally in the Trust-On-First-Use (TOFU) list. Future sessions verify cryptographically with zero manual prompts.

## Four-tier connection ladder

| Priority | Level             | Transport                                      | Typical Latency                     | Encryption          |
| :------: | :---------------- | :--------------------------------------------- | :---------------------------------- | :------------------ |
|  **1**   | **USB Debugging** | USB via `adb reverse` (`TCP :7653`)            | `< 10 ms` (PCM + `1080p60`)         | Direct hardware bus |
|  **2**   | **USB Tethering** | Virtual NDIS/RNDIS (`TCP :7653` + `UDP :7655`) | `< 15 ms` (PCM + `1080p60`)         | Local USB interface |
|  **3**   | **Wi-Fi (LAN)**   | Local Router / Hotspot (`UDP :7654/:7655`)     | `< 25 ms` (Opus + `1080p60`)        | **AES-256-GCM**     |
|  **4**   | **Bluetooth**     | RFCOMM Serial Profile                          | `~45 ms` (Audio only, Opus 24 kbps) | **AES-256-GCM**     |

## Make-before-break switching

```svg
<svg viewBox="0 0 720 150" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Make before break carrier switch diagram">
  <rect x="20" y="22" width="164" height="36" rx="8" fill="#0c0c0e" stroke="#2e2e35" stroke-width="1.5"/>
  <text x="102" y="45" fill="#9a9aa0" font-size="12" text-anchor="middle" font-family="Inter, sans-serif">Active: Wi-Fi (UDP :7655)</text>

  <rect x="20" y="88" width="164" height="36" rx="8" fill="#0c0c0e" stroke="#ffffff" stroke-width="1.5"/>
  <text x="102" y="111" fill="#ffffff" font-size="12" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">Probe: USB Plugged In</text>

  <path d="M184 40 H330 L376 74" stroke="#9a9aa0" stroke-width="1.5" stroke-dasharray="4 4"/>
  <path d="M184 106 H330 L376 74 H526" stroke="#ffffff" stroke-width="2"/>

  <circle cx="376" cy="74" r="16" fill="#121216" stroke="#ffffff" stroke-width="1.5"/>
  <text x="376" y="78" fill="#ffffff" font-size="11" font-weight="600" text-anchor="middle" font-family="JetBrains Mono, monospace">SW</text>

  <rect x="526" y="50" width="174" height="48" rx="8" fill="#121216" stroke="#4b4b54" stroke-width="1.5"/>
  <text x="613" y="71" fill="#ffffff" font-size="12" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">USB Active (&lt; 10 ms)</text>
  <text x="613" y="89" fill="#9a9aa0" font-size="11" text-anchor="middle" font-family="Inter, sans-serif">Zero dropped audio/video frames</text>
</svg>
```

- **Instant Promotion**: Plugging in a USB cable validates the wired socket in the background before sending a `SWITCH` frame.
- **Unplug Failover**: Removing USB while streaming falls back immediately to Wi-Fi, then Bluetooth (`5s` timeout if all IP links are absent) to keep voice alive.
- **Anti-Flap Hysteresis**: Flaky links trigger a `10-second` cooldown timer before promotion is retried, preventing rapid oscillation.
