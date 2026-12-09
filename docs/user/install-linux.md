# Installing Owlmic on Linux

Owlmic for Linux ships as a **statically linked `x86_64` musl binary** with zero `glibc` version dependency—so it runs on Ubuntu, Debian, Linux Mint, Fedora, RHEL, Arch, openSUSE, Alpine, Void, and Puppy Linux.

---

## 1. Quick Install (Any Distro)

Run the universal installer in your terminal:

```bash
curl -fsSL https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh
```

Using `wget` (Puppy Linux / BusyBox / minimal installs without `curl`):

```bash
wget -qO- https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh
```

- Installs prerequisites (`pulseaudio-utils` / PipeWire tools, `ffmpeg`, `v4l2loopback`, `adb`) automatically when `sudo`/`doas`/root is available (pass `--no-deps` to skip).
- Non-root installs to `~/.local/bin/owlmic` and enables `owlmic.service` when `systemd` is active.
- Root installs (such as Puppy Linux) install cleanly to `/usr/local/bin/owlmic` without requiring `systemd`.

---

## 2. Package & Portable Downloads

All formats are attached to [GitHub Releases](https://github.com/diveshpatil9104/owlmic/releases/latest):

| Format | Best For | Install / Run |
| :--- | :--- | :--- |
| **CLI `install.sh`** | Every Linux distro | `curl -fsSL https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh \| sh` |
| **AppImage** | Any desktop distro (no install) | `chmod +x Owlmic-*.AppImage && ./Owlmic-*.AppImage` |
| **`.deb`** | Debian, Ubuntu, Mint, Pop!_OS | `sudo apt install ./Owlmic-*-linux-amd64.deb` |
| **`.rpm`** | Fedora, RHEL, Rocky, openSUSE | `sudo dnf install ./Owlmic-*-linux-x86_64.rpm` |
| **`.tar.gz`** | Portable / custom setups | `tar -xzf Owlmic-*.tar.gz && cd Owlmic-* && ./install.sh` |

---

## 3. Running & Pairing on Linux

```bash
owlmic                  # Interactive mode: shows IPs, pairing code, and quick keys
owlmic --daemon         # Headless / systemd daemon mode (pops zenity/kdialog on pair)
owlmic status           # Show connection state, IPs, and pending pairing code
owlmic approve          # Approve a pending pairing request from another terminal
owlmic reject           # Reject a pending pairing request
owlmic mic on           # Turn mic / cam / speaker on or off
owlmic quit             # Stop the running server cleanly
```

---

## 4. Audio, Camera & Firewall Prerequisites

- **Audio (`Owlmic_Mic` / `Owlmic Mic` & Speaker Loopback)**: Uses PipeWire (`pipewire-pulse` or `pw-loopback`/`pw-cat`) or PulseAudio (`pactl`, `pacat`, `parec`) in userspace—no kernel audio drivers needed.
- **Virtual Camera (`Owlmic Cam`)**: Uses `ffmpeg` + `v4l2loopback` (`YUYV` 1080p for universal compatibility with OBS Studio, Discord, Zoom, Chrome/Google Meet, Teams, and Firefox):
  ```bash
  # Debian / Ubuntu / Mint
  sudo apt install pulseaudio-utils ffmpeg v4l2loopback-dkms android-tools-adb

  # Fedora
  sudo dnf install pulseaudio-utils ffmpeg v4l2loopback android-tools

  # Arch Linux
  sudo pacman -S libpulse ffmpeg v4l2loopback-dkms android-tools

  # Load virtual camera (and grant your user video device access if needed)
  sudo modprobe v4l2loopback devices=1 video_nr=10 card_label="Owlmic Cam" exclusive_caps=1
  sudo usermod -aG video "$USER"
  ```
- **Supported Transports on Linux**: USB Debugging (`adb reverse`), USB Tethering, and Wi-Fi LAN (`TCP 7653`, `UDP 7654/7655`) work on Linux; Bluetooth RFCOMM is currently Windows-only.
- **Firewall Ports** (for Wi-Fi pairing & media): Allow `TCP 7653` and `UDP 7654, 7655`:
  ```bash
  sudo ufw allow 7653/tcp && sudo ufw allow 7654,7655/udp
  ```

Settings and pairing keys are stored in `$XDG_CONFIG_HOME/owlmic/owlmic.json` (defaults to `~/.config/owlmic/owlmic.json`).
