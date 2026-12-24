# Using the PC app

## Open it and pair

1. **Click the Owl Tray Icon (Windows) or Run `owlmic` (Linux)**: Open the Windows taskbar flyout or use interactive CLI / native pairing dialogs on Linux.
2. **Verify Paired Phones**: Pending phones show a **4-digit safety code**. Confirm both devices display the exact same digits and click approve (or block).
3. **Control Any Stream Live**: Toggle Camera, Mic, Speaker, or audio sliders from your desktop. The phone changes with it.

## What’s in the panel

- **Tooltip Health Indicator**: Hovering the tray icon reveals connection state and whether Windows drivers are healthy or report **"Needs a repair"**.
- **Device & IP Header**: Displays your PC hostname, copyable LAN IP addresses (`tcp :7653`), active paired phone, and previously seen devices.
- **Connection Drawer**: Toggle **USB Debugging**, **USB Tethering**, **Wi-Fi**, or **Bluetooth** independently on the server and refresh nearby listeners.
- **Mic Waveform & DSP Controls**: Displays real-time voice level meters alongside synced sliders for Noise Reduction (`0–10`), Gain (`-12` to `+12 dB`), Auto Level, and Voice Isolation.
- **Camera Framing & Ratio**: Switch aspect ratios (`Full`, `16:9`, `4:3`, `2:1`, `1:1`, `1:2`, `3:4`, `9:16`), **Fill** vs **Fit** cropping, lens flip, mirror, and local preview toggle.
- **Speaker Loopback (`speaker.quietPc`)**: When Speaker streaming turns on, Owlmic automatically mutes your PC's local speakers so playback goes exclusively to your phone without echoing in the room. To keep them playing, right-click the Owlmic tray icon and uncheck **Quiet PC speakers**; unmuting Windows yourself while Speaker runs also keeps it unmuted.
