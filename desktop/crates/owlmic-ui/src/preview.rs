//! The camera tile's preview (SYSTEM_DESIGN section 33.1): what Owlmic Cam sends, at 30 frames a
//! second, only while the panel is open. The video thread fills it; the panel reads it.

use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::time::Instant;

pub const WIDTH: usize = crate::panel::CAMERA_WIDTH_PX as usize;
pub const HEIGHT: usize = crate::panel::CAMERA_HEIGHT_PX as usize;
pub const EVERY_MS: u64 = 16;
const FPS_WINDOW_MS: u64 = 500;

pub struct Preview {
    wanted: AtomicBool,
    seq: AtomicU64,
    size: AtomicU64,
    stream_size: AtomicU64,
    camera_fps: AtomicU32,
    fps_frames: AtomicU32,
    fps_window_ms: AtomicU64,
    epoch: Instant,
    /// BGRA, top row first.
    pixels: Mutex<Vec<u8>>,
}

impl Default for Preview {
    fn default() -> Self {
        Self {
            wanted: AtomicBool::new(false),
            seq: AtomicU64::new(0),
            size: AtomicU64::new(0),
            stream_size: AtomicU64::new(0),
            camera_fps: AtomicU32::new(0),
            fps_frames: AtomicU32::new(0),
            fps_window_ms: AtomicU64::new(0),
            epoch: Instant::now(),
            pixels: Mutex::new(vec![0; WIDTH * HEIGHT * 4]),
        }
    }
}

impl Preview {
    pub fn set_wanted(&self, wanted: bool) {
        self.wanted.store(wanted, Ordering::Relaxed);
    }

    pub fn wanted(&self) -> bool {
        self.wanted.load(Ordering::Relaxed)
    }

    pub fn set_stream_size(&self, width: usize, height: usize) {
        self.stream_size
            .store(((width as u64) << 32) | (height as u64), Ordering::Release);
    }

    pub fn stream_size(&self) -> (usize, usize) {
        let s = self.stream_size.load(Ordering::Acquire);
        ((s >> 32) as usize, (s & 0xFFFF_FFFF) as usize)
    }

    pub fn set_camera_fps(&self, fps: u32) {
        self.camera_fps.store(fps, Ordering::Release);
    }

    pub fn camera_fps(&self) -> u32 {
        self.camera_fps.load(Ordering::Acquire)
    }

    /// Tracks live decoded video frame rate in a lock-free rolling window.
    pub fn record_video_frame(&self) {
        let now_ms = self.epoch.elapsed().as_millis() as u64;
        let frames = self.fps_frames.fetch_add(1, Ordering::Relaxed) + 1;
        let start_ms = self.fps_window_ms.load(Ordering::Relaxed);
        if start_ms == 0 {
            let _ = self.fps_window_ms.compare_exchange(
                0,
                now_ms.max(1),
                Ordering::AcqRel,
                Ordering::Relaxed,
            );
            return;
        }
        let elapsed = now_ms.saturating_sub(start_ms);
        if elapsed >= FPS_WINDOW_MS
            && self
                .fps_window_ms
                .compare_exchange(start_ms, now_ms, Ordering::AcqRel, Ordering::Relaxed)
                .is_ok()
        {
            let prev = self.fps_frames.swap(0, Ordering::AcqRel).max(frames);
            let fps = ((prev as u64 * 1000 + elapsed / 2) / elapsed).min(u32::MAX as u64) as u32;
            self.camera_fps.store(fps, Ordering::Release);
        }
    }

    pub fn clear(&self) {
        let mut p = self.pixels.lock().unwrap_or_else(|p| p.into_inner());
        p.fill(0);
        self.size.store(0, Ordering::Release);
        self.stream_size.store(0, Ordering::Release);
        self.camera_fps.store(0, Ordering::Release);
        self.fps_frames.store(0, Ordering::Release);
        self.fps_window_ms.store(0, Ordering::Release);
        self.seq.fetch_add(1, Ordering::Release);
    }

    /// For the video thread. Skipped rather than waited for while the panel is reading.
    pub fn put(&self, width: usize, height: usize, fill: impl FnOnce(&mut [u8])) {
        if let Ok(mut p) = self.pixels.try_lock() {
            let needed = width * height * 4;
            if p.len() < needed {
                p.resize(needed, 0);
            }
            fill(&mut p[..needed]);
            self.size
                .store(((width as u64) << 32) | (height as u64), Ordering::Release);
            self.seq.fetch_add(1, Ordering::Release);
        }
    }

    pub fn size(&self) -> (usize, usize) {
        let s = self.size.load(Ordering::Acquire);
        ((s >> 32) as usize, (s & 0xFFFF_FFFF) as usize)
    }

    pub fn seq(&self) -> u64 {
        self.seq.load(Ordering::Acquire)
    }

    /// For the panel: reads the pixels.
    pub fn read<R>(&self, f: impl FnOnce(&[u8]) -> R) -> R {
        f(&self.pixels.lock().unwrap_or_else(|p| p.into_inner()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_picture_advances_the_sequence() {
        let p = Preview::default();
        p.put(320, 240, |px| px[0] = 7);
        assert_eq!(p.seq(), 1);
        assert_eq!(p.size(), (320, 240));
        assert_eq!(p.read(|px| px[0]), 7);
    }

    #[test]
    fn clear_wipes_pixels_and_dimensions() {
        let p = Preview::default();
        p.set_stream_size(1920, 1080);
        p.set_camera_fps(60);
        p.put(320, 240, |px| px.fill(42));
        let before = p.seq();
        p.clear();
        assert_eq!(p.size(), (0, 0));
        assert_eq!(p.stream_size(), (0, 0));
        assert_eq!(p.camera_fps(), 0);
        assert!(p.seq() > before);
        assert!(p.read(|px| px.iter().all(|b| *b == 0)));
    }

    #[test]
    fn camera_fps_tracks_set_and_rolling_frames() {
        let p = Preview::default();
        assert_eq!(p.camera_fps(), 0);
        p.set_camera_fps(58);
        assert_eq!(p.camera_fps(), 58);
        p.fps_window_ms.store(1, Ordering::Release);
        p.fps_frames.store(29, Ordering::Release);
        std::thread::sleep(std::time::Duration::from_millis(FPS_WINDOW_MS + 10));
        p.record_video_frame();
        assert!(p.camera_fps() >= 30 && p.camera_fps() <= 70);
    }
}
