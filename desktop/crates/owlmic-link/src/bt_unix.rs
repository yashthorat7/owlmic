//! Bluetooth RFCOMM server stub on non-Windows hosts when BlueZ RFCOMM is not configured.

use crate::hub::BtAddr;
use crate::server::Shared;
use std::sync::Arc;

/// Returns an unavailable status so supervised startup keeps running TCP/UDP/ADB without failing.
pub fn serve(_shared: &Arc<Shared>, _addr: &BtAddr, _up: &dyn Fn()) -> Result<(), String> {
    Err("Bluetooth RFCOMM is unavailable on this host".into())
}
