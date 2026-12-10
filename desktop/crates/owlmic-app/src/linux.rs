//! Owlmic host service, virtual device coordinator, and CLI/IPC entrypoint for Linux.

use crate::app::{AppHub, AppMsg, DeviceCommand, Wiring};
use crate::sinks::{CameraSink, MicSink};
use owlmic_devices::DeviceHealth;
use owlmic_hub::{Health, Outbox, Publisher, mailbox, mailbox_with, spawn_supervised, supervise};
use owlmic_link::answerer::{Answerer, IsApproved, Me};
use owlmic_link::netinfo::{Adapters, NetInfo};
use owlmic_link::server::{self, Shared};
use owlmic_link::{BtAddr, LinkHub, LinkMsg, Routes};
use owlmic_linux::{
    PipeWireLoopback, PipeWireMic, SpeakerLoopback, V4l2Cam, VirtualCam, VirtualMic,
};
use owlmic_media::audio::mic::MicReceiver;
use owlmic_media::audio::pipeline::JitterBuffer;
use owlmic_media::audio::speaker::SpeakerSender;
use owlmic_media::hub::{Media, MediaEvent, MediaHub};
use owlmic_media::video::Framing;
use owlmic_media::video::receiver::VideoReceiver;
use owlmic_proto::messages::Message;
use owlmic_session::{Identity, SessionHub, hex};
use owlmic_settings::hub::SettingsHub;
use owlmic_settings::store::{PlainProtector, Store};
use owlmic_ui::view::{Action, Connection, Feature, PanelState, Which};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpListener;
use std::os::unix::net::{UnixListener, UnixStream};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex, mpsc};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

const TCP_PORT: u16 = 7653;
const BEACON_PORT: u16 = 7654;
const MEDIA_PORT: u16 = 7655;
const CAM_WIDTH: usize = 1920;
const CAM_HEIGHT: usize = 1080;

type AnswererSlot = Arc<Mutex<Option<Arc<Answerer>>>>;

static SIGNAL_STOP: AtomicBool = AtomicBool::new(false);

extern "C" fn on_signal(_: libc::c_int) {
    SIGNAL_STOP.store(true, Ordering::Release);
}

fn install_signal_handlers() {
    unsafe {
        libc::signal(libc::SIGINT, on_signal as *const () as libc::sighandler_t);
        libc::signal(libc::SIGTERM, on_signal as *const () as libc::sighandler_t);
        libc::signal(libc::SIGPIPE, libc::SIG_IGN);
    }
}

fn is_tty() -> bool {
    unsafe { libc::isatty(libc::STDIN_FILENO) == 1 }
}

fn socket_path() -> PathBuf {
    if let Some(dir) = std::env::var_os("XDG_RUNTIME_DIR")
        && !dir.is_empty()
    {
        return PathBuf::from(dir).join("owlmic.sock");
    }
    let uid = unsafe { libc::getuid() };
    PathBuf::from(format!("/tmp/owlmic-{uid}.sock"))
}

/// CLI entrypoint for Linux: runs the server or talks to an already running instance.
pub fn cli(args: &[String]) -> Result<(), Box<dyn std::error::Error>> {
    let first = args.first().map(String::as_str);
    match first {
        Some("-h" | "--help" | "help") => {
            print_help();
            Ok(())
        }
        Some("-V" | "--version" | "version") => {
            println!("owlmic {}", env!("CARGO_PKG_VERSION"));
            Ok(())
        }
        Some("--daemon") | None => run(first == Some("--daemon")),
        Some(
            "status" | "approve" | "pair" | "reject" | "quit" | "stop" | "mic" | "cam" | "speaker"
            | "refresh",
        ) => {
            let line = args.join(" ");
            send_ipc(&line)
        }
        Some(other) => Err(format!("Unknown argument `{other}`. Run `owlmic --help`.").into()),
    }
}

fn print_help() {
    println!(
        "\
Owlmic PC Server v{} (Linux)

Usage:
  owlmic                 Start the Owlmic PC server (interactive if in terminal)
  owlmic --daemon        Start in background / systemd daemon mode
  owlmic status          Show current connection, IPs, and pairing code
  owlmic approve         Approve a pending phone pairing request
  owlmic reject          Reject a pending phone pairing request
  owlmic mic [on|off]    Toggle or set microphone streaming
  owlmic cam [on|off]    Toggle or set camera streaming
  owlmic speaker [on|off] Toggle or set speaker loopback
  owlmic refresh         Re-announce this PC on local networks
  owlmic quit            Stop the running Owlmic server",
        env!("CARGO_PKG_VERSION")
    );
}

fn send_ipc(cmd: &str) -> Result<(), Box<dyn std::error::Error>> {
    let path = socket_path();
    let mut stream = UnixStream::connect(&path).map_err(|_| {
        format!(
            "Owlmic is not running (could not connect to {}). Start it with `owlmic`.",
            path.display()
        )
    })?;
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
    writeln!(stream, "{cmd}")?;
    stream.flush()?;
    let mut reply = String::new();
    stream.read_to_string(&mut reply)?;
    print!("{reply}");
    Ok(())
}

fn try_query_running() -> Option<String> {
    let mut stream = UnixStream::connect(socket_path()).ok()?;
    let _ = stream.set_read_timeout(Some(Duration::from_secs(1)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(1)));
    writeln!(stream, "status").ok()?;
    stream.flush().ok()?;
    let mut reply = String::new();
    stream.read_to_string(&mut reply).ok()?;
    (!reply.is_empty()).then_some(reply)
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

struct WakeFlag {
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

    fn quit(&self) {
        *self.done.lock().unwrap_or_else(|p| p.into_inner()) = true;
        self.cv.notify_all();
    }

    fn is_done(&self) -> bool {
        *self.done.lock().unwrap_or_else(|p| p.into_inner())
    }
}

enum LinuxDeviceMsg {
    Cmd(DeviceCommand),
    Shutdown(mpsc::SyncSender<()>),
}

struct MicPump {
    stop: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

impl MicPump {
    fn start(jitter: Arc<JitterBuffer>) -> Self {
        let stop = Arc::new(AtomicBool::new(false));
        let s = stop.clone();
        let thread = std::thread::Builder::new()
            .name("linux mic".into())
            .spawn(move || {
                let mut mic = PipeWireMic::new();
                jitter.set_output_rate(48_000);
                let mut f32_buf = [0.0f32; 480];
                let mut i16_buf = [0i16; 480];
                let mut warned = false;
                let step = Duration::from_millis(10);
                let mut next_tick = Instant::now() + step;
                while !s.load(Ordering::Acquire) {
                    jitter.pop_samples(&mut f32_buf, 1);
                    for (dst, &src) in i16_buf.iter_mut().zip(f32_buf.iter()) {
                        *dst = (src.clamp(-1.0, 1.0) * 32767.0) as i16;
                    }
                    if let Err(e) = mic.feed_pcm(&i16_buf) {
                        if !warned {
                            eprintln!("Owlmic mic warning: {e}");
                            warned = true;
                        }
                        std::thread::sleep(Duration::from_millis(250));
                        next_tick = Instant::now() + step;
                    } else {
                        warned = false;
                        let now = Instant::now();
                        if next_tick > now {
                            std::thread::sleep(next_tick - now);
                            next_tick += step;
                        } else if now.duration_since(next_tick) > Duration::from_millis(50) {
                            next_tick = now + step;
                        } else {
                            next_tick += step;
                        }
                    }
                }
            })
            .ok();
        Self { stop, thread }
    }
}

impl Drop for MicPump {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Release);
        if let Some(t) = self.thread.take() {
            let _ = t.join();
        }
    }
}

struct CamPump {
    stop: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

impl CamPump {
    fn start(video: Arc<VideoReceiver>, framing: Framing, mirror: bool) -> Self {
        let stop = Arc::new(AtomicBool::new(false));
        let s = stop.clone();
        let thread = std::thread::Builder::new()
            .name("linux cam".into())
            .spawn(move || run_cam_loop(&video, framing, mirror, &s))
            .ok();
        Self { stop, thread }
    }
}

impl Drop for CamPump {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Release);
        if let Some(t) = self.thread.take() {
            let _ = t.join();
        }
    }
}

fn spawn_ffmpeg_decoder(framing: Framing, mirror: bool) -> Option<Child> {
    let scale = match framing {
        Framing::Fit => {
            "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:black"
        }
        Framing::Fill => "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080",
    };
    let vf = if mirror {
        format!("{scale},hflip")
    } else {
        scale.to_owned()
    };
    Command::new("ffmpeg")
        .args([
            "-hide_banner",
            "-loglevel",
            "error",
            "-fflags",
            "nobuffer",
            "-flags",
            "low_delay",
            "-f",
            "h264",
            "-i",
            "pipe:0",
            "-vf",
            &vf,
            "-f",
            "rawvideo",
            "-pix_fmt",
            "nv12",
            "pipe:1",
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .ok()
}

fn feed_black_frame(cam: &mut V4l2Cam) {
    let y_len = CAM_WIDTH * CAM_HEIGHT;
    let mut black = vec![16u8; y_len];
    black.resize(y_len * 3 / 2, 128);
    let _ = cam.feed_frame(CAM_WIDTH as u32, CAM_HEIGHT as u32, &black);
}

fn run_cam_loop(video: &VideoReceiver, framing: Framing, mirror: bool, stop: &AtomicBool) {
    let mut warned_ffmpeg = false;
    while !stop.load(Ordering::Acquire) {
        let Some(mut child) = spawn_ffmpeg_decoder(framing, mirror) else {
            if !warned_ffmpeg {
                eprintln!(
                    "Owlmic camera warning: `ffmpeg` not found in PATH; install ffmpeg for camera decoding."
                );
                warned_ffmpeg = true;
            }
            let _ = video.next_frame(Duration::from_millis(250));
            continue;
        };
        warned_ffmpeg = false;

        let Some(mut stdin) = child.stdin.take() else {
            let _ = child.kill();
            let _ = child.wait();
            std::thread::sleep(Duration::from_millis(250));
            continue;
        };
        let Some(mut stdout) = child.stdout.take() else {
            let _ = child.kill();
            let _ = child.wait();
            std::thread::sleep(Duration::from_millis(250));
            continue;
        };

        let reader_stop = Arc::new(AtomicBool::new(false));
        let rs = reader_stop.clone();
        let reader = std::thread::Builder::new()
            .name("linux cam out".into())
            .spawn(move || {
                let mut cam = V4l2Cam::new();
                let frame_bytes = CAM_WIDTH * CAM_HEIGHT * 3 / 2;
                let mut buf = vec![0u8; frame_bytes];
                let mut warned_cam = false;
                while !rs.load(Ordering::Acquire) {
                    if stdout.read_exact(&mut buf).is_err() {
                        break;
                    }
                    if let Err(e) = cam.feed_frame(CAM_WIDTH as u32, CAM_HEIGHT as u32, &buf) {
                        if !warned_cam {
                            eprintln!("Owlmic camera warning: {e}");
                            warned_cam = true;
                        }
                    } else {
                        warned_cam = false;
                    }
                }
                feed_black_frame(&mut cam);
                cam.close();
            })
            .ok();

        let mut pipe_broken = false;
        while !stop.load(Ordering::Acquire) {
            let Some(next) = video.next_frame(Duration::from_millis(120)) else {
                continue;
            };
            if stdin.write_all(&next.frame.data).is_err() {
                pipe_broken = true;
                break;
            }
            if next.more {
                video.record_behind();
            } else {
                video.record_delivered();
            }
        }

        drop(stdin);
        reader_stop.store(true, Ordering::Release);
        let _ = child.kill();
        let _ = child.wait();
        if let Some(r) = reader {
            let _ = r.join();
        }
        if pipe_broken && !stop.load(Ordering::Acquire) {
            video.resync();
            std::thread::sleep(Duration::from_millis(250));
        }
    }
    video.clear();
}

struct LinuxDeviceHub {
    jitter: Arc<JitterBuffer>,
    speaker_sender: Arc<SpeakerSender>,
    video: Arc<VideoReceiver>,
    app: Outbox<AppMsg>,
    mic: Option<MicPump>,
    loopback: Option<PipeWireLoopback>,
    cam: Option<CamPump>,
    cam_on: bool,
    quiet_on: bool,
    framing: Framing,
    mirror: bool,
}

impl LinuxDeviceHub {
    fn check_health(&self) {
        let mic_ok = PipeWireMic::new().is_healthy();
        let cam_ok = V4l2Cam::new().is_healthy();
        self.app.send(AppMsg::Health(DeviceHealth {
            mic: mic_ok,
            cam: cam_ok,
            net: true,
        }));
    }

    fn handle(&mut self, msg: LinuxDeviceMsg) {
        match msg {
            LinuxDeviceMsg::Cmd(DeviceCommand::Mic(on)) => {
                self.mic = on.then(|| MicPump::start(self.jitter.clone()));
            }
            LinuxDeviceMsg::Cmd(DeviceCommand::Speaker(on)) => {
                if !on {
                    if let Some(mut lb) = self.loopback.take() {
                        if self.quiet_on {
                            let _ = lb.set_local_mute(false);
                        }
                        lb.stop();
                    }
                } else if self.loopback.is_none() {
                    let mut lb = PipeWireLoopback::new();
                    let sender = self.speaker_sender.clone();
                    if let Err(e) = lb.start(Box::new(move |samples| sender.push(samples))) {
                        eprintln!("Owlmic speaker loopback warning: {e}");
                    } else if self.quiet_on {
                        let _ = lb.set_local_mute(true);
                    }
                    self.loopback = Some(lb);
                }
            }
            LinuxDeviceMsg::Cmd(DeviceCommand::Camera(on)) => {
                self.cam_on = on;
                self.cam =
                    on.then(|| CamPump::start(self.video.clone(), self.framing, self.mirror));
            }
            LinuxDeviceMsg::Cmd(DeviceCommand::QuietPc(on)) => {
                self.quiet_on = on;
                if let Some(lb) = self.loopback.as_mut() {
                    let _ = lb.set_local_mute(on);
                }
            }
            LinuxDeviceMsg::Cmd(DeviceCommand::Shape { framing, mirror }) => {
                let changed = self.framing != framing || self.mirror != mirror;
                self.framing = framing;
                self.mirror = mirror;
                if changed && self.cam_on {
                    self.cam = Some(CamPump::start(self.video.clone(), framing, mirror));
                }
            }
            LinuxDeviceMsg::Cmd(DeviceCommand::Repair) => {
                self.check_health();
            }
            LinuxDeviceMsg::Shutdown(done) => {
                self.mic = None;
                self.cam = None;
                if let Some(mut lb) = self.loopback.take() {
                    let _ = lb.set_local_mute(false);
                    lb.stop();
                }
                let _ = done.send(());
            }
        }
    }
}

/// Runs the Owlmic host service on Linux until Quit or SIGINT/SIGTERM.
pub fn run(daemon: bool) -> Result<(), Box<dyn std::error::Error>> {
    if let Some(running_status) = try_query_running() {
        println!(
            "Owlmic is already running.\n{running_status}Control with: owlmic status | owlmic approve | owlmic quit"
        );
        return Ok(());
    }
    install_signal_handlers();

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

    let (dev_tx, dev_rx) = mpsc::channel::<LinuxDeviceMsg>();
    {
        let mut dev = LinuxDeviceHub {
            jitter: jitter.clone(),
            speaker_sender: speaker.clone(),
            video: video.clone(),
            app: app.clone(),
            mic: None,
            loopback: None,
            cam: None,
            cam_on: false,
            quiet_on: true,
            framing: Framing::Fit,
            mirror: true,
        };
        std::thread::Builder::new()
            .name("linux devices".into())
            .spawn(move || {
                dev.check_health();
                while let Ok(msg) = dev_rx.recv() {
                    let is_shutdown = matches!(msg, LinuxDeviceMsg::Shutdown(_));
                    dev.handle(msg);
                    if is_shutdown {
                        break;
                    }
                }
            })?;
    }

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

    let sock_path = start_ipc_server(panel.clone(), app.clone(), wake.clone());
    start_state_watcher(panel.clone(), app.clone(), wake.clone());

    let interactive = !daemon && is_tty();
    if interactive {
        let ips = addresses();
        println!(
            "Owlmic v{} running on Linux (TCP :{TCP_PORT}, UDP :{BEACON_PORT}/:{MEDIA_PORT})",
            env!("CARGO_PKG_VERSION")
        );
        if !ips.is_empty() {
            println!("Local IPs: {}", ips.join(", "));
        }
        println!(
            "Commands: [a] approve  [r] reject  [m] mic  [c] cam  [s] speaker  [f] refresh  [p] status  [q] quit"
        );
        let w_tty = wake.clone();
        let a_tty = app.clone();
        let p_tty = panel.clone();
        let _ = std::thread::Builder::new()
            .name("linux tty".into())
            .spawn(move || {
                let stdin = std::io::stdin();
                let mut line = String::new();
                while !w_tty.is_done() && !SIGNAL_STOP.load(Ordering::Acquire) {
                    line.clear();
                    if stdin.read_line(&mut line).is_err() {
                        break;
                    }
                    match line.trim().to_ascii_lowercase().as_str() {
                        "a" | "approve" | "y" => a_tty.send(AppMsg::Ui(Action::Allow)),
                        "r" | "reject" | "n" => a_tty.send(AppMsg::Ui(Action::Deny)),
                        "m" | "mic" => a_tty.send(AppMsg::Ui(Action::Pause(Which::Mic))),
                        "c" | "cam" => a_tty.send(AppMsg::Ui(Action::Pause(Which::Camera))),
                        "s" | "speaker" => a_tty.send(AppMsg::Ui(Action::Pause(Which::Speaker))),
                        "f" | "refresh" => a_tty.send(AppMsg::Ui(Action::Refresh)),
                        "p" | "status" => print!("{}", format_status(&p_tty.read())),
                        "q" | "quit" | "exit" => {
                            w_tty.quit();
                            break;
                        }
                        "" => {}
                        other => println!("Unknown command `{other}` (use a/r/m/c/s/f/p/q)"),
                    }
                }
            });
    } else {
        println!(
            "Owlmic v{} daemon started (TCP :{TCP_PORT}, UDP :{BEACON_PORT}/:{MEDIA_PORT})",
            env!("CARGO_PKG_VERSION")
        );
    }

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

fn format_status(st: &PanelState) -> String {
    let conn = match &st.connection {
        Connection::NotConnected => "Not connected".to_owned(),
        Connection::Connecting { link } => format!("Connecting (link {link})"),
        Connection::Approval { phone, code, .. } => {
            format!("Waiting approval: \"{phone}\" (code {code})")
        }
        Connection::Connected { phone, link, .. } => format!("Connected: {phone} (link {link})"),
        Connection::Reconnecting { phone, .. } => format!("Reconnecting: {phone}"),
    };
    let f = |feat: Feature| match feat {
        Feature::On => "on",
        Feature::Off => "off",
        Feature::Paused => "paused",
        Feature::Restarting => "restarting",
    };
    let ips = if st.addresses.is_empty() {
        "none".to_owned()
    } else {
        st.addresses.join(", ")
    };
    format!(
        "Status: {conn}\nMic: {} | Cam: {} | Speaker: {}\nIPs: {ips}\n",
        f(st.mic),
        f(st.camera),
        f(st.speaker)
    )
}

fn start_state_watcher(panel: Publisher<PanelState>, app: Outbox<AppMsg>, wake: Arc<WakeFlag>) {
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
                            println!(
                                "Pairing request from \"{phone}\" — 4-digit code: {code} (type `a` or run `owlmic approve`)"
                            );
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
                        Connection::Connected { phone, link, .. } => {
                            prompted_code = None;
                            println!("Connected to {phone} (link {link})");
                            owlmic_linux::notify("Owlmic Connected", &format!("{phone} connected"));
                        }
                        Connection::NotConnected if last_conn.is_some() => {
                            prompted_code = None;
                            println!("Phone disconnected; waiting for connection...");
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

fn start_ipc_server(
    panel: Publisher<PanelState>,
    app: Outbox<AppMsg>,
    wake: Arc<WakeFlag>,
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
            while !wake.is_done() && !SIGNAL_STOP.load(Ordering::Acquire) {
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
