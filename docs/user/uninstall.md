# Uninstalling Owlmic

This document details how to completely remove Owlmic, its virtual drivers, registry keys, and settings from Windows, Linux, and Android.

---

## 1. Windows Uninstall

Owlmic provides an automated uninstaller that cleanly deregisters all virtual camera filters, restores Windows default audio devices, and purges the driver endpoints.

### Automatic Removal (Standard)
1. Open Windows **Settings** (`Win + I`) -> **Apps** -> **Installed apps** (or **Apps & features**).
2. Search for **Owlmic**.
3. Click the three dots `...` and select **Uninstall**.
4. When prompted by Windows UAC, click **Yes** to allow `setup-audio-device.ps1 -Uninstall -Silent` to remove the virtual audio cable driver and restore your previous default audio endpoints.
5. Follow the uninstaller prompts. The uninstaller removes:
   - Application binaries (`owlmic.exe`, `owlmic_vcam.dll`, `softcam.dll`).
   - Virtual camera registrations (`owlmic.exe --unregister-camera`).
   - Autostart registry keys under `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`.
   - Windows Defender Firewall rules for port 7653, 7654, and 7655.
   - Local settings and pairing history under `%APPDATA%\Owlmic`.

### Manual Settings Cleanup (If Needed)
If you ever removed Owlmic manually or want to reset pairings without uninstalling:
1. Press `Win + R`, type `%APPDATA%`, and press Enter.
2. Delete the `Owlmic` directory (`%APPDATA%\Owlmic`).

---

## 2. Android Uninstall

1. Long-press the **Owlmic** app icon on your home screen or app drawer.
2. Tap **App info** (or drag the icon to **Uninstall** at the top of the screen).
3. Tap **Uninstall** and confirm with **OK**.
4. Android will remove the application package, foreground service components, and all local cryptographic pairing keys.

---

## 3. Linux Uninstall

### Automated Removal

Run the installer script with `--uninstall`:

```bash
# From an extracted tarball directory
./install.sh --uninstall

# Or directly via curl
curl -fsSL https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh -s -- --uninstall
```

This stops any running daemon (`owlmic quit`), disables and stops `owlmic.service` when `systemd` is active for a non-root user, and removes:
- `~/.local/bin/owlmic` (or `/usr/local/bin/owlmic` when run as root)
- `owlmic.desktop` (from `~/.local/share/applications/` or `/usr/share/applications/`)
- `owlmic.svg` (from `~/.local/share/icons/hicolor/scalable/apps/` or `/usr/share/icons/hicolor/scalable/apps/`)
- `~/.config/systemd/user/owlmic.service`

### Manual Config & Pairing Cleanup

`--uninstall` preserves `owlmic.json`. To remove saved settings and pairing keys as well:

```bash
rm -rf "${XDG_CONFIG_HOME:-$HOME/.config}/owlmic"
```
