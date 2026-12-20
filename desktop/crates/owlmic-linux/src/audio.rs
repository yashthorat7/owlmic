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

fn is_executable(path: &std::path::Path) -> bool {
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        path.is_file()
            && std::fs::metadata(path)
                .map(|m| m.permissions().mode() & 0o111 != 0)
                .unwrap_or(false)
    }
    #[cfg(not(unix))]
    {
        path.is_file()
    }
}

fn has_tool(name: &str) -> bool {
    let Some(paths) = std::env::var_os("PATH") else {
        return false;
    };
    std::env::split_paths(&paths).any(|dir| is_executable(&dir.join(name)))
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

fn list_has_node(short_list: &str, name: &str) -> bool {
    short_list
        .lines()
        .any(|line| line.split_whitespace().nth(1) == Some(name))
}

fn choose_real_sink(default_sink: Option<&str>, sinks_short: &str) -> Option<String> {
    if let Some(sink) = default_sink.map(str::trim)
        && !sink.is_empty()
        && sink != BRIDGE_SINK
    {
        return Some(sink.to_owned());
    }
    let mut fallback = None;
    for line in sinks_short.lines() {
        let mut cols = line.split_whitespace();
        let _id = cols.next();
        let Some(name) = cols.next() else {
            continue;
        };
        if name == BRIDGE_SINK {
            continue;
        }
        let state = cols.next_back();
        if matches!(state, Some("RUNNING" | "IDLE")) {
            return Some(name.to_owned());
        }
        if fallback.is_none() {
            fallback = Some(name.to_owned());
        }
    }
    fallback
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
            let sinks = run_stdout("pactl", &["list", "sinks", "short"]).unwrap_or_default();
            if !list_has_node(&sinks, BRIDGE_SINK)
                && let Some(id) = run_stdout(
                    "pactl",
                    &[
                        "load-module",
                        "module-null-sink",
                        &format!("sink_name={BRIDGE_SINK}"),
                        "sink_properties=device.description=Owlmic_Bridge node.virtual=true priority.session=0",
                    ],
                )
                && !id.is_empty()
            {
                self.modules.push(id);
            }
            let sources = run_stdout("pactl", &["list", "sources", "short"]).unwrap_or_default();
            if !list_has_node(&sources, MIC_SOURCE)
                && let Some(id) = run_stdout(
                    "pactl",
                    &[
                        "load-module",
                        "module-remap-source",
                        &format!("master={BRIDGE_SINK}.monitor"),
                        &format!("source_name={MIC_SOURCE}"),
                        "source_properties=device.description=Owlmic_Mic",
                    ],
                )
                && !id.is_empty()
            {
                self.modules.push(id);
            }
            if has_tool("pacat")
                && let Ok(child) = Command::new("pacat")
                    .args([
                        "--playback",
                        "-d",
                        BRIDGE_SINK,
                        "--property=node.dont-reconnect=true",
                        "--property=node.dont-fallback=true",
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
                        "-P",
                        "{ node.dont-reconnect = true node.dont-fallback = true }",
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
                        "--capture-props=media.class=Audio/Sink node.name=owlmic_bridge node.description=Owlmic_Bridge node.virtual=true priority.session=0",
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
                    "-P",
                    "{ node.dont-reconnect = true node.dont-fallback = true }",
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

enum MutedTarget {
    Sink(String),
    DefaultAudioSink,
    Master,
}

/// Speaker loopback monitor and local mute control via PulseAudio / PipeWire / ALSA.
pub struct PipeWireLoopback {
    stop: Arc<AtomicBool>,
    child_pid: Arc<std::sync::Mutex<Option<u32>>>,
    thread: Option<JoinHandle<()>>,
    muted_target: Option<MutedTarget>,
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
            muted_target: None,
        }
    }
}

impl Drop for PipeWireLoopback {
    fn drop(&mut self) {
        self.stop();
        if self.muted_target.is_some() {
            let _ = self.set_local_mute(false);
        }
    }
}

fn pick_real_default_sink() -> Option<String> {
    let default_sink = run_stdout("pactl", &["get-default-sink"]);
    let sinks = if default_sink
        .as_deref()
        .is_some_and(|s| !s.is_empty() && s != BRIDGE_SINK)
    {
        String::new()
    } else {
        run_stdout("pactl", &["list", "sinks", "short"]).unwrap_or_default()
    };
    choose_real_sink(default_sink.as_deref(), &sinks)
}

fn is_sink_muted(sink: &str) -> Option<bool> {
    let out = run_stdout("pactl", &["get-sink-mute", sink])?;
    Some(out.to_ascii_lowercase().contains("yes"))
}

fn spawn_loopback_reader() -> Result<Child, String> {
    let target_sink = if has_tool("pactl") {
        Some(
            pick_real_default_sink()
                .ok_or_else(|| "No non-Owlmic output sink available for loopback".to_owned())?,
        )
    } else {
        None
    };
    if has_tool("parec") {
        let monitor = target_sink.as_deref().map_or_else(
            || "@DEFAULT_MONITOR@".to_owned(),
            |sink| format!("{sink}.monitor"),
        );
        if let Ok(child) = Command::new("parec")
            .args([
                "--raw",
                "--rate",
                SAMPLE_RATE,
                "--channels=2",
                "--format=float32le",
                "--latency-msec=10",
                "--property=node.dont-reconnect=true",
                "--property=node.dont-fallback=true",
                "-d",
                &monitor,
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
        {
            return Ok(child);
        }
    }
    if has_tool("pw-record") {
        let mut cmd = Command::new("pw-record");
        cmd.args([
            "--raw",
            "--rate",
            SAMPLE_RATE,
            "--channels=2",
            "--format=f32",
        ]);
        if let Some(sink) = target_sink.as_deref() {
            cmd.args([
                "--target",
                sink,
                "-P",
                "{ stream.capture.sink = true node.dont-fallback = true node.dont-reconnect = true }",
            ]);
        } else {
            cmd.args(["-P", "stream.capture.sink=true"]);
        }
        if let Ok(child) = cmd
            .arg("-")
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
        {
            return Ok(child);
        }
    }
    Err("No PipeWire/PulseAudio capture tool (parec or pw-record) found".to_owned())
}

impl SpeakerLoopback for PipeWireLoopback {
    fn start(&mut self, mut on_audio: AudioCallback) -> Result<(), String> {
        self.stop();
        let initial_child = spawn_loopback_reader()?;
        *self.child_pid.lock().unwrap_or_else(|p| p.into_inner()) = Some(initial_child.id());

        let stop = self.stop.clone();
        stop.store(false, Ordering::Release);
        let pid_slot = self.child_pid.clone();

        let thread = std::thread::Builder::new()
            .name("linux loopback".into())
            .spawn(move || {
                const CHUNK_FLOATS: usize = 480 * 2;
                let mut raw = vec![0u8; CHUNK_FLOATS * 4];
                let mut samples = vec![0.0f32; CHUNK_FLOATS];
                let mut next_child = Some(initial_child);
                while !stop.load(Ordering::Acquire) {
                    let mut child = match next_child.take() {
                        Some(c) => c,
                        None => match spawn_loopback_reader() {
                            Ok(c) => {
                                let mut slot = pid_slot.lock().unwrap_or_else(|p| p.into_inner());
                                if stop.load(Ordering::Acquire) {
                                    drop(slot);
                                    let mut c = c;
                                    let _ = c.kill();
                                    let _ = c.wait();
                                    break;
                                }
                                *slot = Some(c.id());
                                c
                            }
                            Err(_) => {
                                for _ in 0..5 {
                                    if stop.load(Ordering::Acquire) {
                                        break;
                                    }
                                    std::thread::sleep(std::time::Duration::from_millis(50));
                                }
                                continue;
                            }
                        },
                    };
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
                    for _ in 0..5 {
                        if stop.load(Ordering::Acquire) {
                            break;
                        }
                        std::thread::sleep(std::time::Duration::from_millis(50));
                    }
                }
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
        if muted {
            if self.muted_target.is_some() {
                return Ok(());
            }
            if has_tool("pactl") {
                let Some(sink) = pick_real_default_sink() else {
                    return Err("No non-Owlmic output sink available to mute".into());
                };
                if is_sink_muted(&sink) == Some(true) {
                    return Ok(());
                }
                if run_ok("pactl", &["set-sink-mute", &sink, "1"]) {
                    self.muted_target = Some(MutedTarget::Sink(sink));
                    return Ok(());
                }
                return Err(format!("Could not mute output sink {sink}"));
            }
            if has_tool("wpctl") && run_ok("wpctl", &["set-mute", "@DEFAULT_AUDIO_SINK@", "1"]) {
                self.muted_target = Some(MutedTarget::DefaultAudioSink);
                return Ok(());
            }
            if has_tool("amixer") && run_ok("amixer", &["-q", "set", "Master", "mute"]) {
                self.muted_target = Some(MutedTarget::Master);
                return Ok(());
            }
            Err("Could not change system speaker mute (pactl/wpctl/amixer unavailable)".into())
        } else {
            let Some(target) = self.muted_target.take() else {
                return Ok(());
            };
            let ok = match &target {
                MutedTarget::Sink(sink) => run_ok("pactl", &["set-sink-mute", sink, "0"]),
                MutedTarget::DefaultAudioSink => {
                    run_ok("wpctl", &["set-mute", "@DEFAULT_AUDIO_SINK@", "0"])
                }
                MutedTarget::Master => run_ok("amixer", &["-q", "set", "Master", "unmute"]),
            };
            if ok {
                Ok(())
            } else {
                Err("Could not restore system speaker mute".into())
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE_SINKS: &str = "\
57\talsa_output.hdmi\tPipeWire\ts32le 2ch 48000Hz\tSUSPENDED
58\talsa_output.analog\tPipeWire\ts32le 2ch 48000Hz\tRUNNING
97\towlmic_bridge\tPipeWire\tfloat32le 2ch 48000Hz\tRUNNING";

    #[test]
    fn list_has_node_matches_exact_name() {
        assert!(list_has_node(SAMPLE_SINKS, "owlmic_bridge"));
        assert!(!list_has_node(SAMPLE_SINKS, "owlmic"));
        assert!(!list_has_node(SAMPLE_SINKS, "owlmic_bridge.monitor"));
    }

    #[test]
    fn choose_real_sink_skips_bridge_sink() {
        assert_eq!(
            choose_real_sink(Some("owlmic_bridge"), SAMPLE_SINKS).as_deref(),
            Some("alsa_output.analog")
        );
        assert_eq!(
            choose_real_sink(Some("alsa_output.hdmi"), SAMPLE_SINKS).as_deref(),
            Some("alsa_output.hdmi")
        );
        assert_eq!(
            choose_real_sink(
                Some("owlmic_bridge"),
                "97\towlmic_bridge\tPipeWire\tfloat32le 2ch 48000Hz\tRUNNING"
            ),
            None
        );
    }
}
