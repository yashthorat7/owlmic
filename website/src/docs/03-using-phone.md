# Using the phone app

The quickest way to learn the screen is to press it. The [playground](#/playground) has a practice copy.

## Every day

1. **Open Owlmic on Android**: Unlock your phone and open **Owlmic** (or tap the persistent service notification).
2. **Wait for Auto-Connect**: The app reconnects within seconds using your fastest permitted transport (`USB` -> `Wi-Fi` -> `Bluetooth`).
3. **Turn On What You Need**: `Camera`, `Mic`, and `Speaker` start **OFF** every time, for privacy. Tap any bottom tile to begin streaming.

## What you can press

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
