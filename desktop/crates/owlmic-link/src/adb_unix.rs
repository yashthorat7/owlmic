//! USB debugging on Unix/Linux: finds `adb`, watches connected devices, and runs
//! `adb -s <serial> reverse tcp:7653 tcp:7653` so the phone connects to 127.0.0.1.

use std::collections::HashSet;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Condvar, Mutex};
use std::time::Duration;

const POLL_INTERVAL: Duration = Duration::from_secs(2);
static SHUTDOWN: AtomicBool = AtomicBool::new(false);
static WAKE: (Mutex<bool>, Condvar) = (Mutex::new(false), Condvar::new());

/// Stops the ADB watcher loop cleanly.
pub fn shutdown() {
    SHUTDOWN.store(true, Ordering::Release);
    let (lock, cv) = &WAKE;
    *lock.lock().unwrap_or_else(|p| p.into_inner()) = true;
    cv.notify_all();
}

/// Locates `adb` on `PATH` or standard Android SDK folders.
pub fn adb_path() -> Option<PathBuf> {
    if let Some(paths) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&paths) {
            let candidate = dir.join("adb");
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    let home = std::env::var_os("HOME").map(PathBuf::from);
    let mut roots = Vec::new();
    for var in ["ANDROID_HOME", "ANDROID_SDK_ROOT"] {
        if let Some(p) = std::env::var_os(var) {
            roots.push(PathBuf::from(p));
        }
    }
    if let Some(h) = home {
        roots.push(h.join("Android").join("Sdk"));
    }
    roots.into_iter().find_map(|r| {
        let p = r.join("platform-tools").join("adb");
        p.is_file().then_some(p)
    })
}

fn ready_serials(adb: &std::path::Path) -> Vec<String> {
    let Ok(out) = Command::new(adb)
        .arg("devices")
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
    else {
        return Vec::new();
    };
    if !out.status.success() {
        return Vec::new();
    }
    String::from_utf8_lossy(&out.stdout)
        .lines()
        .skip(1)
        .filter_map(|line| {
            let mut parts = line.split_whitespace();
            let serial = parts.next()?;
            let state = parts.next()?;
            (state == "device").then(|| serial.to_owned())
        })
        .collect()
}

fn reverse_port(adb: &std::path::Path, serial: &str) -> bool {
    Command::new(adb)
        .args(["-s", serial, "reverse", "tcp:7653", "tcp:7653"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .is_ok_and(|s| s.success())
}

/// Watches for connected Android devices and forwards `tcp:7653` over ADB until shutdown.
pub fn watch(up: &dyn Fn()) -> Result<(), String> {
    SHUTDOWN.store(false, Ordering::Release);
    *WAKE.0.lock().unwrap_or_else(|p| p.into_inner()) = false;
    up();

    let mut reversed: HashSet<String> = HashSet::new();
    while !SHUTDOWN.load(Ordering::Acquire) {
        if let Some(adb) = adb_path() {
            let current = ready_serials(&adb);
            reversed.retain(|s| current.contains(s));
            for serial in current {
                if !reversed.contains(&serial) && reverse_port(&adb, &serial) {
                    reversed.insert(serial);
                }
            }
        } else {
            reversed.clear();
        }
        let (lock, cv) = &WAKE;
        let guard = lock.lock().unwrap_or_else(|p| p.into_inner());
        if !*guard {
            let _ = cv.wait_timeout(guard, POLL_INTERVAL);
        }
    }
    Ok(())
}
