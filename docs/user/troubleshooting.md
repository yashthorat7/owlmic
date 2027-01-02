# Troubleshooting

This guide provides practical solutions for common connection, audio, camera, and driver issues.

---

## 1. Repairing Virtual Drivers & Firewall Rules

If the Owlmic tray tooltip reports **"Owlmic · Needs a repair"**, or if Owlmic Mic, Owlmic Cam, or discovery fails after a Windows update:
1. Re-run `Owlmic-Setup-1.2.1.exe` (which performs a clean driver reinstall, camera registration, and firewall setup), **or** run the repair commands from `%ProgramFiles%\Owlmic` in an **Administrator** PowerShell terminal:
   ```powershell
   & "$env:ProgramFiles\Owlmic\setup-audio-device.ps1" -Silent
   & "$env:ProgramFiles\Owlmic\owlmic.exe" --register-camera
   ```
2. When prompted by Windows User Account Control (UAC), click **Yes** to allow:
   - Re-installing the virtual audio cable driver and re-applying `Owlmic Mic` / `Owlmic Bridge` names.
   - Re-registering Owlmic Cam (`owlmic_vcam.dll` on Windows 11 or `softcam.dll` on Windows 10) via `owlmic.exe --register-camera`.
   - Ensuring inbound Windows Defender Firewall rules allow TCP port 7653 and UDP ports 7654/7655.

---

## 2. Connection & Discovery Issues

### "Looking for your PC" / "Open Owlmic on your PC"
- **Ensure Owlmic is running on Windows**: Check that the Owl icon appears in the bottom-right tray near the clock.
- **Check Wi-Fi Network**: Both phone and PC must be connected to the same Wi-Fi router.
  - If your router has **Guest Mode** or **Client Isolation** enabled, devices cannot see each other. Switch to the primary network.
  - Ensure Windows network profile is set to **Private**, not Public.
- **Direct IP Pairing**:
  - In Owlmic PC tray panel, view **This PC's addresses** (e.g., `192.168.1.145`).
  - In the Android app, tap the connection tile (top right) -> `+` (**Add PC by address**) -> enter the IP address.

### USB Connection Not Recognized
- **USB Tethering**: If plugged in via USB cable, enable **USB tethering** on your Android phone under `Settings -> Network & Internet -> Hotspot & tethering`.
- **USB Debugging**: If using ADB, verify your PC recognizes the device by running `adb devices` in a terminal. Make sure you tap **Always allow from this computer** on the phone screen.

---

## 3. Audio / Microphone Issues

### No Sound in Meeting Apps (Discord, Zoom, Teams)
1. Verify the microphone is turned **ON** in the Owlmic Android app (the Mic icon is solid/unslashed and the audio waveform bounces when you speak).
2. In your meeting app's settings, ensure the input device is set to **Owlmic Mic (Owlmic)**, not "Default Device".
3. Check Windows Sound Settings:
   - Open `Settings -> System -> Sound -> Input`.
   - Ensure **Owlmic Mic** volume is set to 100%.

### Robotic or Stuttering Audio Over Wi-Fi
- Wi-Fi congestion or interference can cause packet loss.
- Switch to a 5 GHz Wi-Fi band or connect via USB cable for zero jitter.

### The Other Side Hears Themselves (Echo)
- This happens when the phone plays the call (the **Speaker** tile) and its mic picks it up again.
- Keep **Voice isolation** on in the mic settings (tap the live microphone waveform to open): it cancels the phone's own sound out of the mic, and turns the mic down when only that sound reaches it.
- Headphones on the phone remove the echo completely.

### Windows Goes Mute When Speaker Turns On
- This is **Quiet PC speakers**: while Speaker plays on your phone, Owlmic mutes the PC so the sound doesn't come out of both, and unmutes it when Speaker stops.
- To keep the PC playing, right-click the Owlmic icon in the tray (with a phone connected) and uncheck **Quiet PC speakers**.
- Unmuting Windows yourself while Speaker runs also works: Owlmic leaves the mute alone until Speaker next starts.

### System / Master Mute Behavior
- Windows system/master mute silences the speaker audio streamed to your phone.
- Owlmic's own **Quiet PC speakers** mute is tracked separately, so it mutes only your PC speakers without silencing playback on your phone.

### Feedback Loop When Monitor Turns Off (`CABLE Input`)
- When HDMI or monitor sleep causes Windows to switch the default playback device to `Owlmic Bridge` / `CABLE Input`, Owlmic skips muting the virtual bridge endpoint.
- It also silences loopback capture while the virtual bridge is the default output, resuming automatically once a physical output device returns.

### Your Voice Is Too Quiet or Too Loud
- Keep **Auto level** on (tap the live microphone waveform to open): it brings your voice to the same loudness whether you sit close to the phone or a few metres away.
- If it is still not right for your meeting app, use the **Volume** slider in the mic settings (it applies on top of Auto level).

---

## 4. Camera / Video Issues

### "Owlmic Cam" Shows Black Screen or Placeholder
- The placeholder screen (centered Owlmic owl symbol on black) is displayed whenever the camera is turned **OFF** on your phone.
- Tap the **Camera** tile on your phone to turn it ON.
- If prompted, ensure you have granted Android camera permissions.

### Camera Not Showing in Windows 11 Apps
- Windows 11 uses the modern Media Foundation virtual camera (`owlmic_vcam.dll`). If an app does not see **Owlmic Cam**, run `owlmic.exe --register-camera` as Administrator (or re-run the installer) to refresh the registration.

---

## 5. Background Streaming Stops Unexpectedly

If streaming stops after locking your phone or putting it in your pocket:
- Android battery savers often terminate background sockets.
- Go to Android **Settings** -> **Apps** -> **Owlmic** -> **Battery** -> Select **Unrestricted**.
