//! Linux virtual device pumps (`MicPump`, `CamPump`) and `LinuxDeviceHub`.

use crate::app::{AppMsg, DeviceCommand};
use owlmic_devices::DeviceHealth;
use owlmic_hub::Outbox;
use owlmic_linux::{
    PipeWireLoopback, PipeWireMic, SpeakerLoopback, V4l2Cam, VirtualCam, VirtualMic,
};
use owlmic_media::audio::pipeline::JitterBuffer;
use owlmic_media::audio::speaker::SpeakerSender;
use owlmic_media::video::Framing;
use owlmic_media::video::receiver::VideoReceiver;
use std::io::{Read, Write};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, mpsc};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

const CAM_WIDTH: usize = 1920;
const CAM_HEIGHT: usize = 1080;

pub(super) enum LinuxDeviceMsg {
    Cmd(DeviceCommand),
    Shutdown(mpsc::SyncSender<()>),
}

struct MicPump {
    stop: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

impl MicPump {
    fn start(jitter: Arc<JitterBuffer>, quiet: Arc<AtomicBool>) -> Self {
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
                        if !warned && !quiet.load(Ordering::Acquire) {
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
    fn start(
        video: Arc<VideoReceiver>,
        framing: Framing,
        mirror: bool,
        quiet: Arc<AtomicBool>,
    ) -> Self {
        let stop = Arc::new(AtomicBool::new(false));
        let s = stop.clone();
        let thread = std::thread::Builder::new()
            .name("linux cam".into())
            .spawn(move || run_cam_loop(&video, framing, mirror, &s, &quiet))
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

fn run_cam_loop(
    video: &VideoReceiver,
    framing: Framing,
    mirror: bool,
    stop: &AtomicBool,
    quiet: &Arc<AtomicBool>,
) {
    let mut warned_ffmpeg = false;
    while !stop.load(Ordering::Acquire) {
        let Some(mut child) = spawn_ffmpeg_decoder(framing, mirror) else {
            if !warned_ffmpeg && !quiet.load(Ordering::Acquire) {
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
        let q = quiet.clone();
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
                        if !warned_cam && !q.load(Ordering::Acquire) {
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
    quiet_logs: Arc<AtomicBool>,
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
                if on {
                    if self.mic.is_none() {
                        self.mic =
                            Some(MicPump::start(self.jitter.clone(), self.quiet_logs.clone()));
                    }
                } else {
                    self.mic = None;
                }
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
                    match lb.start(Box::new(move |samples| sender.push(samples))) {
                        Ok(()) => {
                            if self.quiet_on {
                                let _ = lb.set_local_mute(true);
                            }
                            self.loopback = Some(lb);
                        }
                        Err(e) => {
                            if !self.quiet_logs.load(Ordering::Acquire) {
                                eprintln!("Owlmic speaker loopback warning: {e}");
                            }
                        }
                    }
                }
            }
            LinuxDeviceMsg::Cmd(DeviceCommand::Camera(on)) => {
                self.cam_on = on;
                self.cam = on.then(|| {
                    CamPump::start(
                        self.video.clone(),
                        self.framing,
                        self.mirror,
                        self.quiet_logs.clone(),
                    )
                });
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
                    self.cam = Some(CamPump::start(
                        self.video.clone(),
                        framing,
                        mirror,
                        self.quiet_logs.clone(),
                    ));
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

pub(super) fn spawn_device_hub(
    jitter: Arc<JitterBuffer>,
    speaker_sender: Arc<SpeakerSender>,
    video: Arc<VideoReceiver>,
    app: Outbox<AppMsg>,
    quiet_logs: Arc<AtomicBool>,
) -> std::io::Result<mpsc::Sender<LinuxDeviceMsg>> {
    let (dev_tx, dev_rx) = mpsc::channel::<LinuxDeviceMsg>();
    let mut dev = LinuxDeviceHub {
        jitter,
        speaker_sender,
        video,
        app,
        quiet_logs,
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
    Ok(dev_tx)
}
