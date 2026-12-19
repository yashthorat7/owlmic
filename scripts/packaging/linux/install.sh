#!/bin/sh
set -eu

REPO="diveshpatil9104/owlmic"
API_LATEST="https://api.github.com/repos/${REPO}/releases/latest"
FALLBACK_TARBALL="https://github.com/${REPO}/releases/latest/download/Owlmic-linux-x86_64.tar.gz"

UNINSTALL=0
INSTALL_DEPS=1
AUTOSTART=1
MODE=""
WITH_CAM=0
WITH_USB=0
for arg in "$@"; do
    case "$arg" in
        --lite|--cli) MODE="cli" ;;
        --desktop) MODE="desktop" ;;
        --with-cam) WITH_CAM=1 ;;
        --with-usb) WITH_USB=1 ;;
        --no-autostart) AUTOSTART=0 ;;
        --uninstall) UNINSTALL=1 ;;
        --deps|--install-deps) INSTALL_DEPS=1 ;;
        --no-deps) INSTALL_DEPS=0 ;;
        -h|--help)
            cat <<'EOF'
Owlmic Linux Installer (universal static x86_64 build)

Usage:
  ./install.sh --lite         Install Owlmic Lite (minimal binary + login service, default)
  ./install.sh --cli          Alias for --lite
  ./install.sh --desktop      Install binary, desktop entry, icon, and login service
  ./install.sh --with-cam     Also install optional camera prerequisites (ffmpeg, v4l2loopback)
  ./install.sh --with-usb     Also install optional USB debugging tool (adb)
  ./install.sh --no-autostart Skip enabling the systemd user service at login
  ./install.sh --no-deps      Skip all system package installation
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
    if [ -x "${BIN_DIR}/owlmic" ]; then
        "${BIN_DIR}/owlmic" quit >/dev/null 2>&1 || true
    fi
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

if [ -z "$MODE" ]; then
    if [ -t 0 ] && [ -t 1 ]; then
        say "Choose Owlmic install mode:"
        say "  1) Lite (minimal terminal UI + login service, no desktop entry or extra deps)"
        say "  2) Desktop (app launcher, icon, systemd user service)"
        printf 'Choice [1]: '
        IFS= read -r choice || choice="1"
        case "${choice:-1}" in
            2|desktop) MODE="desktop" ;;
            *) MODE="cli" ;;
        esac
    else
        MODE="cli"
    fi
fi

BUNDLE_DIR=""
if [ -n "$SCRIPT_DIR" ] && [ -f "${SCRIPT_DIR}/owlmic" ]; then
    BUNDLE_DIR="$SCRIPT_DIR"
else
    say "Downloading latest Owlmic Linux release..."
    TMP_DIR="$(mktemp -d 2>/dev/null || mktemp -d -t owlmic)"
    TAR_URL=""
    CLI_TAR_URL=""
    SHA_URL=""
    if JSON="$(fetch_text "$API_LATEST" 2>/dev/null || true)"; then
        CLI_TAR_URL="$(printf '%s\n' "$JSON" | sed -n 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"\([^"]*Owlmic-v[^"]*-linux-x86_64-cli\.tar\.gz\)".*/\1/p' | head -n 1)"
        TAR_URL="$(printf '%s\n' "$JSON" | sed -n 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"\([^"]*Owlmic-v[^"]*-linux-x86_64\.tar\.gz\)".*/\1/p' | head -n 1)"
        SHA_URL="$(printf '%s\n' "$JSON" | sed -n 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"\([^"]*SHA256SUMS\.txt\)".*/\1/p' | head -n 1)"
    fi
    if [ "$MODE" = "cli" ] && [ -n "$CLI_TAR_URL" ]; then
        TAR_URL="$CLI_TAR_URL"
    elif [ -z "$TAR_URL" ]; then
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

mkdir -p "$BIN_DIR"
cp "${BUNDLE_DIR}/owlmic" "${BIN_DIR}/owlmic"
chmod 755 "${BIN_DIR}/owlmic"

if [ "$MODE" = "desktop" ]; then
    mkdir -p "$APP_DIR" "$ICON_DIR"
    if [ -f "${BUNDLE_DIR}/owlmic.desktop" ]; then
        sed "s|^Exec=.*|Exec=${BIN_DIR}/owlmic|" "${BUNDLE_DIR}/owlmic.desktop" > "${APP_DIR}/owlmic.desktop"
        chmod 644 "${APP_DIR}/owlmic.desktop"
        command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APP_DIR" >/dev/null 2>&1 || true
    fi
    if [ -f "${BUNDLE_DIR}/owlmic.svg" ]; then
        cp "${BUNDLE_DIR}/owlmic.svg" "${ICON_DIR}/owlmic.svg"
        chmod 644 "${ICON_DIR}/owlmic.svg"
    fi
fi

if [ "$AUTOSTART" -eq 1 ] && [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1 && [ "$(id -u)" -ne 0 ]; then
    mkdir -p "$SYSTEMD_USER_DIR"
    EXEC_ARGS="--daemon"
    [ "$MODE" = "cli" ] && EXEC_ARGS="--daemon --cli"
    if [ -f "${BUNDLE_DIR}/owlmic.service" ]; then
        sed "s|^ExecStart=.*|ExecStart=${BIN_DIR}/owlmic ${EXEC_ARGS}|" "${BUNDLE_DIR}/owlmic.service" > "${SYSTEMD_USER_DIR}/owlmic.service"
    else
        cat > "${SYSTEMD_USER_DIR}/owlmic.service" <<EOF
[Unit]
Description=Owlmic PC Server
Documentation=https://github.com/diveshpatil9104/owlmic
After=network.target sound.target pipewire.service

[Service]
Type=simple
ExecStart=${BIN_DIR}/owlmic ${EXEC_ARGS}
Restart=on-failure
RestartSec=3s
Environment=XDG_CURRENT_DESKTOP=generic

[Install]
WantedBy=default.target
EOF
    fi
    systemctl --user daemon-reload >/dev/null 2>&1 || true
    systemctl --user enable --now owlmic.service >/dev/null 2>&1 || true
fi

has_audio_tools() {
    (command -v pactl >/dev/null 2>&1 && (command -v pacat >/dev/null 2>&1 || command -v pw-cat >/dev/null 2>&1)) \
        || (command -v pw-loopback >/dev/null 2>&1 && command -v pw-cat >/dev/null 2>&1)
}

print_audio_hint() {
    if command -v apt-get >/dev/null 2>&1; then
        say "  Debian/Ubuntu/Mint: sudo apt-get install -y pulseaudio-utils"
    elif command -v dnf >/dev/null 2>&1; then
        say "  Fedora/RHEL:        sudo dnf install -y pulseaudio-utils"
    elif command -v pacman >/dev/null 2>&1; then
        say "  Pacman:             sudo pacman -S --needed libpulse"
    elif command -v zypper >/dev/null 2>&1; then
        say "  openSUSE:           sudo zypper install -y pulseaudio-utils"
    elif command -v apk >/dev/null 2>&1; then
        say "  Alpine:             apk add pulseaudio-utils"
    elif command -v xbps-install >/dev/null 2>&1; then
        say "  Void Linux:         sudo xbps-install -y pulseaudio-utils"
    else
        say "  Ensure pactl+pacat (PulseAudio/pipewire-pulse) or pw-loopback+pw-cat (PipeWire) are installed."
    fi
}

if [ "$INSTALL_DEPS" -eq 1 ]; then
    NEED_AUDIO=0
    if [ "$MODE" = "desktop" ]; then
        has_audio_tools || NEED_AUDIO=1
    fi
    NEED_CAM=0
    if [ "$WITH_CAM" -eq 1 ]; then
        command -v ffmpeg >/dev/null 2>&1 || NEED_CAM=1
        [ -d /sys/module/v4l2loopback ] || NEED_CAM=1
    fi
    NEED_USB=0
    if [ "$WITH_USB" -eq 1 ]; then
        command -v adb >/dev/null 2>&1 || NEED_USB=1
    fi

    if [ "$NEED_AUDIO" -eq 1 ] || [ "$NEED_CAM" -eq 1 ] || [ "$NEED_USB" -eq 1 ]; then
        ELEVATE=""
        if [ "$(id -u)" -ne 0 ]; then
            if command -v sudo >/dev/null 2>&1; then
                ELEVATE="sudo"
            elif command -v doas >/dev/null 2>&1; then
                ELEVATE="doas"
            fi
        fi
        if [ "$(id -u)" -eq 0 ] || [ -n "$ELEVATE" ]; then
            PKGS=""
            if command -v apt-get >/dev/null 2>&1; then
                [ "$NEED_AUDIO" -eq 1 ] && PKGS="${PKGS} pulseaudio-utils"
                [ "$NEED_CAM" -eq 1 ] && PKGS="${PKGS} ffmpeg v4l2loopback-dkms"
                [ "$NEED_USB" -eq 1 ] && PKGS="${PKGS} android-tools-adb"
                if [ -n "$PKGS" ]; then
                    say "Installing Linux prerequisites:${PKGS}"
                    $ELEVATE apt-get update -qq || true
                    # shellcheck disable=SC2086
                    $ELEVATE apt-get install -y $PKGS || true
                fi
            elif command -v dnf >/dev/null 2>&1; then
                [ "$NEED_AUDIO" -eq 1 ] && PKGS="${PKGS} pulseaudio-utils"
                [ "$NEED_CAM" -eq 1 ] && PKGS="${PKGS} ffmpeg v4l2loopback"
                [ "$NEED_USB" -eq 1 ] && PKGS="${PKGS} android-tools"
                if [ -n "$PKGS" ]; then
                    say "Installing Linux prerequisites:${PKGS}"
                    # shellcheck disable=SC2086
                    $ELEVATE dnf install -y $PKGS || true
                fi
            elif command -v pacman >/dev/null 2>&1; then
                [ "$NEED_AUDIO" -eq 1 ] && PKGS="${PKGS} libpulse"
                [ "$NEED_CAM" -eq 1 ] && PKGS="${PKGS} ffmpeg v4l2loopback-dkms"
                [ "$NEED_USB" -eq 1 ] && PKGS="${PKGS} android-tools"
                if [ -n "$PKGS" ]; then
                    say "Installing Linux prerequisites:${PKGS}"
                    # shellcheck disable=SC2086
                    $ELEVATE pacman -S --noconfirm --needed $PKGS || true
                fi
            elif command -v zypper >/dev/null 2>&1; then
                [ "$NEED_AUDIO" -eq 1 ] && PKGS="${PKGS} pulseaudio-utils"
                [ "$NEED_CAM" -eq 1 ] && PKGS="${PKGS} ffmpeg v4l2loopback-kmp-default"
                [ "$NEED_USB" -eq 1 ] && PKGS="${PKGS} android-tools"
                if [ -n "$PKGS" ]; then
                    say "Installing Linux prerequisites:${PKGS}"
                    # shellcheck disable=SC2086
                    $ELEVATE zypper install -y $PKGS || true
                fi
            elif command -v apk >/dev/null 2>&1; then
                [ "$NEED_AUDIO" -eq 1 ] && PKGS="${PKGS} pulseaudio-utils"
                [ "$NEED_CAM" -eq 1 ] && PKGS="${PKGS} ffmpeg"
                [ "$NEED_USB" -eq 1 ] && PKGS="${PKGS} android-tools"
                if [ -n "$PKGS" ]; then
                    say "Installing Linux prerequisites:${PKGS}"
                    # shellcheck disable=SC2086
                    $ELEVATE apk add $PKGS || true
                fi
            elif command -v xbps-install >/dev/null 2>&1; then
                [ "$NEED_AUDIO" -eq 1 ] && PKGS="${PKGS} pulseaudio-utils"
                [ "$NEED_CAM" -eq 1 ] && PKGS="${PKGS} ffmpeg v4l2loopback"
                [ "$NEED_USB" -eq 1 ] && PKGS="${PKGS} android-tools"
                if [ -n "$PKGS" ]; then
                    say "Installing Linux prerequisites:${PKGS}"
                    # shellcheck disable=SC2086
                    $ELEVATE xbps-install -y $PKGS || true
                fi
            fi

            if [ "$WITH_CAM" -eq 1 ]; then
                if [ ! -d /sys/module/v4l2loopback ] && command -v modprobe >/dev/null 2>&1; then
                    $ELEVATE modprobe v4l2loopback devices=1 video_nr=10 card_label="Owlmic Cam" exclusive_caps=1 >/dev/null 2>&1 || true
                fi
                if [ "$(id -u)" -ne 0 ] && command -v usermod >/dev/null 2>&1 && [ -n "${USER:-}" ]; then
                    $ELEVATE usermod -aG video "$USER" >/dev/null 2>&1 || true
                fi
            fi
        else
            warn "Skipping prerequisite installation (no root/sudo/doas)."
        fi
    fi
fi

say ""
say "Owlmic (${MODE}) installed to ${BIN_DIR}/owlmic"
case ":${PATH}:" in
    *":${BIN_DIR}:"*) ;;
    *) warn "${BIN_DIR} is not in your PATH. Add: export PATH=\"${BIN_DIR}:\$PATH\"" ;;
esac

if ! has_audio_tools; then
    say "Audio runtime tools not found (pactl/pacat or pw-loopback/pw-cat):"
    print_audio_hint
fi

say ""
if [ "$MODE" = "cli" ]; then
    say "Run now: ${BIN_DIR}/owlmic --cli"
else
    say "Run now: ${BIN_DIR}/owlmic"
    say "Or background daemon: ${BIN_DIR}/owlmic --daemon"
fi
