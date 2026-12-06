# Linux Setup

## Installing the tarball package

1. **Ensure Kernel & Audio Prerequisites** — Install `pipewire` (`pipewire-pulse`), `v4l2loopback-dkms`, and `android-tools` (optional, for Level 1 USB Debugging).
2. **Extract & Run `install.sh`** — Unpack the archive and run the installer script to configure binary targets, PipeWire virtual mic/speaker nodes, `v4l2loopback` rules, and your user systemd service.
3. **Open Ports & Tray** — Permit `TCP :7653` and `UDP :7654/:7655` in your firewall (`ufw` / `firewalld`), then manage status from the KSNI tray indicator or `systemctl --user`.

```bash
tar -xzf Owlmic-v1.1.4-linux-x86_64.tar.gz
cd Owlmic-v1.1.4-linux-x86_64
sudo ./install.sh
```

## Camera module & service commands

- **Load Virtual Camera Immediately**:

```bash
sudo modprobe v4l2loopback exclusive_caps=1 card_label="Owlmic Cam"
```

- **Check Live Service & Firewall**:

```bash
systemctl --user status owlmic
journalctl --user -u owlmic -f
sudo ufw allow 7653/tcp && sudo ufw allow 7654,7655/udp
```

- **Clean Uninstall**: Stop `systemctl --user disable --now owlmic` and remove the installed unit and `/usr/local/bin/owlmic`.
