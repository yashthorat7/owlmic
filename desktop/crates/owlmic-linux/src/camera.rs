//! Linux virtual camera driver writing NV12 / YUYV frames into `v4l2loopback` (`/dev/video*`).

use owlmic_platform::VirtualCam;
use std::fs::{File, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum PixelFmt {
    Yuyv,
    #[cfg_attr(not(target_os = "linux"), allow(dead_code))]
    Nv12,
}

/// v4l2loopback virtual camera device output (`/dev/videoX`, card label `"Owlmic Cam"`).
pub struct V4l2Cam {
    device_path: Option<PathBuf>,
    file: Option<File>,
    fmt: PixelFmt,
    configured: Option<(u32, u32)>,
    yuyv_buf: Vec<u8>,
}

impl Default for V4l2Cam {
    fn default() -> Self {
        Self::new()
    }
}

impl V4l2Cam {
    pub fn new() -> Self {
        Self {
            device_path: find_loopback_device(),
            file: None,
            fmt: PixelFmt::Nv12,
            configured: None,
            yuyv_buf: Vec::new(),
        }
    }

    pub fn with_device(path: impl Into<PathBuf>) -> Self {
        Self {
            device_path: Some(path.into()),
            file: None,
            fmt: PixelFmt::Nv12,
            configured: None,
            yuyv_buf: Vec::new(),
        }
    }

    pub fn device_path(&self) -> Option<&Path> {
        self.device_path.as_deref()
    }

    pub fn refresh_device(&mut self) {
        if self.device_path.is_none() {
            self.device_path = find_loopback_device();
        }
    }

    pub fn close(&mut self) {
        self.file = None;
        self.configured = None;
    }

    fn ensure_open(&mut self, width: u32, height: u32) -> Result<(), String> {
        self.refresh_device();
        let path = self
            .device_path
            .as_ref()
            .ok_or_else(|| "No v4l2loopback camera device found (load v4l2loopback)".to_owned())?;
        if self.file.is_some() && self.configured == Some((width, height)) {
            return Ok(());
        }
        let file = OpenOptions::new()
            .read(true)
            .write(true)
            .open(path)
            .map_err(|e| {
                if e.kind() == std::io::ErrorKind::PermissionDenied {
                    format!(
                        "Permission denied opening {} — add your user to the `video` group (`sudo usermod -aG video $USER`) and re-login",
                        path.display()
                    )
                } else {
                    format!("Failed to open {}: {e}", path.display())
                }
            })?;
        let fmt = configure_v4l2(&file, width, height)?;
        self.file = Some(file);
        self.fmt = fmt;
        self.configured = Some((width, height));
        Ok(())
    }
}

/// Scans `/sys/class/video4linux/video*/name` for `"Owlmic Cam"` or `"v4l2loopback"`,
/// falling back to `/dev/video10` if readable/writable.
pub fn find_loopback_device() -> Option<PathBuf> {
    let sys_dir = Path::new("/sys/class/video4linux");
    let mut fallback: Option<PathBuf> = None;
    if let Ok(entries) = std::fs::read_dir(sys_dir) {
        let mut nodes: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
        nodes.sort();
        for node in nodes {
            let name = std::fs::read_to_string(node.join("name")).unwrap_or_default();
            let lower = name.trim().to_ascii_lowercase();
            let Some(dev_name) = node.file_name().and_then(|s| s.to_str()) else {
                continue;
            };
            let dev_path = PathBuf::from("/dev").join(dev_name);
            if !dev_path.exists() {
                continue;
            }
            if lower.contains("owlmic") {
                return Some(dev_path);
            }
            if lower.contains("loopback") && fallback.is_none() {
                fallback = Some(dev_path);
            }
        }
    }
    if fallback.is_some() {
        return fallback;
    }
    let video10 = PathBuf::from("/dev/video10");
    video10.exists().then_some(video10)
}

#[cfg(target_os = "linux")]
fn configure_v4l2(file: &File, width: u32, height: u32) -> Result<PixelFmt, String> {
    use std::os::unix::io::AsRawFd;

    const V4L2_BUF_TYPE_VIDEO_OUTPUT: u32 = 2;
    const V4L2_FIELD_NONE: u32 = 1;
    // VIDIOC_S_FMT = _IOWR('V', 5, struct v4l2_format) where sizeof(v4l2_format) == 208 on x86_64
    const VIDIOC_S_FMT: libc::Ioctl = 0xC0D0_5605u32 as libc::Ioctl;

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct V4l2PixFormat {
        width: u32,
        height: u32,
        pixelformat: u32,
        field: u32,
        bytesperline: u32,
        sizeimage: u32,
        colorspace: u32,
        priv_: u32,
        flags: u32,
        enc: u32,
        quantization: u32,
        xfer_func: u32,
    }

    #[repr(C)]
    union V4l2FmtUnion {
        pix: V4l2PixFormat,
        raw_data: [u8; 200],
    }

    #[repr(C)]
    struct V4l2Format {
        fmt_type: u32,
        _pad: u32,
        fmt: V4l2FmtUnion,
    }

    const fn fourcc(b: &[u8; 4]) -> u32 {
        (b[0] as u32) | ((b[1] as u32) << 8) | ((b[2] as u32) << 16) | ((b[3] as u32) << 24)
    }

    let fd = file.as_raw_fd();
    // Prefer YUYV first: Chrome, Discord, Zoom, Firefox, and OBS all accept YUYV reliably.
    for (kind, pf, bpl, size) in [
        (
            PixelFmt::Yuyv,
            fourcc(b"YUYV"),
            width * 2,
            width * height * 2,
        ),
        (
            PixelFmt::Nv12,
            fourcc(b"NV12"),
            width,
            width * height * 3 / 2,
        ),
    ] {
        let mut fmt = V4l2Format {
            fmt_type: V4L2_BUF_TYPE_VIDEO_OUTPUT,
            _pad: 0,
            fmt: V4l2FmtUnion {
                raw_data: [0u8; 200],
            },
        };
        fmt.fmt.pix = V4l2PixFormat {
            width,
            height,
            pixelformat: pf,
            field: V4L2_FIELD_NONE,
            bytesperline: bpl,
            sizeimage: size,
            colorspace: 0,
            priv_: 0,
            flags: 0,
            enc: 0,
            quantization: 0,
            xfer_func: 0,
        };
        let rc = unsafe { libc::ioctl(fd, VIDIOC_S_FMT, &mut fmt) };
        if rc == 0 {
            return Ok(kind);
        }
    }
    Err("VIDIOC_S_FMT failed for both NV12 and YUYV on v4l2loopback device".into())
}

#[cfg(not(target_os = "linux"))]
fn configure_v4l2(_file: &File, _width: u32, _height: u32) -> Result<PixelFmt, String> {
    Ok(PixelFmt::Yuyv)
}

fn nv12_to_yuyv(width: usize, height: usize, nv12: &[u8], out: &mut Vec<u8>) {
    let y_len = width * height;
    out.resize(y_len * 2, 0);
    let y = &nv12[..y_len];
    let uv = &nv12[y_len..];
    for row in 0..height {
        let y_row = &y[row * width..(row + 1) * width];
        let uv_row = &uv[(row / 2) * width..((row / 2) + 1) * width];
        let dst = &mut out[row * width * 2..(row + 1) * width * 2];
        for pair in 0..(width / 2) {
            let x = pair * 2;
            let o = pair * 4;
            dst[o] = y_row[x];
            dst[o + 1] = uv_row[x];
            dst[o + 2] = y_row[x + 1];
            dst[o + 3] = uv_row[x + 1];
        }
    }
}

impl VirtualCam for V4l2Cam {
    fn feed_frame(&mut self, width: u32, height: u32, nv12: &[u8]) -> Result<(), String> {
        let expected = (width as usize) * (height as usize) * 3 / 2;
        if nv12.len() < expected {
            return Err("Incomplete NV12 frame".into());
        }
        self.ensure_open(width, height)?;
        let fmt = self.fmt;
        let payload: &[u8] = match fmt {
            PixelFmt::Nv12 => &nv12[..expected],
            PixelFmt::Yuyv => {
                nv12_to_yuyv(
                    width as usize,
                    height as usize,
                    &nv12[..expected],
                    &mut self.yuyv_buf,
                );
                &self.yuyv_buf
            }
        };
        let Some(file) = self.file.as_mut() else {
            return Err("Camera device not open".into());
        };
        if let Err(e) = file.write_all(payload) {
            self.close();
            return Err(format!("v4l2loopback write failed: {e}"));
        }
        Ok(())
    }

    fn is_healthy(&self) -> bool {
        find_loopback_device().is_some_and(|p| OpenOptions::new().write(true).open(p).is_ok())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_nv12_to_yuyv_packed_bytes() {
        // 2x2 NV12: Y = [10, 20, 30, 40], UV = [128, 200]
        let nv12 = [10u8, 20, 30, 40, 128, 200];
        let mut yuyv = Vec::new();
        nv12_to_yuyv(2, 2, &nv12, &mut yuyv);
        assert_eq!(yuyv, vec![10, 128, 20, 200, 30, 128, 40, 200]);
    }
}
