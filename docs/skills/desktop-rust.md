# Desktop Companion App (Rust) - Domain Skill

> **Scope**: Code living in `desktop/crates/*`.

## 1. Architectural Boundaries

- The desktop companion application is strictly a **server** and a **per-user tray application** (`owlmic.exe` on Windows, `owlmic` on Linux).
- **Workspace Crates**:
  - `owlmic-app`: CLI dispatch, single-instance mutex, and background orchestration.
  - `owlmic-hub`: Actor-like supervision tree and bounded mailboxes (`Outbox`/`Inbox`).
  - `owlmic-link`: Transporter (TCP `:7653` control & USB carrier, UDP `:7654` discovery, UDP `:7655` wireless media, Windows/Linux BT RFCOMM).
  - `owlmic-media`: Jitter buffers, cubic resampler ($\pm 0.2\%$), RNNoise/DSP chain, H.264 slice reassembly, NV12 shaping.
  - `owlmic-session`: TOFU trust, P-256 ECDH, identity/session management.
  - `owlmic-settings`: Configuration store (`%APPDATA%\Owlmic\owlmic.json` on Windows, `$XDG_CONFIG_HOME/owlmic/owlmic.json` on Linux).
  - `owlmic-devices`: Windows audio endpoints (WASAPI loopback, virtual mic render), H.264 decode & virtual camera feed, firewall/health checks, DPAPI, and device repair.
  - `owlmic-platform`: Shared traits (`VirtualMic`, `VirtualCam`, `SpeakerLoopback`, `TrayUi`).
  - `owlmic-ui`: Platform UI shell ($312 \times 312\text{ px}$ Bento flyout, pure cross-platform layout & state models in `layout.rs` / `view.rs`, Direct2D Win32 hardware-accelerated playground & drawer rendering in `win/`, and headless offscreen test renderer).
  - `owlmic-windows`: Windows trait implementations (`WasapiMic`, `WasapiLoopback`, `WindowsCam`, `WindowsTray`).
  - `owlmic-linux`: Linux implementations (PipeWire virtual audio source & sink monitor, `v4l2loopback`, `ksni` tray).
  - `owlmic-vcam`: Windows 11 Media Foundation software camera driver (`owlmic_vcam.dll`).
  - `owlmic-proto`: Protocol serialisation, packet types, and JSON schema test vectors.

---

## 2. Concurrency & Threading Invariants

1. **Standard Threads Only**:
   - Every worker, supervisor, and I/O pump runs on a blocking standard thread (`std::thread::Builder::new().name(...).spawn(...)`).
   - Thread communication is handled exclusively via `owlmic-hub` bounded mailboxes (`mailbox` / `mailbox_with`).
2. **Strict Tokio Prohibition**:
   - Tokio and any other async runtime are **strictly forbidden** in all desktop crates, with **one solitary exception**: `desktop/crates/owlmic-link/src/bt.rs` on Linux (required by the `bluer` D-Bus crate).
   - Any attempt to import or reference `tokio` in `desktop/` outside `bt.rs` fails automated invariant verification (`scripts/core/verify-repo-invariants.py`).

---

## 3. Real-Time Audio & Video Safety

1. **Audio Constraints**:
   - Resampling is clamped to $\pm 0.2\%$ drift correction using cubic interpolation.
   - Processing pipelines must run within bounded execution time budgets ($\le 10\text{ ms}$ buffers).
2. **Video Constraints**:
   - Single-frame backpressure (`KEEP_ONLY_LATEST`). Intermediate frames must be discarded if the downstream decoder is busy.
   - Frame slices are parsed and reassembled using NAL unit boundaries without heap churn.

---

## 4. Verification

Run before submitting changes:
```bash
cargo fmt --all --check --manifest-path desktop/Cargo.toml
cargo clippy --workspace --all-targets --manifest-path desktop/Cargo.toml -- -D warnings
cargo test --workspace --manifest-path desktop/Cargo.toml
```
