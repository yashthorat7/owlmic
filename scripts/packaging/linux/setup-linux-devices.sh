#!/bin/sh
set -eu

echo "=== Setting up Owlmic Linux Prerequisites ==="

if command -v pw-cli >/dev/null 2>&1; then
    echo "OK: PipeWire detected."
elif command -v pactl >/dev/null 2>&1; then
    echo "OK: PulseAudio detected."
else
    echo "Warning: Neither PipeWire nor PulseAudio found. Audio streaming requires a sound server."
fi

if lsmod 2>/dev/null | grep -q v4l2loopback; then
    echo "OK: v4l2loopback kernel module already loaded."
else
    echo "Loading v4l2loopback kernel module for Owlmic Cam..."
    SUDO=""
    if [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1; then
        SUDO="sudo"
    fi
    if command -v modprobe >/dev/null 2>&1; then
        $SUDO modprobe v4l2loopback devices=1 video_nr=10 card_label="Owlmic Cam" exclusive_caps=1 || {
            echo "Could not load v4l2loopback. Install v4l2loopback for your distro:"
            echo "  Debian/Ubuntu: sudo apt install v4l2loopback-dkms"
            echo "  Fedora:        sudo dnf install v4l2loopback"
            echo "  Arch:          sudo pacman -S v4l2loopback-dkms"
        }
    fi
fi

echo "=== Setup complete ==="
