# Virtual Devices & Windows Integration

This document covers how Owlmic creates and manages virtual hardware devices on Windows, including the virtual microphone bridge, Windows 11 Media Foundation camera, Windows 10 DirectShow filter, and the automated repair engine.

---

## 1. Owlmic Mic (Virtual Audio Endpoint)

To make microphone audio available to all Windows applications without requiring complex kernel driver signing, Owlmic employs a dedicated, low-latency audio bridge:

### Driver Architecture
- Owlmic utilizes a high-fidelity virtual audio device driver (VB-Audio virtual cable core) installed in `%ProgramFiles%\Owlmic\driver`.
- During setup, `setup-audio-device.ps1` configures the device and injects custom Windows Property Store keys into the Windows Audio registry (`HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices\Audio`):
  - **Capture Endpoint Name**: `Owlmic Mic`
  - **Render Endpoint Name**: `Owlmic Bridge`
  - **Adapter Name**: `Owlmic` (Windows displays `Owlmic Mic (Owlmic)`)
- The `AudioEndpointBuilder` service is refreshed so Windows applications display **Owlmic Mic** immediately.

### Playback & Feed Loop
- When a phone streams microphone audio to the PC, Owlmic opens a WASAPI exclusive or low-latency shared render client targeting the `Owlmic Bridge` render endpoint.
- Audio played into `Owlmic Bridge` is internally bridged by the driver into the `Owlmic Mic` capture endpoint, where recording applications read it with near-zero latency.

---

## 2. Owlmic Cam (Virtual Camera Architecture)

Owlmic provides dual virtual camera implementations to support both modern and legacy Windows architectures:

```
                      ┌────────────────────────────────────────┐
                      │               owlmic.exe               │
                      │  Decodes H.264 into NV12 / BGR24       │
                      │  Writes into Shared Memory Ring Buffer │
                      └───────────────────┬────────────────────┘
                                          │
                  ┌───────────────────────┴───────────────────────┐
                  ▼                                               ▼
     [ Windows 11 / Media Foundation ]               [ Windows 10 / DirectShow ]
             owlmic_vcam.dll                                 softcam.dll
     Registered via MFCreateVirtualCamera            Registered as DirectShow filter
     CLSID: {7C1E9A3F-5B2D-4E8A-9F41-0C6D2B8E5A17}  CLSID: {AEF3B972-5FA5-4647-9571-358EB472BC9E}
                  │                                               │
                  ▼                                               ▼
          Modern UWP / Web / Desktop Apps                 Legacy 32-bit & Win32 Video Apps
```

### Windows 11: Media Foundation Virtual Camera (`owlmic_vcam.dll`)
- Implemented in `desktop/crates/owlmic-vcam` using Rust and native Windows Media Foundation APIs.
- Registers as a system virtual camera using Windows 11's `MFCreateVirtualCamera` API (`MFVirtualCameraType_SoftwareCameraSource`), loaded dynamically at runtime from `mfsensorgroup.dll` so Windows 10 systems never fail at process startup.
- Streams NV12 frames directly from the shared memory ring buffer into Windows Media Foundation pipelines.
- Delivers 0-based monotonic presentation timestamps (`inner.frame_count * inner.duration`), keyframe clean points (`MFSampleExtension_CleanPoint`), and system reference time (`MFSampleExtension_DeviceReferenceSystemTime`) on every sample for smooth, freeze-free streaming in Chromium WebRTC (Google Meet, Chrome, Edge) and desktop apps (Teams, Zoom).
- Supports instant frame resolution matching (720p, 1080p, 24/30/60 fps) and delivers pristine picture quality in modern browsers and desktop conferencing apps.

### Windows 10: DirectShow Filter (`softcam.dll`)
- A DirectShow capture source filter for backward compatibility on Windows 10 and older 32-bit capture software.
- Receives 1920×1080 BGR24 frames directly from `owlmic.exe` via the `softcam` C API and exposes the standard `IAMStreamConfig` DirectShow interfaces.

### Shared Memory Ring Buffer
- Implemented in `desktop/crates/owlmic-vcam/src/shared.rs`.
- Backed by a named Win32 file mapping (`Global\OwlmicCamFrames`).
- Uses atomic sequence numbers and buffer index pointers to guarantee tear-free reads without locking reader and writer threads.
- If no frame has arrived for 2,000 ms (`STALE_MS`), the reader falls back to a clean placeholder frame showing the centered Owlmic owl symbol on pure black.

---

## 3. The One-Click Repair Engine

Windows driver updates, major OS upgrades, or aggressive registry cleaning can occasionally corrupt audio endpoints or camera COM registrations.

Owlmic embeds an automated repair engine in `desktop/crates/owlmic-devices/src/repair.rs` and `scripts/packaging/windows/setup-audio-device.ps1` (with Linux equivalent device scripts in `scripts/packaging/linux/setup-linux-devices.sh`):
- **Single UAC Elevation**: Running a repair executes one consolidated PowerShell script (`-EncodedCommand`) with Administrator credentials.
- **Actions Performed (for whichever component `DeviceHealth` flags)**:
  1. Runs `setup-audio-device.ps1 -Silent` to reinstall the virtual audio cable driver from `driver/`, clear stale `MMDevices\Audio\Capture` and `Render` overrides, re-apply `Owlmic Mic` / `Owlmic Bridge`, and restart `AudioEndpointBuilder` and `Audiosrv`.
  2. Runs `owlmic.exe --register-camera` to register `owlmic_vcam.dll` (Windows 11 Media Foundation) or `softcam.dll` (Windows 10 DirectShow).
  3. Replaces inbound Windows Defender Firewall rules (`Owlmic TCP` :7653, `Owlmic UDP Beacon` :7654, `Owlmic UDP Media` :7655, and program rule `Owlmic`).
