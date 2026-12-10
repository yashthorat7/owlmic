//! Linux desktop notification and pairing dialog helpers.

use owlmic_platform::TrayUi;
use std::process::{Command, Stdio};

fn has_tool(name: &str) -> bool {
    std::env::var_os("PATH")
        .is_some_and(|paths| std::env::split_paths(&paths).any(|dir| dir.join(name).is_file()))
}

fn has_display() -> bool {
    std::env::var_os("DISPLAY").is_some_and(|v| !v.is_empty())
        || std::env::var_os("WAYLAND_DISPLAY").is_some_and(|v| !v.is_empty())
}

/// Sends a non-blocking desktop notification if `notify-send` is installed.
pub fn notify(title: &str, body: &str) {
    if !has_display() || !has_tool("notify-send") {
        return;
    }
    let _ = Command::new("notify-send")
        .args(["-a", "Owlmic", "-i", "owlmic", title, body])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn();
}

/// Prompts the user via native Linux GUI dialog (`zenity`, `kdialog`, `yad`, or `Xdialog`)
/// when running in a desktop session. Returns `None` if no GUI dialog helper is available.
pub fn prompt_pairing_dialog(phone: &str, code: &str) -> Option<bool> {
    if !has_display() {
        return None;
    }
    let text = format!(
        "Approve pairing request from \"{phone}\"?\n\nVerify this 4-digit code matches your phone:\n    {code}"
    );
    if has_tool("zenity") {
        let status = Command::new("zenity")
            .args([
                "--question",
                "--title=Owlmic Pairing Request",
                &format!("--text={text}"),
                "--ok-label=Approve",
                "--cancel-label=Reject",
                "--width=360",
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .ok()?;
        return Some(status.success());
    }
    if has_tool("kdialog") {
        let status = Command::new("kdialog")
            .args([
                "--title",
                "Owlmic Pairing Request",
                "--yesno",
                &text,
                "--yes-label",
                "Approve",
                "--no-label",
                "Reject",
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .ok()?;
        return Some(status.success());
    }
    if has_tool("yad") {
        let status = Command::new("yad")
            .args([
                "--title=Owlmic Pairing Request",
                &format!("--text={text}"),
                "--button=Reject:1",
                "--button=Approve:0",
                "--width=360",
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .ok()?;
        return Some(status.success());
    }
    if has_tool("Xdialog") {
        let status = Command::new("Xdialog")
            .args([
                "--title",
                "Owlmic Pairing Request",
                "--yesno",
                &text,
                "10",
                "52",
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .ok()?;
        return Some(status.success());
    }
    None
}

/// Linux desktop system tray & notification coordinator.
pub struct LinuxTray {
    running: bool,
    last_summary: String,
}

impl Default for LinuxTray {
    fn default() -> Self {
        Self::new()
    }
}

impl LinuxTray {
    pub fn new() -> Self {
        Self {
            running: false,
            last_summary: String::new(),
        }
    }
}

impl TrayUi for LinuxTray {
    fn run(&mut self) -> Result<(), String> {
        self.running = true;
        Ok(())
    }

    fn update_status(&mut self, link_kind: u8, mic_active: bool, cam_active: bool) {
        let summary = format!("link={link_kind} mic={mic_active} cam={cam_active}");
        if summary != self.last_summary {
            self.last_summary = summary;
        }
    }
}
