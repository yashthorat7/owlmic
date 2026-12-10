//! Owlmic for Linux: PulseAudio/PipeWire virtual microphone and loopback,
//! `v4l2loopback` virtual camera, and desktop notification / pairing prompt helpers.

pub use owlmic_platform::{SpeakerLoopback, TrayUi, VirtualCam, VirtualMic};

pub mod audio;
pub mod camera;
pub mod tray;

pub use audio::{PipeWireLoopback, PipeWireMic};
pub use camera::{V4l2Cam, find_loopback_device};
pub use tray::{LinuxTray, notify, prompt_pairing_dialog};
