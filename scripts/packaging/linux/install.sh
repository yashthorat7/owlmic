#!/bin/sh
set -eu

REPO="diveshpatil9104/owlmic"
API_LATEST="https://api.github.com/repos/${REPO}/releases/latest"
FALLBACK_TARBALL="https://github.com/${REPO}/releases/latest/download/Owlmic-linux-x86_64.tar.gz"

UNINSTALL=0
INSTALL_DEPS=1
for arg in "$@"; do
    case "$arg" in
        --uninstall) UNINSTALL=1 ;;
        --deps|--install-deps) INSTALL_DEPS=1 ;;
        --no-deps) INSTALL_DEPS=0 ;;
        -h|--help)
            cat <<'EOF'
Owlmic Linux Installer (universal static x86_64 build)

Usage:
  ./install.sh                Install prerequisites + Owlmic (from local bundle or latest release)
  ./install.sh --no-deps      Install only the Owlmic binary, desktop entry, and service
  ./install.sh --uninstall    Remove installed Owlmic binary, desktop entry, and service
EOF
            exit 0
            ;;
        *)
            printf 'Unknown option: %s\n' "$arg" >&2
            exit 1
            ;;
    esac
done

say() { printf '%s\n' "$*"; }
warn() { printf 'Warning: %s\n' "$*" >&2; }
fail() { printf 'Error: %s\n' "$*" >&2; exit 1; }

if [ "$(id -u)" -eq 0 ]; then
    BIN_DIR="/usr/local/bin"
    APP_DIR="/usr/share/applications"
    ICON_DIR="/usr/share/icons/hicolor/scalable/apps"
else
    BIN_DIR="${HOME}/.local/bin"
    APP_DIR="${XDG_DATA_HOME:-${HOME}/.local/share}/applications"
    ICON_DIR="${XDG_DATA_HOME:-${HOME}/.local/share}/icons/hicolor/scalable/apps"
fi
SYSTEMD_USER_DIR="${XDG_CONFIG_HOME:-${HOME}/.config}/systemd/user"

if [ "$UNINSTALL" -eq 1 ]; then
    if [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1 && [ "$(id -u)" -ne 0 ]; then
        systemctl --user disable --now owlmic.service >/dev/null 2>&1 || true
    fi
    rm -f "${BIN_DIR}/owlmic" "${APP_DIR}/owlmic.desktop" "${ICON_DIR}/owlmic.svg" "${SYSTEMD_USER_DIR}/owlmic.service"
    say "Owlmic removed from ${BIN_DIR}."
    exit 0
fi

ARCH="$(uname -m 2>/dev/null || echo unknown)"
case "$ARCH" in
    x86_64|amd64) ;;
    *) fail "Unsupported CPU architecture: ${ARCH}. Owlmic Linux currently targets x86_64." ;;
esac

fetch_url() {
    url="$1"
    dest="$2"
    if command -v curl >/dev/null 2>&1; then
        curl -fsSL -L -o "$dest" "$url"
    elif command -v wget >/dev/null 2>&1; then
        wget -q -O "$dest" "$url"
    else
        fail "Neither curl nor wget is installed. Install curl or wget, or download the release manually."
    fi
}

fetch_text() {
    url="$1"
    if command -v curl >/dev/null 2>&1; then
        curl -fsSL "$url"
    elif command -v wget >/dev/null 2>&1; then
        wget -q -O - "$url"
    else
        return 1
    fi
}

SCRIPT_DIR=""
if [ -n "${0:-}" ] && [ -f "$0" ]; then
    SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
fi

TMP_DIR=""
cleanup() {
    if [ -n "$TMP_DIR" ] && [ -d "$TMP_DIR" ]; then
        rm -rf "$TMP_DIR"
    fi
}
trap cleanup EXIT INT TERM

BUNDLE_DIR=""
if [ -n "$SCRIPT_DIR" ] && [ -f "${SCRIPT_DIR}/owlmic" ]; then
    BUNDLE_DIR="$SCRIPT_DIR"
else
    say "Downloading latest Owlmic Linux release..."
    TMP_DIR="$(mktemp -d 2>/dev/null || mktemp -d -t owlmic)"
    TAR_URL=""
    SHA_URL=""
    if JSON="$(fetch_text "$API_LATEST" 2>/dev/null || true)"; then
        TAR_URL="$(printf '%s\n' "$JSON" | sed -n 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"\([^"]*Owlmic-v[^"]*-linux-x86_64\.tar\.gz\)".*/\1/p' | head -n 1)"
        SHA_URL="$(printf '%s\n' "$JSON" | sed -n 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"\([^"]*SHA256SUMS\.txt\)".*/\1/p' | head -n 1)"
    fi
    if [ -z "$TAR_URL" ]; then
        TAR_URL="$FALLBACK_TARBALL"
    fi
    ARCHIVE_NAME="$(basename -- "$TAR_URL")"
    ARCHIVE="${TMP_DIR}/${ARCHIVE_NAME}"
    fetch_url "$TAR_URL" "$ARCHIVE" || fail "Download failed from ${TAR_URL}"

    if [ -n "$SHA_URL" ] && command -v sha256sum >/dev/null 2>&1; then
        SUMS_FILE="${TMP_DIR}/SHA256SUMS.txt"
        if fetch_url "$SHA_URL" "$SUMS_FILE" 2>/dev/null; then
            EXPECTED="$(awk -v name="$ARCHIVE_NAME" '$2 == name || $2 ~ ("/" name "$") { print $1; exit }' "$SUMS_FILE" 2>/dev/null || true)"
            if [ -n "$EXPECTED" ]; then
                ACTUAL="$(sha256sum "$ARCHIVE" | awk '{print $1}')"
                [ "$ACTUAL" = "$EXPECTED" ] || fail "Checksum mismatch for ${ARCHIVE_NAME} (expected ${EXPECTED}, got ${ACTUAL})."
            fi
        fi
    fi

    tar -xzf "$ARCHIVE" -C "$TMP_DIR" || fail "Failed to extract ${ARCHIVE}"
    for candidate in "${TMP_DIR}/owlmic" "${TMP_DIR}"/*/owlmic; do
        if [ -f "$candidate" ]; then
            BUNDLE_DIR="$(dirname -- "$candidate")"
            break
        fi
    done
    [ -n "$BUNDLE_DIR" ] || fail "Archive did not contain owlmic binary."
fi

mkdir -p "$BIN_DIR" "$APP_DIR" "$ICON_DIR"
cp "${BUNDLE_DIR}/owlmic" "${BIN_DIR}/owlmic"
chmod 755 "${BIN_DIR}/owlmic"

if [ -f "${BUNDLE_DIR}/owlmic.desktop" ]; then
    sed "s|^Exec=.*|Exec=${BIN_DIR}/owlmic|" "${BUNDLE_DIR}/owlmic.desktop" > "${APP_DIR}/owlmic.desktop"
    chmod 644 "${APP_DIR}/owlmic.desktop"
    command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APP_DIR" >/dev/null 2>&1 || true
fi
if [ -f "${BUNDLE_DIR}/owlmic.svg" ]; then
    cp "${BUNDLE_DIR}/owlmic.svg" "${ICON_DIR}/owlmic.svg"
    chmod 644 "${ICON_DIR}/owlmic.svg"
fi

if [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1 && [ "$(id -u)" -ne 0 ]; then
    if [ -f "${BUNDLE_DIR}/owlmic.service" ]; then
        mkdir -p "$SYSTEMD_USER_DIR"
        sed "s|^ExecStart=.*|ExecStart=${BIN_DIR}/owlmic --daemon|" "${BUNDLE_DIR}/owlmic.service" > "${SYSTEMD_USER_DIR}/owlmic.service"
        systemctl --user daemon-reload >/dev/null 2>&1 || true
        systemctl --user enable --now owlmic.service >/dev/null 2>&1 || true
    fi
fi

print_distro_hint() {
    if command -v apt-get >/dev/null 2>&1; then
        say "  Debian/Ubuntu/Mint: sudo apt-get install -y pulseaudio-utils ffmpeg v4l2loopback-dkms android-tools-adb"
    elif command -v dnf >/dev/null 2>&1; then
        say "  Fedora/RHEL:        sudo dnf install -y pulseaudio-utils ffmpeg v4l2loopback android-tools"
    elif command -v pacman >/dev/null 2>&1; then
        say "  Arch/Manjaro:       sudo pacman -S --needed libpulse ffmpeg v4l2loopback-dkms android-tools"
    elif command -v zypper >/dev/null 2>&1; then
        say "  openSUSE:           sudo zypper install -y pulseaudio-utils ffmpeg v4l2loopback-kmp-default android-tools"
    elif command -v apk >/dev/null 2>&1; then
        say "  Alpine:             apk add pulseaudio-utils ffmpeg android-tools"
    elif command -v xbps-install >/dev/null 2>&1; then
        say "  Void Linux:         sudo xbps-install -y pulseaudio-utils ffmpeg v4l2loopback android-tools"
    else
        say "  Ensure pactl/pacat (PulseAudio/PipeWire), ffmpeg (optional for camera), and v4l2loopback are installed."
    fi
}

if [ "$INSTALL_DEPS" -eq 1 ]; then
    NEED_DEPS=0
    command -v pactl >/dev/null 2>&1 || command -v pw-cat >/dev/null 2>&1 || NEED_DEPS=1
    command -v ffmpeg >/dev/null 2>&1 || NEED_DEPS=1
    command -v adb >/dev/null 2>&1 || NEED_DEPS=1
    [ -d /sys/module/v4l2loopback ] || NEED_DEPS=1

    if [ "$NEED_DEPS" -eq 1 ]; then
        ELEVATE=""
        if [ "$(id -u)" -ne 0 ]; then
            if command -v sudo >/dev/null 2>&1; then
                ELEVATE="sudo"
            elif command -v doas >/dev/null 2>&1; then
                ELEVATE="doas"
            fi
        fi
        if [ "$(id -u)" -eq 0 ] || [ -n "$ELEVATE" ]; then
            say "Installing Linux audio, camera, and USB prerequisites..."
            if command -v apt-get >/dev/null 2>&1; then
                $ELEVATE apt-get update -qq || true
                $ELEVATE apt-get install -y pulseaudio-utils ffmpeg v4l2loopback-dkms android-tools-adb || true
            elif command -v dnf >/dev/null 2>&1; then
                $ELEVATE dnf install -y pulseaudio-utils ffmpeg android-tools || true
                $ELEVATE dnf install -y v4l2loopback >/dev/null 2>&1 || true
            elif command -v pacman >/dev/null 2>&1; then
                $ELEVATE pacman -S --noconfirm --needed libpulse ffmpeg v4l2loopback-dkms android-tools || true
            elif command -v zypper >/dev/null 2>&1; then
                $ELEVATE zypper install -y pulseaudio-utils ffmpeg android-tools || true
                $ELEVATE zypper install -y v4l2loopback-kmp-default >/dev/null 2>&1 || true
            elif command -v apk >/dev/null 2>&1; then
                $ELEVATE apk add pulseaudio-utils ffmpeg android-tools || true
            elif command -v xbps-install >/dev/null 2>&1; then
                $ELEVATE xbps-install -y pulseaudio-utils ffmpeg v4l2loopback android-tools || true
            fi
            if [ ! -d /sys/module/v4l2loopback ] && command -v modprobe >/dev/null 2>&1; then
                $ELEVATE modprobe v4l2loopback devices=1 video_nr=10 card_label="Owlmic Cam" exclusive_caps=1 >/dev/null 2>&1 || true
            fi
            if [ "$(id -u)" -ne 0 ] && command -v usermod >/dev/null 2>&1 && [ -n "${USER:-}" ]; then
                $ELEVATE usermod -aG video "$USER" >/dev/null 2>&1 || true
            fi
        else
            warn "Skipping prerequisite installation (no root/sudo/doas)."
        fi
    fi
fi

say ""
say "Owlmic installed to ${BIN_DIR}/owlmic"
case ":${PATH}:" in
    *":${BIN_DIR}:"*) ;;
    *) warn "${BIN_DIR} is not in your PATH. Add: export PATH=\"${BIN_DIR}:\$PATH\"" ;;
esac

MISSING=""
command -v pactl >/dev/null 2>&1 || command -v pw-cli >/dev/null 2>&1 || MISSING="${MISSING} pactl/pw-cli"
command -v ffmpeg >/dev/null 2>&1 || MISSING="${MISSING} ffmpeg(optional-cam)"
if [ -n "$MISSING" ]; then
    say "Optional/recommended runtime tools not found:${MISSING}"
    print_distro_hint
fi

say ""
say "Run now: ${BIN_DIR}/owlmic"
say "Or background daemon: ${BIN_DIR}/owlmic --daemon"
