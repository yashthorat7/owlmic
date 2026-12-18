//! Minimal 3-item arrow-key terminal menu for Owlmic on Linux.

use crate::app::AppMsg;
use crate::linux::WakeFlag;
use crate::linux::ipc::{self, ConnKind, UiSnapshot, feature_str, link_name};
use owlmic_hub::{Outbox, Publisher};
use owlmic_ui::view::{Action, Feature, PanelState, Which};
use std::io::Write;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Key {
    Up,
    Down,
    Select,
    Reject,
    Camera,
    Speaker,
    Quit,
}

enum Backend {
    Local {
        panel: Publisher<PanelState>,
        app: Outbox<AppMsg>,
        wake: Arc<WakeFlag>,
    },
    Remote,
}

pub(super) fn is_interactive() -> bool {
    unsafe { libc::isatty(libc::STDIN_FILENO) == 1 && libc::isatty(libc::STDOUT_FILENO) == 1 }
}

/// Runs the interactive 3-item menu in the foreground process.
pub(super) fn run_local(
    panel: Publisher<PanelState>,
    app: Outbox<AppMsg>,
    wake: Arc<WakeFlag>,
    signal_stop: &'static AtomicBool,
) {
    let initial = UiSnapshot::from_panel(&panel.read());
    run_loop(
        Backend::Local { panel, app, wake },
        initial,
        signal_stop,
        "Owlmic stopped.\n",
    );
}

/// Attaches the 3-item menu to an already-running daemon over the Unix socket.
/// Returns `false` if the running instance does not support live snapshot queries.
pub(super) fn run_remote(signal_stop: &'static AtomicBool) -> bool {
    let Some(initial) = ipc::query_snapshot() else {
        return false;
    };
    run_loop(Backend::Remote, initial, signal_stop, "");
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
        [b'q' | b'Q'] | [0x03] | [0x1b] => Some(Key::Quit),
        _ => None,
    }
}

fn run_loop(
    backend: Backend,
    mut cached_snap: UiSnapshot,
    signal_stop: &'static AtomicBool,
    exit_msg: &str,
) {
    let Ok(raw) = RawTerminal::enter() else {
        return;
    };
    let is_remote = matches!(backend, Backend::Remote);
    let mut selected: usize = 0;
    let mut last_render = String::new();
    let mut last_poll = Instant::now();

    loop {
        if signal_stop.load(Ordering::Acquire) {
            break;
        }
        match &backend {
            Backend::Local { panel, wake, .. } => {
                if wake.is_done() {
                    break;
                }
                cached_snap = UiSnapshot::from_panel(&panel.read());
            }
            Backend::Remote => {
                if last_poll.elapsed() >= Duration::from_millis(250) {
                    last_poll = Instant::now();
                    let Some(s) = ipc::query_snapshot() else {
                        break;
                    };
                    cached_snap = s;
                }
            }
        }

        let frame = render_menu(&cached_snap, selected, is_remote);
        if frame != last_render {
            let mut out = std::io::stdout().lock();
            let _ = out.write_all(frame.as_bytes());
            let _ = out.flush();
            last_render = frame;
        }

        let Some(key) = read_key(120) else {
            continue;
        };
        let mut send = |cmd: &str, action: Action| {
            dispatch(&backend, cmd, action);
            last_poll = Instant::now() - Duration::from_secs(1);
        };
        match key {
            Key::Up => selected = if selected == 0 { 2 } else { selected - 1 },
            Key::Down => selected = (selected + 1) % 3,
            Key::Quit => {
                if let Backend::Local { wake, .. } = &backend {
                    wake.quit();
                }
                break;
            }
            Key::Reject => {
                if cached_snap.conn == ConnKind::Approval {
                    send("reject", Action::Deny);
                }
            }
            Key::Camera => send("cam toggle", Action::Pause(Which::Camera)),
            Key::Speaker => send("speaker toggle", Action::Pause(Which::Speaker)),
            Key::Select => match selected {
                0 => send("mic toggle", Action::Pause(Which::Mic)),
                1 => {
                    if cached_snap.conn == ConnKind::Approval {
                        send("approve", Action::Allow);
                    } else {
                        send("refresh", Action::Refresh);
                    }
                }
                _ => {
                    match &backend {
                        Backend::Local { wake, .. } => wake.quit(),
                        Backend::Remote => {
                            let _ = ipc::send_ipc_raw("quit", Duration::from_secs(1));
                        }
                    }
                    break;
                }
            },
        }
    }

    drop(raw);
    if !exit_msg.is_empty() {
        print!("{exit_msg}");
    }
}

fn dispatch(backend: &Backend, ipc_cmd: &str, action: Action) {
    match backend {
        Backend::Local { app, .. } => app.send(AppMsg::Ui(action)),
        Backend::Remote => {
            let _ = ipc::send_ipc_raw(ipc_cmd, Duration::from_secs(1));
        }
    }
}

fn render_menu(snap: &UiSnapshot, selected: usize, is_remote: bool) -> String {
    let status = match snap.conn {
        ConnKind::NotConnected => format!("Waiting for phone · {}", snap.ips),
        ConnKind::Connecting => format!("Connecting ({})", link_name(snap.link)),
        ConnKind::Approval => format!(
            "\x1b[33mPairing request: {} · code {}\x1b[0m",
            snap.phone, snap.code
        ),
        ConnKind::Connected => format!(
            "\x1b[32mConnected: {}\x1b[0m ({})",
            snap.phone,
            link_name(snap.link)
        ),
        ConnKind::Reconnecting => format!("Reconnecting: {}", snap.phone),
    };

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

    let quit_label = if is_remote { "Stop daemon" } else { "Quit" };

    let row = |idx: usize, label: &str, detail: &str| -> String {
        let marker = if selected == idx {
            "\x1b[1;36m▸\x1b[0m"
        } else {
            " "
        };
        let name = if selected == idx {
            format!("\x1b[1m{label:<6}\x1b[0m")
        } else {
            format!("{label:<6}")
        };
        if detail.is_empty() {
            format!("  {marker} {}\x1b[K\n", name.trim_end())
        } else {
            format!("  {marker} {name}  {detail}\x1b[K\n")
        }
    };

    let exit_hint = if is_remote { "q Detach" } else { "q Quit" };
    let extras = format!(
        "\x1b[2mcam {} · spk {}\x1b[0m",
        feature_str(snap.cam),
        feature_str(snap.speaker)
    );

    format!(
        "\x1b[H\
\x1b[1mOwlmic\x1b[0m v{}\x1b[K\n\
{status}\x1b[K\n\
────────────────────────────────────────\x1b[K\n\
{}{}{}\
\x1b[K\n\
\x1b[2m↑/↓ Move · Enter Select · {exit_hint}\x1b[0m · {extras}\x1b[K\n\x1b[J",
        env!("CARGO_PKG_VERSION"),
        row(0, "Mic", mic_badge),
        row(1, "Pair", &pair_badge),
        row(2, quit_label, ""),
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
        assert_eq!(parse_key(b"q"), Some(Key::Quit));
        assert_eq!(parse_key(b"\x1b"), Some(Key::Quit));
    }

    #[test]
    fn renders_three_menu_items() {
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
        let out = render_menu(&snap, 0, false);
        assert!(out.contains("Mic"));
        assert!(out.contains("[Approve 4821]"));
        assert!(out.contains("Pixel"));
        assert!(out.contains("Quit"));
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
        let out = render_menu(&snap, 1, true);
        assert!(out.contains("[Connected]"));
        assert!(out.contains("Pixel 8"));
        assert!(out.contains("USB"));
        assert!(out.contains("Stop daemon"));
        assert!(out.contains("q Detach"));
    }
}
