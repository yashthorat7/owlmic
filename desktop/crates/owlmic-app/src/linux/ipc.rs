//! Unix domain socket IPC and status snapshots for the Linux host and CLI.

use crate::app::AppMsg;
use crate::linux::WakeFlag;
use owlmic_hub::{Outbox, Publisher};
use owlmic_ui::view::{
    Action, Connection, Feature, LINK_BLUETOOTH, LINK_USB_DEBUGGING, LINK_USB_TETHERING, LINK_WIFI,
    PanelState, Which,
};
use std::io::{BufRead, BufReader, Read, Write};
use std::os::unix::net::{UnixListener, UnixStream};
use std::path::PathBuf;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub(super) struct UiSnapshot {
    pub conn: ConnKind,
    pub phone: String,
    pub code: String,
    pub link: u8,
    pub mic: Feature,
    pub cam: Feature,
    pub speaker: Feature,
    pub ips: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub(super) enum ConnKind {
    #[default]
    NotConnected,
    Connecting,
    Approval,
    Connected,
    Reconnecting,
}

impl UiSnapshot {
    pub(super) fn from_panel(st: &PanelState) -> Self {
        let (conn, phone, code, link) = match &st.connection {
            Connection::NotConnected => (ConnKind::NotConnected, String::new(), String::new(), 0),
            Connection::Connecting { link } => {
                (ConnKind::Connecting, String::new(), String::new(), *link)
            }
            Connection::Approval { phone, code, link } => {
                (ConnKind::Approval, sanitize(phone), sanitize(code), *link)
            }
            Connection::Connected { phone, link, .. } => {
                (ConnKind::Connected, sanitize(phone), String::new(), *link)
            }
            Connection::Reconnecting { phone, link } => (
                ConnKind::Reconnecting,
                sanitize(phone),
                String::new(),
                *link,
            ),
        };
        let ips = if st.addresses.is_empty() {
            "none".to_owned()
        } else {
            st.addresses.join(", ")
        };
        Self {
            conn,
            phone,
            code,
            link,
            mic: st.mic,
            cam: st.camera,
            speaker: st.speaker,
            ips,
        }
    }

    pub(super) fn to_kv(&self) -> String {
        let state = match self.conn {
            ConnKind::NotConnected => "idle",
            ConnKind::Connecting => "connecting",
            ConnKind::Approval => "approval",
            ConnKind::Connected => "connected",
            ConnKind::Reconnecting => "reconnecting",
        };
        format!(
            "state={state}\nphone={}\ncode={}\nlink={}\nmic={}\ncam={}\nspeaker={}\nips={}\n",
            self.phone,
            self.code,
            self.link,
            feature_str(self.mic),
            feature_str(self.cam),
            feature_str(self.speaker),
            self.ips
        )
    }

    pub(super) fn from_kv(raw: &str) -> Option<Self> {
        let mut snap = Self::default();
        let mut saw_state = false;
        for line in raw.lines() {
            let Some((k, v)) = line.split_once('=') else {
                continue;
            };
            match k {
                "state" => {
                    saw_state = true;
                    snap.conn = match v {
                        "connecting" => ConnKind::Connecting,
                        "approval" => ConnKind::Approval,
                        "connected" => ConnKind::Connected,
                        "reconnecting" => ConnKind::Reconnecting,
                        _ => ConnKind::NotConnected,
                    };
                }
                "phone" => snap.phone = v.to_owned(),
                "code" => snap.code = v.to_owned(),
                "link" => snap.link = v.parse().unwrap_or(0),
                "mic" => snap.mic = parse_feature(v),
                "cam" => snap.cam = parse_feature(v),
                "speaker" => snap.speaker = parse_feature(v),
                "ips" => snap.ips = v.to_owned(),
                _ => {}
            }
        }
        saw_state.then_some(snap)
    }
}

fn sanitize(s: &str) -> String {
    s.replace(['\r', '\n'], " ")
}

pub(super) fn link_name(link: u8) -> &'static str {
    match link {
        LINK_USB_DEBUGGING => "USB",
        LINK_USB_TETHERING => "Tethering",
        LINK_WIFI => "Wi-Fi",
        LINK_BLUETOOTH => "Bluetooth",
        _ => "Link",
    }
}

pub(super) fn feature_str(f: Feature) -> &'static str {
    match f {
        Feature::On => "on",
        Feature::Off => "off",
        Feature::Paused => "paused",
        Feature::Restarting => "restarting",
    }
}

fn parse_feature(s: &str) -> Feature {
    match s {
        "on" => Feature::On,
        "paused" => Feature::Paused,
        "restarting" => Feature::Restarting,
        _ => Feature::Off,
    }
}

pub(super) fn format_status(st: &PanelState) -> String {
    let conn = match &st.connection {
        Connection::NotConnected => "Not connected".to_owned(),
        Connection::Connecting { link } => format!("Connecting ({})", link_name(*link)),
        Connection::Approval { phone, code, .. } => {
            format!("Waiting approval: \"{phone}\" (code {code})")
        }
        Connection::Connected { phone, link, .. } => {
            format!("Connected: {phone} ({})", link_name(*link))
        }
        Connection::Reconnecting { phone, .. } => format!("Reconnecting: {phone}"),
    };
    let ips = if st.addresses.is_empty() {
        "none".to_owned()
    } else {
        st.addresses.join(", ")
    };
    format!(
        "Status: {conn}\nMic: {} | Cam: {} | Speaker: {}\nIPs: {ips}\n",
        feature_str(st.mic),
        feature_str(st.camera),
        feature_str(st.speaker)
    )
}

pub(super) fn socket_path() -> PathBuf {
    if let Some(dir) = std::env::var_os("XDG_RUNTIME_DIR")
        && !dir.is_empty()
    {
        return PathBuf::from(dir).join("owlmic.sock");
    }
    let uid = unsafe { libc::getuid() };
    PathBuf::from(format!("/tmp/owlmic-{uid}.sock"))
}

pub(super) fn send_ipc_raw(cmd: &str, timeout: Duration) -> std::io::Result<String> {
    let path = socket_path();
    let mut stream = UnixStream::connect(&path)?;
    let _ = stream.set_read_timeout(Some(timeout));
    let _ = stream.set_write_timeout(Some(timeout));
    writeln!(stream, "{cmd}")?;
    stream.flush()?;
    let mut reply = String::new();
    stream.read_to_string(&mut reply)?;
    Ok(reply)
}

pub(super) fn send_ipc(cmd: &str) -> Result<(), Box<dyn std::error::Error>> {
    let path = socket_path();
    let reply = send_ipc_raw(cmd, Duration::from_secs(2)).map_err(|_| {
        format!(
            "Owlmic is not running (could not connect to {}). Start it with `owlmic`.",
            path.display()
        )
    })?;
    if reply.starts_with("Unknown command") || reply.starts_with("Invalid value") {
        return Err(reply.trim().into());
    }
    print!("{reply}");
    Ok(())
}

pub(super) fn try_query_running() -> Option<String> {
    let reply = send_ipc_raw("status", Duration::from_secs(1)).ok()?;
    (!reply.is_empty()).then_some(reply)
}

pub(super) fn query_snapshot() -> Option<UiSnapshot> {
    let reply = send_ipc_raw("status-kv", Duration::from_millis(500)).ok()?;
    UiSnapshot::from_kv(&reply)
}

pub(super) fn start_ipc_server(
    panel: Publisher<PanelState>,
    app: Outbox<AppMsg>,
    wake: Arc<WakeFlag>,
    signal_stop: &'static AtomicBool,
) -> Option<PathBuf> {
    let path = socket_path();
    let _ = std::fs::remove_file(&path);
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let listener = UnixListener::bind(&path).ok()?;
    let _ = listener.set_nonblocking(true);
    let sock_ret = path.clone();
    let _ = std::thread::Builder::new()
        .name("linux ipc".into())
        .spawn(move || {
            while !wake.is_done() && !signal_stop.load(Ordering::Acquire) {
                match listener.accept() {
                    Ok((stream, _)) => handle_ipc_client(stream, &panel, &app, &wake),
                    Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                        std::thread::sleep(Duration::from_millis(120));
                    }
                    Err(_) => break,
                }
            }
            let _ = std::fs::remove_file(&path);
        });
    Some(sock_ret)
}

fn handle_ipc_client(
    mut stream: UnixStream,
    panel: &Publisher<PanelState>,
    app: &Outbox<AppMsg>,
    wake: &WakeFlag,
) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
    let mut reader = BufReader::new(match stream.try_clone() {
        Ok(s) => s,
        Err(_) => return,
    });
    let mut line = String::new();
    if reader.read_line(&mut line).is_err() {
        return;
    }
    let parts: Vec<&str> = line.split_whitespace().collect();
    let reply = match parts.as_slice() {
        ["status"] => format_status(&panel.read()),
        ["status-kv"] => UiSnapshot::from_panel(&panel.read()).to_kv(),
        ["approve" | "pair"] => {
            app.send(AppMsg::Ui(Action::Allow));
            "Approved pending pairing.\n".to_owned()
        }
        ["reject"] => {
            app.send(AppMsg::Ui(Action::Deny));
            "Rejected pending pairing.\n".to_owned()
        }
        ["refresh"] => {
            app.send(AppMsg::Ui(Action::Refresh));
            "Refreshed local network announcements.\n".to_owned()
        }
        ["quit" | "stop"] => {
            wake.quit();
            "Stopping Owlmic.\n".to_owned()
        }
        ["mic", arg @ ..] => toggle_feature(Which::Mic, arg.first().copied(), panel, app),
        ["cam", arg @ ..] => toggle_feature(Which::Camera, arg.first().copied(), panel, app),
        ["speaker", arg @ ..] => toggle_feature(Which::Speaker, arg.first().copied(), panel, app),
        _ => "Unknown command.\n".to_owned(),
    };
    let _ = stream.write_all(reply.as_bytes());
}

fn toggle_feature(
    which: Which,
    arg: Option<&str>,
    panel: &Publisher<PanelState>,
    app: &Outbox<AppMsg>,
) -> String {
    let st = panel.read();
    let cur = match which {
        Which::Mic => st.mic,
        Which::Camera => st.camera,
        Which::Speaker => st.speaker,
    };
    let is_on = cur == Feature::On;
    let want = match arg {
        Some("on") => Some(true),
        Some("off") => Some(false),
        None | Some("toggle") => Some(!is_on),
        Some(bad) => return format!("Invalid value `{bad}` (expected on|off|toggle).\n"),
    };
    if let Some(target_on) = want
        && target_on != is_on
    {
        app.send(AppMsg::Ui(Action::Pause(which)));
    }
    "OK\n".to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn snapshot_kv_round_trips() {
        let snap = UiSnapshot {
            conn: ConnKind::Approval,
            phone: "Pixel 8".to_owned(),
            code: "4821".to_owned(),
            link: 3,
            mic: Feature::On,
            cam: Feature::Off,
            speaker: Feature::Paused,
            ips: "192.168.1.10".to_owned(),
        };
        let parsed = UiSnapshot::from_kv(&snap.to_kv()).expect("valid kv");
        assert_eq!(parsed, snap);
    }
}
