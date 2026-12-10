# Linux Setup

Owlmic ships a static `x86_64` musl binary with zero glibc version lock-in—it runs across Ubuntu, Debian, Fedora, Arch, openSUSE, Alpine, Void, and Puppy Linux.

## Option 1: One-Line Terminal Install (All Distros)

```bash
curl -fsSL https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh
```

Or with `wget` (for Puppy Linux / minimal distros without `curl`):

```bash
wget -qO- https://raw.githubusercontent.com/diveshpatil9104/owlmic/main/scripts/packaging/linux/install.sh | sh
```

This single command installs both the runtime prerequisites (`pulseaudio-utils`/PipeWire tools, `ffmpeg`, `v4l2loopback`, `adb` when available) and the Owlmic binary. Pass `--no-deps` (`| sh -s -- --no-deps`) to install only the binary.

## Option 2: Native Packages & Portable Formats

Download from [GitHub Releases](https://github.com/diveshpatil9104/owlmic/releases/latest):

- **AppImage (Any distro)**:

```bash
chmod +x Owlmic-v*-linux-x86_64.AppImage
./Owlmic-v*-linux-x86_64.AppImage
```

- **Debian / Ubuntu / Mint / Pop!\_OS (`.deb`)**:

```bash
sudo apt install ./Owlmic-v*-linux-amd64.deb
```

- **Fedora / RHEL / openSUSE (`.rpm`)**:

```bash
sudo dnf install ./Owlmic-v*-linux-x86_64.rpm
```

- **Portable Tarball (`.tar.gz`)**:

```bash
tar -xzf Owlmic-v*-linux-x86_64.tar.gz
cd Owlmic-v*-linux-x86_64
./install.sh
```

## Running & Controlling Owlmic

```bash
owlmic                  # Interactive terminal mode (prints pairing code & toggles)
owlmic --daemon         # Headless background / systemd mode
owlmic status           # Check connection, local IPs, and pending pairing code
owlmic approve          # Approve a pending phone pairing request
owlmic mic on           # Toggle mic / cam / speaker
```

## Optional Audio, Camera & Firewall Setup

- **Audio (`Owlmic Mic` & Speaker Loopback)**: Requires PipeWire (`pipewire-pulse`) or PulseAudio (`pactl` / `pacat` / `parec`).
- **Virtual Camera (`Owlmic Cam`)**: Requires `ffmpeg` and `v4l2loopback`:

```bash
sudo modprobe v4l2loopback devices=1 video_nr=10 card_label="Owlmic Cam" exclusive_caps=1
```

- **Firewall & Service**:

```bash
sudo ufw allow 7653/tcp && sudo ufw allow 7654,7655/udp
systemctl --user status owlmic
```

On non-systemd distros (Puppy Linux, Alpine, Void), run `owlmic` directly or `owlmic --daemon &`.
