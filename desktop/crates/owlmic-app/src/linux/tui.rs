//! Minimal arrow-key terminal menu for Owlmic on Linux.

use crate::linux::ipc::{self, ConnKind, UiSnapshot, feature_str, link_name};
use owlmic_ui::view::Feature;
use std::io::Write;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

const MENU_ITEMS: usize = 2;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Key {
    Up,
    Down,
    Select,
    Reject,
    Camera,
    Speaker,
    Minimize,
    Quit,
}

pub(super) fn is_interactive() -> bool {
    unsafe { libc::isatty(libc::STDIN_FILENO) == 1 && libc::isatty(libc::STDOUT_FILENO) == 1 }
}

/// Attaches the interactive menu to the running background daemon over the Unix socket.
/// Returns `false` if the running instance does not support live snapshot queries.
pub(super) fn run_remote(signal_stop: &'static AtomicBool) -> bool {
    let Some(initial) = ipc::query_snapshot() else {
        return false;
    };
    run_loop(initial, signal_stop);
    true
}

struct RawTerminal {
    orig: libc::termios,
}

impl RawTerminal {
    fn enter() -> std::io::Result<Self> {
        let mut orig = std::mem::MaybeUninit::<libc::termios>::zeroed();
        if unsafe { libc::tcgetattr(libc::STDIN_FILENO, orig.as_mut_ptr()) } != 0 {
            return Err(std::io::Error::last_os_error());
        }
        let orig = unsafe { orig.assume_init() };
        let mut raw = orig;
        raw.c_lflag &= !(libc::ICANON | libc::ECHO);
        raw.c_cc[libc::VMIN] = 0;
        raw.c_cc[libc::VTIME] = 0;
        if unsafe { libc::tcsetattr(libc::STDIN_FILENO, libc::TCSAFLUSH, &raw) } != 0 {
            return Err(std::io::Error::last_os_error());
        }
        let mut out = std::io::stdout().lock();
        let _ = out.write_all(b"\x1b[?1049h\x1b[?25l");
        let _ = out.flush();
        Ok(Self { orig })
    }
}

impl Drop for RawTerminal {
    fn drop(&mut self) {
        unsafe {
            libc::tcsetattr(libc::STDIN_FILENO, libc::TCSAFLUSH, &self.orig);
        }
        let mut out = std::io::stdout().lock();
        let _ = out.write_all(b"\x1b[?25h\x1b[?1049l");
        let _ = out.flush();
    }
}

fn poll_stdin(timeout_ms: i32) -> bool {
    let mut pfd = libc::pollfd {
        fd: libc::STDIN_FILENO,
        events: libc::POLLIN,
        revents: 0,
    };
    let rc = unsafe { libc::poll(&mut pfd, 1, timeout_ms) };
    rc > 0 && (pfd.revents & libc::POLLIN) != 0
}

fn read_key(timeout_ms: i32) -> Option<Key> {
    if !poll_stdin(timeout_ms) {
        return None;
    }
    let mut buf = [0u8; 8];
    let n = unsafe { libc::read(libc::STDIN_FILENO, buf.as_mut_ptr().cast(), buf.len()) };
    if n <= 0 {
        return None;
    }
    let mut len = n as usize;
    if len == 1 && buf[0] == 0x1b && poll_stdin(15) {
        let extra = unsafe {
            libc::read(
                libc::STDIN_FILENO,
                buf[1..].as_mut_ptr().cast(),
                buf.len() - 1,
            )
        };
        if extra > 0 {
            len += extra as usize;
        }
    }
    parse_key(&buf[..len])
}

fn parse_key(bytes: &[u8]) -> Option<Key> {
    match bytes {
        [0x1b, b'[', b'A', ..] | [0x1b, b'O', b'A', ..] | [b'k' | b'K'] => Some(Key::Up),
        [0x1b, b'[', b'B', ..] | [0x1b, b'O', b'B', ..] | [b'j' | b'J'] => Some(Key::Down),
        [b'\r'] | [b'\n'] | [b' '] => Some(Key::Select),
        [b'r' | b'R' | b'x' | b'X'] => Some(Key::Reject),
        [b'c' | b'C'] => Some(Key::Camera),
        [b's' | b'S'] => Some(Key::Speaker),
        [0x1b] | [0x03] => Some(Key::Minimize),
        [b'q' | b'Q'] => Some(Key::Quit),
        _ => None,
    }
}

fn run_loop(mut cached_snap: UiSnapshot, signal_stop: &'static AtomicBool) {
    let Ok(raw) = RawTerminal::enter() else {
        return;
    };
    let mut selected: usize = 0;
    let mut last_render = String::new();
    let mut last_poll = Instant::now();
    let mut stopped_daemon = false;

    loop {
        if signal_stop.load(Ordering::Acquire) {
            break;
        }
        if last_poll.elapsed() >= Duration::from_millis(250) {
            last_poll = Instant::now();
            let Some(s) = ipc::query_snapshot() else {
                stopped_daemon = true;
                break;
            };
            cached_snap = s;
        }

        let frame = render_menu(&cached_snap, selected);
        if frame != last_render {
            let mut out = std::io::stdout().lock();
            let _ = out.write_all(frame.as_bytes());
            let _ = out.flush();
            last_render = frame;
        }

        let Some(key) = read_key(120) else {
            continue;
        };
        let mut send = |cmd: &str| {
            let _ = ipc::send_ipc_raw(cmd, Duration::from_secs(1));
            last_poll = Instant::now() - Duration::from_secs(1);
        };
        match key {
            Key::Up => selected = (selected + MENU_ITEMS - 1) % MENU_ITEMS,
            Key::Down => selected = (selected + 1) % MENU_ITEMS,
            Key::Minimize => break,
            Key::Quit => {
                let _ = ipc::send_ipc_raw("quit", Duration::from_secs(1));
                stopped_daemon = true;
                break;
            }
            Key::Reject => {
                if cached_snap.conn == ConnKind::Approval {
                    send("reject");
                }
            }
            Key::Camera => send("cam toggle"),
            Key::Speaker => send("speaker toggle"),
            Key::Select => match selected {
                0 => send("mic toggle"),
                _ => {
                    if cached_snap.conn == ConnKind::Approval {
                        send("approve");
                    } else {
                        send("refresh");
                    }
                }
            },
        }
    }

    drop(raw);
    if stopped_daemon {
        println!("Owlmic stopped.");
    } else {
        println!("Owlmic running in background (`owlmic` to reopen, `owlmic quit` to stop).");
    }
}

fn render_status(snap: &UiSnapshot) -> String {
    match snap.conn {
        ConnKind::NotConnected => format!("\x1b[2mWaiting for phone · {}\x1b[0m", snap.ips),
        ConnKind::Connecting => format!("Connecting · {}", link_name(snap.link)),
        ConnKind::Approval => format!(
            "\x1b[33mPairing request · {} · code {}\x1b[0m",
            snap.phone, snap.code
        ),
        ConnKind::Connected => format!(
            "\x1b[32mConnected\x1b[0m · {} ({})",
            snap.phone,
            link_name(snap.link)
        ),
        ConnKind::Reconnecting => format!("\x1b[33mReconnecting\x1b[0m · {}", snap.phone),
    }
}

fn render_row(active: bool, label: &str, detail: &str) -> String {
    if active {
        format!("  \x1b[1;36m▸\x1b[0m \x1b[1m{label:<5}\x1b[0m  {detail}\x1b[K\n")
    } else {
        format!("    {label:<5}  {detail}\x1b[K\n")
    }
}

fn render_menu(snap: &UiSnapshot, selected: usize) -> String {
    let mic_badge = match snap.mic {
        Feature::On => "\x1b[32m[ON]\x1b[0m",
        Feature::Off => "\x1b[2m[OFF]\x1b[0m",
        Feature::Paused => "\x1b[33m[PAUSED]\x1b[0m",
        Feature::Restarting => "\x1b[33m[RETRY]\x1b[0m",
    };

    let pair_badge = match snap.conn {
        ConnKind::Approval => format!(
            "\x1b[33m[Approve {}]\x1b[0m  {} \x1b[2m(r reject)\x1b[0m",
            snap.code, snap.phone
        ),
        ConnKind::Connected => format!("\x1b[32m[Connected]\x1b[0m  {}", snap.phone),
        ConnKind::Connecting => "\x1b[2m[Connecting...]\x1b[0m".to_owned(),
        ConnKind::Reconnecting | ConnKind::NotConnected => "\x1b[2m[Refresh]\x1b[0m".to_owned(),
    };

    format!(
        "\x1b[H\
\x1b[1mOwlmic Lite\x1b[0m \x1b[2mv{}\x1b[0m\x1b[K\n\
{}\x1b[K\n\
\x1b[2m───────────────────────────────────────────\x1b[0m\x1b[K\n\
{}{}\
\x1b[K\n\
\x1b[2m↑/↓ Move · Enter Select · Esc Minimize · q Quit\x1b[0m\x1b[K\n\
\x1b[2mcam {} · spk {}\x1b[0m\x1b[K\n\x1b[J",
        env!("CARGO_PKG_VERSION"),
        render_status(snap),
        render_row(selected == 0, "Mic", mic_badge),
        render_row(selected == 1, "Pair", &pair_badge),
        feature_str(snap.cam),
        feature_str(snap.speaker),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_arrow_and_action_keys() {
        assert_eq!(parse_key(b"\x1b[A"), Some(Key::Up));
        assert_eq!(parse_key(b"\x1b[B"), Some(Key::Down));
        assert_eq!(parse_key(b"\r"), Some(Key::Select));
        assert_eq!(parse_key(b" "), Some(Key::Select));
        assert_eq!(parse_key(b"r"), Some(Key::Reject));
        assert_eq!(parse_key(b"x"), Some(Key::Reject));
        assert_eq!(parse_key(b"\x1b"), Some(Key::Minimize));
        assert_eq!(parse_key(b"\x03"), Some(Key::Minimize));
        assert_eq!(parse_key(b"q"), Some(Key::Quit));
    }

    #[test]
    fn renders_minimal_menu_with_footer_controls() {
        let snap = UiSnapshot {
            conn: ConnKind::Approval,
            phone: "Pixel".to_owned(),
            code: "4821".to_owned(),
            link: 3,
            mic: Feature::On,
            cam: Feature::Off,
            speaker: Feature::Off,
            ips: "192.168.1.2".to_owned(),
        };
        let out = render_menu(&snap, 0);
        assert!(out.contains("Mic"));
        assert!(out.contains("[Approve 4821]"));
        assert!(out.contains("Pixel"));
        assert!(out.contains("Esc Minimize"));
        assert!(out.contains("q Quit"));
        assert!(!out.contains("Minimize  ("));
    }

    #[test]
    fn renders_connected_phone_on_pair_row() {
        let snap = UiSnapshot {
            conn: ConnKind::Connected,
            phone: "Pixel 8".to_owned(),
            code: String::new(),
            link: 1,
            mic: Feature::On,
            cam: Feature::Off,
            speaker: Feature::Off,
            ips: "192.168.1.2".to_owned(),
        };
        let out = render_menu(&snap, 1);
        assert!(out.contains("[Connected]"));
        assert!(out.contains("Pixel 8"));
        assert!(out.contains("USB"));
    }
}
