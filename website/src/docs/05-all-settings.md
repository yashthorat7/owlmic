# All Settings

Every configurable key is defined once in `shared/design/settings.json` (`owlmic.json` on Desktop, Preferences DataStore on Android). Changes sync live in both directions over `CONTROL_SETTINGS` (`0x01`).

## Microphone & speaker (`settings.json`)

| Setting ID           | Values                               | Default | Shown On   | Effect                                                                |
| :------------------- | :----------------------------------- | :------ | :--------- | :-------------------------------------------------------------------- |
| `mic.noiseReduction` | `0 – 10`                             | `5`     | Phone & PC | RNNoise background noise suppression strength (`0` disables DSP)      |
| `mic.volume`         | `-12, -9, -6, -3, 0, 3, 6, 9, 12` dB | `0`     | Phone & PC | Manual output trim gain applied after Auto Level                      |
| `mic.isolation`      | `on` / `off`                         | `on`    | Phone & PC | Acoustic echo gating against phone speaker playback                   |
| `mic.autoLevel`      | `on` / `off`                         | `on`    | Phone & PC | Automatic Gain Control keeping voice consistent across distance       |
| `speaker.quietPc`    | `on` / `off`                         | `on`    | PC         | Mutes desktop speakers automatically when Speaker loopback is enabled |

## Camera (`settings.json`)

| Setting ID           | Values                                                    | Default | Shown On   | Effect                                                                |
| :------------------- | :-------------------------------------------------------- | :------ | :--------- | :-------------------------------------------------------------------- |
| `camera.lens`        | `front` / `back`                                          | `front` | Phone & PC | Switches active Android CameraX sensor                                |
| `camera.quality`     | `auto`, `480p`, `720p`, `1080p`                           | `auto`  | Phone & PC | Stream resolution cap (`auto` adapts dynamically to active carrier)   |
| `camera.frameRate`   | `24`, `30`, `60` fps                                      | `60`    | Phone & PC | Target CameraX frame capture and H.264 encoder cadence                |
| `camera.orientation` | `auto`, `landscape`, `portrait`                           | `auto`  | Phone      | Locks capture aspect vs following device gravity sensor               |
| `camera.ratio`       | `full`, `16:9`, `4:3`, `2:1`, `1:1`, `1:2`, `3:4`, `9:16` | `full`  | Phone & PC | Crops/frames virtual camera output ratio                              |
| `camera.framing`     | `fill` / `fit`                                            | `fit`   | PC         | `fit` adds blurred letterbox fill; `fill` crops edge-to-edge          |
| `camera.mirror`      | `on` / `off`                                              | `on`    | Phone & PC | Mirrors local preview horizontally (`Owlmic Cam` remains upright)     |
| `camera.hidePreview` | `on` / `off`                                              | `off`   | Phone & PC | Hides on-device preview surfaces to save OLED battery while streaming |

## Transport & general (`settings.json`)

| Setting ID                | Values           | Default | Shown On   | Effect                                                            |
| :------------------------ | :--------------- | :------ | :--------- | :---------------------------------------------------------------- |
| `audio.speakerLoopback`   | `on` / `off`     | `on`    | Phone & PC | Enables system audio capture loopback when Speaker tile is active |
| `connection.usbDebugging` | `on` / `off`     | `on`    | Phone & PC | Permits Level 1 USB Debugging (`adb reverse`) transport           |
| `connection.usbTethering` | `on` / `off`     | `on`    | Phone & PC | Permits Level 2 USB Tethering (`NDIS/RNDIS`) IP transport         |
| `connection.wifi`         | `on` / `off`     | `on`    | Phone & PC | Permits Level 3 LAN UDP discovery and encrypted Wi-Fi streaming   |
| `connection.bluetooth`    | `on` / `off`     | `on`    | Phone & PC | Permits Level 4 RFCOMM low-bandwidth audio fallback               |
| `general.theme`           | `dark` / `light` | `dark`  | Desktop    | UI palette selection (OLED `#000000` dark theme default)          |
