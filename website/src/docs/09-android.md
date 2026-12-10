# Android Setup

## Installing & granting permissions

1. **Install `Owlmic-v1.2.0.apk`** — Download the APK and grant _Install unknown apps_ when prompted (Android 8.0+ / API 26+).
2. **Allow Media & Connection Prompts** — Accept microphone, camera, nearby Bluetooth (Android 12+), and persistent notification permissions so foreground services remain responsive.
3. **Set Battery Usage to Unrestricted** — Disable aggressive Android background sleep (`Settings -> Apps -> Owlmic -> Battery -> Unrestricted`) so calls never cut out when the screen turns off.

## Required Android permissions

| Permission           | Purpose                                               | Scope                                |
| :------------------- | :---------------------------------------------------- | :----------------------------------- |
| `RECORD_AUDIO`       | Low-latency Oboe/AAudio mic capture                   | Captured only when Mic tile is ON    |
| `CAMERA`             | CameraX `1080p60` hardware video feed                 | Captured only when Camera tile is ON |
| `POST_NOTIFICATIONS` | Foreground media status with `Pause Mic` & `Stop All` | Local tray notification              |
| `BLUETOOTH_CONNECT`  | Level 4 automatic RFCOMM audio failover (Android 12+) | Only when Bluetooth carrier enabled  |
| `ACCESS_WIFI_STATE`  | Level 3 local LAN discovery (`UDP :7654`)             | Strictly local subnet broadcast      |
