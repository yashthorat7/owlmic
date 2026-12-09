//! Linux audio drivers: PulseAudio / PipeWire virtual microphone (`Owlmic Mic`) and speaker
//! loopback capture (`parec` / `pw-record` + `pactl` / `wpctl` / `amixer` mute fallback).

use owlmic_platform::{AudioCallback, SpeakerLoopback, VirtualMic};
use std::io::{Read, Write};
use std::process::{Child, Command, Stdio};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread::JoinHandle;

const SAMPLE_RATE: &str = "48000";
const BRIDGE_SINK: &str = "owlmic_bridge";
const MIC_SOURCE: &str = "owlmic_mic";

fn has_tool(name: &str) -> bool {
    let Some(paths) = std::env::var_os("PATH") else {
        return false;
    };
    std::env::split_paths(&paths).any(|dir| {
        let p = dir.join(name);
        if !p.is_file() {
            return false;
        }
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            std::fs::metadata(&p)
                .map(|m| m.permissions().mode() & 0o111 != 0)
                .unwrap_or(false)
        }
        #[cfg(not(unix))]
        {
            true
        }
    })
}

fn run_ok(cmd: &str, args: &[&str]) -> bool {
    Command::new(cmd)
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .is_ok_and(|s| s.success())
}

fn run_stdout(cmd: &str, args: &[&str]) -> Option<String> {
    let out = Command::new(cmd)
        .args(args)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    Some(String::from_utf8_lossy(&out.stdout).trim().to_owned())
}

/// Virtual microphone source exposed to Linux apps via PulseAudio / `pipewire-pulse` / `pw-loopback`.
pub struct PipeWireMic {
    modules: Vec<String>,
    loopback_node: Option<Child>,
    player: Option<Child>,
    pcm_bytes: Vec<u8>,
}

impl Default for PipeWireMic {
    fn default() -> Self {
        Self::new()
    }
}

impl PipeWireMic {
    pub fn new() -> Self {
        Self {
            modules: Vec::new(),
            loopback_node: None,
            player: None,
            pcm_bytes: Vec::with_capacity(960),
        }
    }

    fn ensure_endpoints(&mut self) -> Result<(), String> {
        if let Some(child) = self.player.as_mut() {
            if child.try_wait().ok().flatten().is_none() {
                return Ok(());
            }
            self.stop();
        }
        if has_tool("pactl") {
            let sources = run_stdout("pactl", &["list", "sources", "short"]).unwrap_or_default();
            if !sources.contains(MIC_SOURCE) {
                let sinks = run_stdout("pactl", &["list", "sinks", "short"]).unwrap_or_default();
                if !sinks.contains(BRIDGE_SINK)
                    && let Some(id) = run_stdout(
                        "pactl",
                        &[
                            "load-module",
                            "module-null-sink",
                            &format!("sink_name={BRIDGE_SINK}"),
                            "sink_properties=device.description=Owlmic_Bridge",
                        ],
                    )
                    && !id.is_empty()
                {
                    self.modules.push(id);
                }
                if let Some(id) = run_stdout(
                    "pactl",
                    &[
                        "load-module",
                        "module-remap-source",
                        &format!("master={BRIDGE_SINK}.monitor"),
                        &format!("source_name={MIC_SOURCE}"),
                        "source_properties=device.description=Owlmic_Mic",
                    ],
                ) && !id.is_empty()
                {
                    self.modules.push(id);
                }
            }
            if has_tool("pacat")
                && let Ok(child) = Command::new("pacat")
                    .args([
                        "--playback",
                        "-d",
                        BRIDGE_SINK,
                        "--rate",
                        SAMPLE_RATE,
                        "--channels=1",
                        "--format=s16le",
                        "--raw",
                        "--latency-msec=10",
                    ])
                    .stdin(Stdio::piped())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .spawn()
            {
                self.player = Some(child);
                return Ok(());
            }
            if has_tool("pw-cat")
                && let Ok(child) = Command::new("pw-cat")
                    .args([
                        "--playback",
                        "--raw",
                        "--rate",
                        SAMPLE_RATE,
                        "--channels=1",
                        "--format=s16",
                        "--target",
                        BRIDGE_SINK,
                        "-",
                    ])
                    .stdin(Stdio::piped())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .spawn()
            {
                self.player = Some(child);
                return Ok(());
            }
        } else if has_tool("pw-loopback") && has_tool("pw-cat") {
            if self.loopback_node.is_none()
                && let Ok(lb) = Command::new("pw-loopback")
                    .args([
                        "--capture-props=media.class=Audio/Sink node.name=owlmic_bridge",
                        "--playback-props=media.class=Audio/Source/Virtual node.name=owlmic_mic node.description=\"Owlmic Mic\"",
                    ])
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .spawn()
            {
                self.loopback_node = Some(lb);
                std::thread::sleep(std::time::Duration::from_millis(120));
            }
            if let Ok(child) = Command::new("pw-cat")
                .args([
                    "--playback",
                    "--raw",
                    "--rate",
                    SAMPLE_RATE,
                    "--channels=1",
                    "--format=s16",
                    "--target",
                    BRIDGE_SINK,
                    "-",
                ])
                .stdin(Stdio::piped())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
            {
                self.player = Some(child);
                return Ok(());
            }
        }
        Err(
            "No PipeWire/PulseAudio playback bridge (pactl+pacat or pw-loopback+pw-cat) found"
                .into(),
        )
    }

    pub fn stop(&mut self) {
        if let Some(mut child) = self.player.take() {
            drop(child.stdin.take());
            let _ = child.kill();
            let _ = child.wait();
        }
        if let Some(mut lb) = self.loopback_node.take() {
            let _ = lb.kill();
            let _ = lb.wait();
        }
        if has_tool("pactl") {
            for id in self.modules.drain(..).rev() {
                let _ = run_ok("pactl", &["unload-module", &id]);
            }
        } else {
            self.modules.clear();
        }
    }
}

impl Drop for PipeWireMic {
    fn drop(&mut self) {
        self.stop();
    }
}

impl VirtualMic for PipeWireMic {
    fn feed_pcm(&mut self, samples: &[i16]) -> Result<(), String> {
        if samples.is_empty() {
            return Ok(());
        }
        self.ensure_endpoints()?;
        self.pcm_bytes.clear();
        self.pcm_bytes.reserve(samples.len() * 2);
        for &s in samples {
            self.pcm_bytes.extend_from_slice(&s.to_le_bytes());
        }
        let Some(child) = self.player.as_mut() else {
            return Err("Audio bridge process missing".into());
        };
        let Some(stdin) = child.stdin.as_mut() else {
            self.stop();
            return Err("Audio bridge stdin closed".into());
        };
        if let Err(e) = stdin.write_all(&self.pcm_bytes) {
            self.stop();
            return Err(format!("Audio pipe write failed: {e}"));
        }
        Ok(())
    }

    fn is_healthy(&self) -> bool {
        (has_tool("pactl")
            && (has_tool("pacat") || has_tool("pw-cat"))
            && run_ok("pactl", &["info"]))
            || (has_tool("pw-cli") && has_tool("pw-cat") && run_ok("pw-cli", &["info", "0"]))
    }
}

/// Speaker loopback monitor and local mute control via PulseAudio / PipeWire / ALSA.
pub struct PipeWireLoopback {
    stop: Arc<AtomicBool>,
    child_pid: Arc<std::sync::Mutex<Option<u32>>>,
    thread: Option<JoinHandle<()>>,
    muted_by_us: bool,
}

impl Default for PipeWireLoopback {
    fn default() -> Self {
        Self::new()
    }
}

impl PipeWireLoopback {
    pub fn new() -> Self {
        Self {
            stop: Arc::new(AtomicBool::new(false)),
            child_pid: Arc::new(std::sync::Mutex::new(None)),
            thread: None,
            muted_by_us: false,
        }
    }
}

impl Drop for PipeWireLoopback {
    fn drop(&mut self) {
        self.stop();
        if self.muted_by_us {
            let _ = self.set_local_mute(false);
        }
    }
}

fn default_monitor_source() -> String {
    if let Some(sink) = run_stdout("pactl", &["get-default-sink"])
        && !sink.is_empty()
    {
        return format!("{sink}.monitor");
    }
    "@DEFAULT_MONITOR@".to_owned()
}

fn is_default_sink_muted() -> Option<bool> {
    let out = run_stdout("pactl", &["get-sink-mute", "@DEFAULT_SINK@"])?;
    Some(out.to_ascii_lowercase().contains("yes"))
}

fn spawn_loopback_reader() -> Option<Child> {
    if has_tool("parec") {
        let monitor = default_monitor_source();
        if let Ok(child) = Command::new("parec")
            .args([
                "--raw",
                "--rate",
                SAMPLE_RATE,
                "--channels=2",
                "--format=float32le",
                "--latency-msec=10",
                "-d",
                &monitor,
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
        {
            return Some(child);
        }
    }
    if has_tool("pw-record")
        && let Ok(child) = Command::new("pw-record")
            .args([
                "--raw",
                "--rate",
                SAMPLE_RATE,
                "--channels=2",
                "--format=f32",
                "-P",
                "stream.capture.sink=true",
                "-",
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
    {
        return Some(child);
    }
    None
}

impl SpeakerLoopback for PipeWireLoopback {
    fn start(&mut self, mut on_audio: AudioCallback) -> Result<(), String> {
        self.stop();
        let mut child = spawn_loopback_reader().ok_or_else(|| {
            "No PipeWire/PulseAudio capture tool (parec or pw-record) found".to_owned()
        })?;
        *self.child_pid.lock().unwrap_or_else(|p| p.into_inner()) = Some(child.id());

        let stop = self.stop.clone();
        stop.store(false, Ordering::Release);
        let pid_slot = self.child_pid.clone();

        let thread = std::thread::Builder::new()
            .name("linux loopback".into())
            .spawn(move || {
                const CHUNK_FLOATS: usize = 480 * 2;
                let mut raw = vec![0u8; CHUNK_FLOATS * 4];
                let mut samples = vec![0.0f32; CHUNK_FLOATS];
                if let Some(mut stdout) = child.stdout.take() {
                    while !stop.load(Ordering::Acquire) {
                        if stdout.read_exact(&mut raw).is_err() {
                            break;
                        }
                        for (dst, &chunk) in samples.iter_mut().zip(raw.as_chunks::<4>().0) {
                            *dst = f32::from_le_bytes(chunk);
                        }
                        on_audio(&samples);
                    }
                }
                let _ = child.kill();
                let _ = child.wait();
                *pid_slot.lock().unwrap_or_else(|p| p.into_inner()) = None;
            })
            .map_err(|e| format!("Failed to spawn loopback thread: {e}"))?;
        self.thread = Some(thread);
        Ok(())
    }

    fn stop(&mut self) {
        self.stop.store(true, Ordering::Release);
        if let Some(pid) = self
            .child_pid
            .lock()
            .unwrap_or_else(|p| p.into_inner())
            .take()
        {
            #[cfg(target_os = "linux")]
            unsafe {
                libc::kill(pid as libc::pid_t, libc::SIGTERM);
            }
            let _ = pid;
        }
        if let Some(t) = self.thread.take() {
            let _ = t.join();
        }
    }

    fn set_local_mute(&mut self, muted: bool) -> Result<(), String> {
        if muted && is_default_sink_muted() == Some(true) && !self.muted_by_us {
            return Ok(());
        }
        if !muted && !self.muted_by_us {
            return Ok(());
        }
        let state_num = if muted { "1" } else { "0" };
        let ok = (has_tool("pactl")
            && run_ok("pactl", &["set-sink-mute", "@DEFAULT_SINK@", state_num]))
            || (has_tool("wpctl")
                && run_ok("wpctl", &["set-mute", "@DEFAULT_AUDIO_SINK@", state_num]))
            || (has_tool("amixer")
                && run_ok(
                    "amixer",
                    &["-q", "set", "Master", if muted { "mute" } else { "unmute" }],
                ));
        if ok {
            self.muted_by_us = muted;
            Ok(())
        } else {
            Err("Could not change system speaker mute (pactl/wpctl/amixer unavailable)".into())
        }
    }
}
