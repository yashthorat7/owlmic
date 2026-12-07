# Windows Setup

## Installing on Windows 10 & 11

1. **Run the Installer** — Launch `Owlmic-Setup-1.1.4.exe` (`< 4 MB`). SmartScreen may pause on unsigned community binaries — click **More info -> Run anyway**.
2. **Approve Virtual Drivers (UAC)** — Accept elevation so the installer registers `Owlmic Mic` (VB-Cable WASAPI endpoint), `Owlmic Cam` (`owlmic_vcam.dll` on Windows 11 / `softcam.dll` DirectShow on Windows 10), and Defender firewall ports (`TCP :7653`, `UDP :7654/:7655`).
3. **Verify System Tray** — Look for the Owl icon in the bottom-right taskbar corner (hidden icons arrow if collapsed).

## Driver repair & clean uninstall

- **Self-Heal Repair**: If Windows Update resets virtual audio/camera registrations (`Owlmic · Needs a repair`), re-run `Owlmic-Setup-1.1.4.exe` or run elevated PowerShell:

```powershell
& "$env:ProgramFiles\Owlmic\setup-audio-device.ps1" -Silent
& "$env:ProgramFiles\Owlmic\owlmic.exe" --register-camera
```

- **Clean Removal**: Uninstall via `Settings -> Apps -> Installed apps -> Owlmic`. Uninstalling automatically stops background services, deregisters `owlmic_vcam.dll` / `softcam.dll`, removes firewall rules, and cleans audio driver bindings (`%APPDATA%\Owlmic` keeps pairing keys unless deleted).
