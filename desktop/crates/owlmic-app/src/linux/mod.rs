//! Owlmic host service, virtual device coordinator, and CLI/TUI entrypoint for Linux.

mod devices;
mod ipc;
mod tui;

use crate::app::{AppHub, AppMsg, Wiring};
use crate::sinks::{CameraSink, MicSink};
use devices::{LinuxDeviceMsg, spawn_device_hub};
use owlmic_hub::{Health, Outbox, Publisher, mailbox, mailbox_with, spawn_supervised, supervise};
use owlmic_link::answerer::{Answerer, IsApproved, Me};
use owlmic_link::netinfo::{Adapters, NetInfo};
use owlmic_link::server::{self, Shared};
use owlmic_link::{BtAddr, LinkHub, LinkMsg, Routes};
use owlmic_media::audio::mic::MicReceiver;
use owlmic_media::audio::pipeline::JitterBuffer;
use owlmic_media::audio::speaker::SpeakerSender;
use owlmic_media::hub::{Media, MediaEvent, MediaHub};
use owlmic_media::video::receiver::VideoReceiver;
use owlmic_proto::messages::Message;
use owlmic_session::{Identity, SessionHub, hex};
use owlmic_settings::hub::SettingsHub;
use owlmic_settings::store::{PlainProtector, Store};
use owlmic_ui::view::{Action, Connection, PanelState};
use std::net::TcpListener;
use std::os::unix::process::CommandExt;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex, mpsc};
use std::time::{Duration, Instant};

const TCP_PORT: u16 = 7653;
const BEACON_PORT: u16 = 7654;
const MEDIA_PORT: u16 = 7655;

type AnswererSlot = Arc<Mutex<Option<Arc<Answerer>>>>;

static SIGNAL_STOP: AtomicBool = AtomicBool::new(false);

extern "C" fn on_signal(_: libc::c_int) {
    SIGNAL_STOP.store(true, Ordering::Release);
}

fn install_signal_handlers(ignore_hup: bool) {
    unsafe {
        libc::signal(libc::SIGINT, on_signal as *const () as libc::sighandler_t);
        libc::signal(libc::SIGTERM, on_signal as *const () as libc::sighandler_t);
        libc::signal(libc::SIGPIPE, libc::SIG_IGN);
        if ignore_hup {
            libc::signal(libc::SIGHUP, libc::SIG_IGN);
        }
    }
}

pub(super) struct WakeFlag {
    done: Mutex<bool>,
    cv: Condvar,
}

impl WakeFlag {
    fn new() -> Self {
        Self {
            done: Mutex::new(false),
            cv: Condvar::new(),
        }
    }

    fn wake(&self) {
        self.cv.notify_all();
    }

    pub(super) fn quit(&self) {
        *self.done.lock().unwrap_or_else(|p| p.into_inner()) = true;
        self.cv.notify_all();
    }

    pub(super) fn is_done(&self) -> bool {
        *self.done.lock().unwrap_or_else(|p| p.into_inner())
    }
}

/// CLI entrypoint for Linux: runs the server, interactive TUI, or talks to an already running instance.
pub fn cli(args: &[String]) -> Result<(), Box<dyn std::error::Error>> {
    let mut daemon = false;
    let mut cli_only = false;
    let mut cmd_idx: Option<usize> = None;

    for (idx, arg) in args.iter().enumerate() {
        match arg.as_str() {
            "-h" | "--help" | "help" if cmd_idx.is_none() => {
                print_help();
                return Ok(());
            }
            "-V" | "--version" | "version" if cmd_idx.is_none() => {
                println!("owlmic {}", env!("CARGO_PKG_VERSION"));
                return Ok(());
            }
            "--daemon" if cmd_idx.is_none() => daemon = true,
            "--cli" if cmd_idx.is_none() => cli_only = true,
            _ if cmd_idx.is_none() => cmd_idx = Some(idx),
            _ => {}
        }
    }

    if let Some(idx) = cmd_idx {
        let first = args[idx].as_str();
        return match first {
            "status" | "approve" | "pair" | "reject" | "quit" | "stop" | "mic" | "cam"
            | "speaker" | "refresh" => ipc::send_ipc(&args[idx..].join(" ")),
            other => Err(format!("Unknown argument `{other}`. Run `owlmic --help`.").into()),
        };
    }

    run(daemon, cli_only)
}

fn print_help() {
    println!(
        "\
Owlmic PC Server v{} (Linux)

Usage:
  owlmic                  Start background server (if needed) and open interactive menu
  owlmic --cli            Same as above, suppressing desktop popups/notifications
  owlmic --daemon         Run in foreground daemon mode (for systemd / scripts)
  owlmic status           Show current connection, IPs, and pairing code
  owlmic approve          Approve a pending phone pairing request
  owlmic reject           Reject a pending phone pairing request
  owlmic mic [on|off]     Toggle or set microphone streaming
  owlmic cam [on|off]     Toggle or set camera streaming
  owlmic speaker [on|off] Toggle or set speaker loopback
  owlmic refresh          Re-announce this PC on local networks
  owlmic quit             Stop the running Owlmic server",
        env!("CARGO_PKG_VERSION")
    );
}

fn addresses() -> Vec<String> {
    Adapters::networks()
        .iter()
        .map(|n| n.address.to_string())
        .collect()
}

fn report(app: &Outbox<AppMsg>, name: &'static str) -> impl Fn(Health) + Send + 'static {
    let app = app.clone();
    move |health| app.send(AppMsg::Unit { name, health })
}

fn spawn_background_daemon(cli_only: bool) -> Result<(), Box<dyn std::error::Error>> {
    let exe = std::env::current_exe()?;
    let mut cmd = Command::new(exe);
    cmd.arg("--daemon");
    if cli_only {
        cmd.arg("--cli");
    }
    cmd.stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    // Detach into a new session so closing the terminal never terminates the background server.
    unsafe {
        cmd.pre_exec(|| {
            if libc::setsid() == -1 {
                return Err(std::io::Error::last_os_error());
            }
            Ok(())
        });
    }
    let mut child = cmd.spawn()?;
    let deadline = Instant::now() + Duration::from_secs(3);
    while Instant::now() < deadline {
        if ipc::query_snapshot().is_some() {
            return Ok(());
        }
        if let Some(status) = child.try_wait()? {
            return Err(format!("Owlmic daemon exited early ({status}).").into());
        }
        std::thread::sleep(Duration::from_millis(25));
    }
    Err("Timed out waiting for Owlmic background daemon to start.".into())
}

/// Runs the Owlmic host service on Linux until Quit or SIGINT/SIGTERM.
pub fn run(daemon: bool, cli_only: bool) -> Result<(), Box<dyn std::error::Error>> {
    install_signal_handlers(daemon);
    if !daemon && tui::is_interactive() {
        if ipc::try_query_running().is_none() {
            spawn_background_daemon(cli_only)?;
        }
        if tui::run_remote(&SIGNAL_STOP) {
            return Ok(());
        }
        if let Some(running_status) = ipc::try_query_running() {
            println!(
                "Owlmic is already running.\n{running_status}Control with: owlmic status | owlmic approve | owlmic quit"
            );
            return Ok(());
        }
    }
    if let Some(running_status) = ipc::try_query_running() {
        println!(
            "Owlmic is already running.\n{running_status}Control with: owlmic status | owlmic approve | owlmic quit"
        );
        return Ok(());
    }

    let dir = owlmic_settings::default_dir()
        .ok_or("Could not determine config directory ($XDG_CONFIG_HOME / $HOME)")?;
    let store = Arc::new(Store::open(
        dir.join("owlmic.json"),
        Box::new(PlainProtector),
    ));
    let identity = Arc::new(Identity::load_or_create(&store));

    let (app, app_in) = mailbox_with(512, AppMsg::droppable);
    let (link, link_in) = mailbox_with(512, LinkMsg::droppable);
    let (session, session_in) = mailbox(64);
    let (media, media_in) = mailbox(64);
    let (settings, settings_in) = mailbox(64);

    let wake = Arc::new(WakeFlag::new());
    let w = wake.clone();
    let panel = Publisher::new(PanelState::default(), move || w.wake());

    let jitter = Arc::new(JitterBuffer::new());
    let mic = Arc::new(MicReceiver::new(jitter.clone()));
    let a = app.clone();
    let video = Arc::new(VideoReceiver::new(move || {
        a.send(AppMsg::Media(MediaEvent::ToPhone(Message::KeyframeRequest)))
    }));
    let video_metrics = video.metrics();
    let routes = Arc::new(Routes::new(
        Some(Arc::new(MicSink(mic.clone()))),
        Some(Arc::new(CameraSink(video.clone()))),
    ));
    let r = routes.clone();
    let speaker = Arc::new(SpeakerSender::new(Box::new(move |ts, payload| {
        r.send_speaker(ts, payload)
    })));

    let quiet_logs = Arc::new(AtomicBool::new(false));
    let dev_tx = spawn_device_hub(
        jitter.clone(),
        speaker.clone(),
        video.clone(),
        app.clone(),
        quiet_logs,
    )?;

    let slot = AnswererSlot::default();
    {
        let (link, session, media, settings, dev_tx, store, panel, wake, app_out, answerer) = (
            link.clone(),
            session.clone(),
            media.clone(),
            settings.clone(),
            dev_tx.clone(),
            store.clone(),
            panel.clone(),
            wake.clone(),
            app.clone(),
            slot.clone(),
        );
        spawn_supervised(
            "app",
            move || {
                let d = dev_tx.clone();
                let w = wake.clone();
                let rf_slot = answerer.clone();
                let rf_app = app_out.clone();
                let wiring = Wiring {
                    link: link.clone(),
                    session: session.clone(),
                    media: media.clone(),
                    settings: settings.clone(),
                    devices: Box::new(move |c| {
                        let _ = d.send(LinuxDeviceMsg::Cmd(c));
                    }),
                    autostart: Box::new(|_| {}),
                    refresh: Box::new(move || {
                        announce(&rf_slot);
                        rf_app.send(AppMsg::Addresses(addresses()));
                    }),
                    quit: Box::new(move || w.quit()),
                };
                AppHub::new(wiring, store.clone(), panel.clone())
            },
            app_in,
            |_| {},
        );
    }

    let a = app.clone();
    let s = store.clone();
    spawn_supervised(
        "session",
        move || {
            let a = a.clone();
            SessionHub::new(s.clone(), move |e| a.send(AppMsg::Session(e)))
        },
        session_in,
        report(&app, "session"),
    );

    let a = app.clone();
    let s = store.clone();
    spawn_supervised(
        "settings",
        move || {
            let a = a.clone();
            SettingsHub::new(s.clone(), move |e| a.send(AppMsg::Settings(e)))
        },
        settings_in,
        report(&app, "settings"),
    );

    let a = app.clone();
    let m = (jitter, mic, speaker, video);
    spawn_supervised(
        "media",
        move || {
            let a = a.clone();
            let media = Media {
                jitter: m.0.clone(),
                mic: m.1.clone(),
                speaker: m.2.clone(),
                video: m.3.clone(),
            };
            MediaHub::new(media, move |e| a.send(AppMsg::Media(e)))
        },
        media_in,
        report(&app, "media"),
    );

    let (a, l, s, vm) = (app.clone(), link.clone(), store, video_metrics);
    std::thread::Builder::new()
        .name("startup".into())
        .spawn(move || network(identity, routes, s, (l, link_in), a, vm, slot))?;

    let sock_path = ipc::start_ipc_server(panel.clone(), app.clone(), wake.clone(), &SIGNAL_STOP);
    let allow_gui_prompts = !cli_only;
    start_state_watcher(
        panel.clone(),
        app.clone(),
        wake.clone(),
        true,
        allow_gui_prompts,
    );

    println!(
        "Owlmic v{} daemon started (TCP :{TCP_PORT}, UDP :{BEACON_PORT}/:{MEDIA_PORT})",
        env!("CARGO_PKG_VERSION")
    );
    while !wake.is_done() && !SIGNAL_STOP.load(Ordering::Acquire) {
        let guard = wake.done.lock().unwrap_or_else(|p| p.into_inner());
        if !*guard {
            let _ = wake.cv.wait_timeout(guard, Duration::from_millis(250));
        }
    }

    if let Some(p) = sock_path {
        let _ = std::fs::remove_file(p);
    }
    link.send(LinkMsg::Shutdown);
    let (done, wait) = mpsc::sync_channel(1);
    let _ = dev_tx.send(LinuxDeviceMsg::Shutdown(done));
    let _ = wait.recv_timeout(Duration::from_secs(2));
    owlmic_link::adb::shutdown();
    std::thread::sleep(Duration::from_millis(80));
    Ok(())
}

fn start_state_watcher(
    panel: Publisher<PanelState>,
    app: Outbox<AppMsg>,
    wake: Arc<WakeFlag>,
    log_stdout: bool,
    allow_gui_prompts: bool,
) {
    let _ = std::thread::Builder::new()
        .name("linux watcher".into())
        .spawn(move || {
            let mut last_conn: Option<Connection> = None;
            let mut prompted_code: Option<String> = None;
            while !wake.is_done() && !SIGNAL_STOP.load(Ordering::Acquire) {
                let st = panel.read();
                if last_conn.as_ref() != Some(&st.connection) {
                    match &st.connection {
                        Connection::Approval { phone, code, .. } => {
                            if log_stdout {
                                println!(
                                    "Pairing request from \"{phone}\" — 4-digit code: {code} (run `owlmic approve`)"
                                );
                            }
                            if allow_gui_prompts {
                                owlmic_linux::notify(
                                    "Owlmic Pairing Request",
                                    &format!("{phone} — code: {code}"),
                                );
                                if prompted_code.as_deref() != Some(code.as_str()) {
                                    prompted_code = Some(code.clone());
                                    let phone = phone.clone();
                                    let code = code.clone();
                                    let a = app.clone();
                                    let _ = std::thread::Builder::new()
                                        .name("linux pair dialog".into())
                                        .spawn(move || {
                                            if let Some(allow) =
                                                owlmic_linux::prompt_pairing_dialog(&phone, &code)
                                            {
                                                a.send(AppMsg::Ui(if allow {
                                                    Action::Allow
                                                } else {
                                                    Action::Deny
                                                }));
                                            }
                                        });
                                }
                            }
                        }
                        Connection::Connected { phone, link, .. } => {
                            prompted_code = None;
                            if log_stdout {
                                println!("Connected to {phone} ({})", ipc::link_name(*link));
                            }
                            if allow_gui_prompts {
                                owlmic_linux::notify(
                                    "Owlmic Connected",
                                    &format!("{phone} connected"),
                                );
                            }
                        }
                        Connection::NotConnected if last_conn.is_some() => {
                            prompted_code = None;
                            if log_stdout {
                                println!("Phone disconnected; waiting for connection...");
                            }
                        }
                        _ => {}
                    }
                    last_conn = Some(st.connection.clone());
                }
                let guard = wake.done.lock().unwrap_or_else(|p| p.into_inner());
                if !*guard {
                    let _ = wake.cv.wait_timeout(guard, Duration::from_millis(300));
                }
            }
        });
}

fn network(
    identity: Arc<Identity>,
    routes: Arc<Routes>,
    store: Arc<Store>,
    (link, link_in): (Outbox<LinkMsg>, owlmic_hub::Inbox<LinkMsg>),
    app: Outbox<AppMsg>,
    video_metrics: Arc<[std::sync::atomic::AtomicU64; 3]>,
    slot: AnswererSlot,
) {
    let net: Arc<dyn NetInfo> = Arc::new(Adapters);
    let busy = Arc::new(AtomicBool::new(false));
    let udp = match owlmic_link::udp::bind(MEDIA_PORT) {
        Ok(u) => Some(Arc::new(u)),
        Err(e) => {
            app.send(AppMsg::Unit {
                name: "udp",
                health: Health::Failed(e.to_string()),
            });
            None
        }
    };
    let media_port = udp
        .as_ref()
        .and_then(|u| u.local_addr().ok())
        .map_or(MEDIA_PORT, |a| a.port());
    let me = Me {
        pc_id: identity.pc_id,
        key_hint: identity.key_hint(),
        name: identity.name.clone(),
        tcp_port: TCP_PORT,
        media_port,
    };
    let shared = Arc::new(Shared::new(routes.clone(), link.clone(), net.clone()));

    let s = shared.clone();
    supervise(
        "control listener",
        move |up| {
            let listener = TcpListener::bind(("0.0.0.0", TCP_PORT)).map_err(|e| e.to_string())?;
            up();
            server::serve(listener, s.clone())
        },
        report(&app, "listener"),
    );
    if let Some(u) = udp.clone() {
        let (r, l) = (routes.clone(), link.clone());
        supervise(
            "udp media",
            move |up| {
                up();
                owlmic_link::udp::run(&u, &r, &l)
            },
            report(&app, "udp"),
        );
    }
    let bt_addr = BtAddr::default();
    let (s, b) = (shared.clone(), bt_addr.clone());
    supervise(
        "bluetooth",
        move |up| owlmic_link::bt::serve(&s, &b, up),
        report(&app, "bluetooth"),
    );
    supervise("adb", owlmic_link::adb::watch, report(&app, "adb"));

    let a = app.clone();
    let (b, r, vm) = (busy.clone(), routes, video_metrics);
    spawn_supervised(
        "link",
        move || {
            let a = a.clone();
            LinkHub::new(
                identity.clone(),
                r.clone(),
                udp.clone(),
                b.clone(),
                move |e| a.send(AppMsg::Link(e)),
            )
            .with_bt_addr(bt_addr.clone())
            .with_video_metrics(vm.clone())
        },
        link_in,
        report(&app, "link"),
    );

    let approved: IsApproved = Arc::new(move |id: &[u8; 16]| {
        store.read(|d| d.phones.get(&hex(id)).is_some_and(|p| !p.blocked))
    });
    let s = slot.clone();
    supervise(
        "answerer",
        move |up| {
            let a = Answerer::bind(
                BEACON_PORT,
                me.clone(),
                busy.clone(),
                approved.clone(),
                net.clone(),
            )
            .map_err(|e| e.to_string())?;
            let a = Arc::new(a);
            *s.lock().unwrap_or_else(|p| p.into_inner()) = Some(a.clone());
            up();
            a.announce(BEACON_PORT);
            let stopped = a.run();
            *s.lock().unwrap_or_else(|p| p.into_inner()) = None;
            stopped
        },
        report(&app, "answerer"),
    );

    let mut last_ips = addresses();
    app.send(AppMsg::Addresses(last_ips.clone()));
    let _ = std::thread::Builder::new()
        .name("linux netwatch".into())
        .spawn(move || {
            loop {
                std::thread::sleep(Duration::from_secs(5));
                if SIGNAL_STOP.load(Ordering::Acquire) {
                    break;
                }
                let ips = addresses();
                if ips != last_ips {
                    last_ips = ips.clone();
                    announce(&slot);
                    app.send(AppMsg::Addresses(ips));
                }
            }
        });
}

fn announce(slot: &AnswererSlot) {
    if let Some(a) = slot.lock().unwrap_or_else(|p| p.into_inner()).clone() {
        let _ = std::thread::Builder::new()
            .name("announce".into())
            .spawn(move || a.announce(BEACON_PORT));
    }
}
