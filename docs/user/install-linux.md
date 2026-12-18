# Installing Owlmic on Linux

Owlmic for Linux ships as a **statically linked `x86_64` musl binary** with zero `glibc` version dependency—so it runs on Ubuntu, Debian, Linux Mint, Fedora, RHEL, Arch, openSUSE, Alpine, Void, and Puppy Linux.

---

## 1. Quick Install (Any Distro)

Choose **Owlmic Lite** (minimal terminal UI, zero forced camera/USB dependencies) or **Full Desktop** (launcher, icon, and systemd user service):

**Owlmic Lite (minimal audio receiver):**

```bash
curl -fsSL https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh -s -- --lite
```

**Full desktop integration:**

```bash
curl -fsSL https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh -s -- --desktop
```

Using `wget` (minimal installs without `curl`):

```bash
wget -qO- https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh -s -- --lite
```

- `--lite` (alias `--cli`) installs `~/.local/bin/owlmic` (or `/usr/local/bin/owlmic` for root), enables `owlmic.service` at login when `systemd` is active (pass `--no-autostart` to skip), and uses your existing PipeWire/PulseAudio tools (`pw-loopback`/`pw-cat` or `pactl`/`pacat`) without pulling `ffmpeg`, `v4l2loopback`, or `adb`.
- Pass `--with-cam` and/or `--with-usb` if you want optional camera (`ffmpeg` + `v4l2loopback`) or USB debugging (`adb`) prerequisites installed, or `--no-deps` to skip all package installation.
- Pass `--uninstall` to remove the binary, desktop entry, icon, and systemd user service.

---

## 2. Package & Portable Downloads

All formats are attached to [GitHub Releases](https://github.com/diveshpatil9104/owlmic/releases/latest):

| Format | Best For | Install / Run |
| :--- | :--- | :--- |
| **Lite `install.sh`** | Every Linux distro | `curl -fsSL https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh \| sh -s -- --lite` |
| **Lite `.tar.gz`** | Minimal Lite bundle | `tar -xzf Owlmic-*-linux-x86_64-cli.tar.gz && cd Owlmic-* && ./install.sh --lite` |
| **AppImage** | Any desktop distro (no install) | `chmod +x Owlmic-*.AppImage && ./Owlmic-*.AppImage` |
| **`.deb`** | Debian, Ubuntu, Mint, Pop!_OS | `sudo apt install ./Owlmic-*-linux-amd64.deb` |
| **`.rpm`** | Fedora, RHEL, Rocky, openSUSE | `sudo dnf install ./Owlmic-*-linux-x86_64.rpm` |
| **`.tar.gz`** | Full bundle / custom setups | `tar -xzf Owlmic-*-linux-x86_64.tar.gz && cd Owlmic-* && ./install.sh --desktop` |

---

## 3. Running & Pairing on Linux

```bash
owlmic                  # Interactive menu (auto-starts background server if needed)
owlmic --cli            # CLI-only mode (suppresses desktop notifications and GUI pairing popups)
owlmic --daemon         # Headless / systemd daemon mode
owlmic status           # Show connection state, IPs, and pending pairing code
owlmic approve          # Approve a pending pairing request from another terminal
owlmic reject           # Reject a pending pairing request
owlmic mic [on|off]     # Turn mic / cam / speaker on or off
owlmic quit             # Stop the running server cleanly
```

In the interactive menu, use `↑`/`↓` (`j`/`k`) to move, `Enter`/`Space` to toggle **Mic** or approve/refresh **Pair**, `Esc` to minimize (keeps Owlmic running in the background), and `q` to quit the server (`r` rejects a pending pair, `s` toggles speaker, `c` toggles camera).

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
