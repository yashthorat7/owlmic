# Fixing problems

- **`"Owlmic · Needs a repair"` (Windows)**: Re-run `Owlmic-Setup-1.2.1.exe` or execute `setup-audio-device.ps1 -Silent` and `owlmic.exe --register-camera` in Administrator PowerShell.
- **`"Looking for your PC"` on Wi-Fi**: Switch Windows network profile from Public to **Private**, disable router AP/Client Isolation, or tap `+` (**Add PC by address**) in Android's Link drawer (`192.168.x.x`).
- **USB Debugging Not Connecting**: Enable Developer Options -> **USB debugging**, run `adb devices` to trigger the RSA trust dialog, and tap **Always allow from this computer**.
- **Voice Echo During Calls**: Keep `mic.isolation` ON when using the phone speaker (`Mic settings` sheet by tapping the live waveform), or plug earphones into the phone.
- **Too Quiet / Clipping Speech**: Keep `mic.autoLevel` ON so distance changes normalize automatically, then fine-tune `mic.volume` (`-12` to `+12 dB`).
- **Screen-Off Disconnects**: Set Android `Settings -> Apps -> Owlmic -> Battery -> Unrestricted`.
- **Black Webcam Screen (`Owl Placeholder`)**: Intentional privacy curtain whenever Android Camera tile is **OFF** or camera permission is missing.
