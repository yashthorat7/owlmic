# Installing Owlmic on Windows

Owlmic for PC runs as a lightweight, per-user background application in your Windows system tray. It installs virtual drivers that allow any application (Zoom, Microsoft Teams, Discord, OBS, Google Meet, Skype) to pick up your phone as an everyday microphone and webcam.

---

## 1. System Requirements

- **Operating System**: Windows 10 (64-bit, version 1903+) or Windows 11 (all versions).
- **Architecture**: x86_64 (64-bit Intel / AMD).
- **RAM**: ~15 MB idle footprint.
- **Privileges**: Standard user account for running Owlmic. Administrator rights are required once during setup to install the virtual audio and camera drivers.

---

## 2. Download and Installation

1. **Download the Installer**:
   Get `Owlmic-Setup-1.2.1.exe` from [GitHub Releases](https://github.com/diveshpatil9104/owlmic/releases) or [owlmic.com](https://owlmic.com).

2. **Run Setup**:
   - Launch `Owlmic-Setup-1.2.1.exe` and accept the license agreement.
   - Choose whether Owlmic should start with Windows at login (recommended), then click **Install**.

3. **Approve Driver Setup**:
   - Setup configures **Owlmic Mic** and **Owlmic Cam**.
   - Click **Yes** on the UAC prompt so `setup-audio-device.ps1` can install the virtual audio endpoint and Windows Firewall rules.
   - Click **Finish**. Owlmic starts in the system tray.

---

## 3. What Gets Installed

Owlmic installs files into `%ProgramFiles%\Owlmic` (`C:\Program Files\Owlmic`):
- `owlmic.exe`: The primary background application and tray coordinator.
- `owlmic_vcam.dll`: High-performance Media Foundation virtual camera driver for Windows 11.
- `softcam.dll`: DirectShow virtual camera driver filter for Windows 10 compatibility.
- `setup-audio-device.ps1`: Automated endpoint management and repair script.
- `driver/`: Virtual audio cable driver files (installed by Owlmic).

Settings and pairing tokens are stored securely in:
- `%APPDATA%\Owlmic\owlmic.json` (device pairing database and settings).

---

## 4. Verifying Installation

1. Check for the **Owl icon** in the system tray (on Windows 11 it may sit under **^**).
2. Click the icon to open the tray panel and confirm the bottom dock (**Connection**, **Camera**, **Mic**, **Speaker**, **Help**) appears.
3. Open **Settings** (`Win + I`) -> **System** -> **Sound** -> **Input** and confirm **Owlmic Mic** is listed.
4. Open the Windows **Camera** app and confirm **Owlmic Cam** appears in the camera switcher.

If either device is missing or reports an issue, see [`troubleshooting.md`](troubleshooting.md).
