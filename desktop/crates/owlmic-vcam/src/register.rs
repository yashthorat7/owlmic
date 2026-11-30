//! Registering Owlmic Cam (run by `owlmic.exe --register-camera`, elevated): the COM class under
//! HKLM, then a Media Foundation virtual camera for all users that outlives this process.

use std::ffi::c_void;
use std::path::Path;
use windows::Win32::Foundation::{E_NOTIMPL, E_POINTER, FreeLibrary, HMODULE};
use windows::Win32::Media::MediaFoundation::{
    IMFAsyncCallback, IMFSensorProfile, IMFSensorProfileCollection, IMFVirtualCamera, MF_VERSION,
    MFSTARTUP_FULL, MFShutdown, MFStartup, MFVirtualCameraAccess, MFVirtualCameraAccess_AllUsers,
    MFVirtualCameraLifetime, MFVirtualCameraLifetime_System, MFVirtualCameraType,
    MFVirtualCameraType_SoftwareCameraSource,
};
use windows::Win32::System::LibraryLoader::{
    GetProcAddress, LOAD_LIBRARY_SEARCH_SYSTEM32, LoadLibraryExW,
};
use windows::Win32::System::Registry::{
    HKEY, HKEY_LOCAL_MACHINE, KEY_WRITE, REG_OPTION_NON_VOLATILE, REG_SZ, RRF_RT_REG_SZ,
    RegCloseKey, RegCreateKeyExW, RegDeleteTreeW, RegGetValueW, RegSetValueExW,
};
use windows::core::{Error, GUID, HRESULT, HSTRING, Interface, PCSTR, PCWSTR, Result, s, w};

fn clsid_string() -> String {
    format!("{{{:?}}}", GUID::from_u128(crate::CLSID))
}

fn class_key() -> String {
    format!("Software\\Classes\\CLSID\\{}", clsid_string())
}

/// Windows 11 is build 22000 and later; only it has Media Foundation virtual cameras.
pub fn is_windows_11() -> bool {
    let mut buf = [0u16; 16];
    let mut len = (buf.len() * 2) as u32;
    let r = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            &HSTRING::from("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion"),
            &HSTRING::from("CurrentBuildNumber"),
            RRF_RT_REG_SZ,
            None,
            Some(buf.as_mut_ptr().cast()),
            Some(&mut len),
        )
    };
    if r.is_err() {
        return false;
    }
    let text = String::from_utf16_lossy(&buf[..(len as usize / 2).saturating_sub(1)]);
    text.trim().parse::<u32>().is_ok_and(|b| b >= 22_000)
}

fn set_string(key: HKEY, name: Option<&str>, value: &str) -> Result<()> {
    let data: Vec<u16> = value.encode_utf16().chain(std::iter::once(0)).collect();
    let bytes = unsafe { std::slice::from_raw_parts(data.as_ptr().cast::<u8>(), data.len() * 2) };
    let name = name.map(HSTRING::from);
    unsafe {
        RegSetValueExW(
            key,
            name.as_ref().map_or(PCWSTR::null(), |n| PCWSTR(n.as_ptr())),
            None,
            REG_SZ,
            Some(bytes),
        )
        .ok()
    }
}

fn create_key(path: &str) -> Result<HKEY> {
    let mut key = HKEY::default();
    unsafe {
        RegCreateKeyExW(
            HKEY_LOCAL_MACHINE,
            &HSTRING::from(path),
            None,
            None,
            REG_OPTION_NON_VOLATILE,
            KEY_WRITE,
            None,
            &mut key,
            None,
        )
        .ok()?;
    }
    Ok(key)
}

type Symbol = unsafe extern "system" fn() -> isize;

/// `mfsensorgroup.dll` loaded at runtime so Windows 10 systems without `MFCreateVirtualCamera`
/// (or older LTSC builds) never fail at process startup.
pub(crate) struct SensorGroup(HMODULE);

// An OS module handle is process-wide and safe to drop from any thread.
unsafe impl Send for SensorGroup {}
unsafe impl Sync for SensorGroup {}

impl SensorGroup {
    pub(crate) fn load() -> Result<Self> {
        Self::open(w!("mfsensorgroup.dll"))
    }

    fn open(dll: PCWSTR) -> Result<Self> {
        unsafe { LoadLibraryExW(dll, None, LOAD_LIBRARY_SEARCH_SYSTEM32) }.map(Self)
    }

    fn symbol(&self, name: PCSTR) -> Result<Symbol> {
        unsafe { GetProcAddress(self.0, name) }.ok_or_else(|| Error::from(E_NOTIMPL))
    }

    pub(crate) fn virtual_camera(&self) -> Result<IMFVirtualCamera> {
        type CreateVirtualCamera = unsafe extern "system" fn(
            MFVirtualCameraType,
            MFVirtualCameraLifetime,
            MFVirtualCameraAccess,
            PCWSTR,
            PCWSTR,
            *const GUID,
            u32,
            *mut *mut c_void,
        ) -> HRESULT;
        let create: CreateVirtualCamera =
            unsafe { std::mem::transmute(self.symbol(s!("MFCreateVirtualCamera"))?) };
        let friendly = HSTRING::from(owlmic_ui::names::CAM_DEVICE);
        let source_id = HSTRING::from(clsid_string());
        let mut raw = std::ptr::null_mut();
        unsafe {
            create(
                MFVirtualCameraType_SoftwareCameraSource,
                MFVirtualCameraLifetime_System,
                MFVirtualCameraAccess_AllUsers,
                PCWSTR(friendly.as_ptr()),
                PCWSTR(source_id.as_ptr()),
                std::ptr::null(),
                0,
                &mut raw,
            )
            .ok()?;
            interface_from_raw(raw)
        }
    }

    pub(crate) fn sensor_profile_collection(&self) -> Result<IMFSensorProfileCollection> {
        type CreateCollection = unsafe extern "system" fn(*mut *mut c_void) -> HRESULT;
        let create: CreateCollection =
            unsafe { std::mem::transmute(self.symbol(s!("MFCreateSensorProfileCollection"))?) };
        let mut raw = std::ptr::null_mut();
        unsafe {
            create(&mut raw).ok()?;
            interface_from_raw(raw)
        }
    }

    pub(crate) fn sensor_profile(
        &self,
        profile_type: &GUID,
        index: u32,
        constraints: PCWSTR,
    ) -> Result<IMFSensorProfile> {
        type CreateProfile =
            unsafe extern "system" fn(*const GUID, u32, PCWSTR, *mut *mut c_void) -> HRESULT;
        let create: CreateProfile =
            unsafe { std::mem::transmute(self.symbol(s!("MFCreateSensorProfile"))?) };
        let mut raw = std::ptr::null_mut();
        unsafe {
            create(profile_type, index, constraints, &mut raw).ok()?;
            interface_from_raw(raw)
        }
    }
}

impl Drop for SensorGroup {
    fn drop(&mut self) {
        unsafe {
            let _ = FreeLibrary(self.0);
        }
    }
}

unsafe fn interface_from_raw<T: Interface>(raw: *mut c_void) -> Result<T> {
    if raw.is_null() {
        return Err(E_POINTER.into());
    }
    Ok(unsafe { T::from_raw(raw) })
}

/// The COM class for `dll` under HKLM, as `DllRegisterServer` and `--register-camera` write it.
pub fn register_class(dll: &Path) -> Result<()> {
    let class = create_key(&class_key())?;
    set_string(class, None, owlmic_ui::names::CAM_DEVICE)?;
    unsafe {
        let _ = RegCloseKey(class);
    }
    let server = create_key(&format!("{}\\InprocServer32", class_key()))?;
    set_string(server, None, &dll.to_string_lossy())?;
    set_string(server, Some("ThreadingModel"), "Both")?;
    unsafe {
        let _ = RegCloseKey(server);
    }
    Ok(())
}

pub fn unregister_class() -> Result<()> {
    unsafe { RegDeleteTreeW(HKEY_LOCAL_MACHINE, &HSTRING::from(class_key())).ok() }
}

/// Registers `dll` (owlmic_vcam.dll) and creates the camera for all users.
pub fn register(dll: &Path) -> Result<()> {
    register_class(dll)?;
    let sg = SensorGroup::load()?;
    unsafe {
        MFStartup(MF_VERSION, MFSTARTUP_FULL)?;
    }
    let result = sg.virtual_camera().and_then(|cam| unsafe {
        cam.Start(None::<&IMFAsyncCallback>)?;
        cam.Shutdown()
    });
    drop(sg);
    unsafe {
        let _ = MFShutdown();
    }
    result
}

/// Removes the camera and its class.
pub fn unregister() -> Result<()> {
    let removed = match SensorGroup::load() {
        Ok(sg) => {
            unsafe {
                MFStartup(MF_VERSION, MFSTARTUP_FULL)?;
            }
            let r = sg.virtual_camera().and_then(|cam| unsafe { cam.Remove() });
            drop(sg);
            unsafe {
                let _ = MFShutdown();
            }
            r
        }
        Err(e) => Err(e),
    };
    let _ = unregister_class();
    removed
}

/// Whether the class is registered with a DLL that exists, for the health check behind the
/// Repair tile.
pub fn is_registered() -> bool {
    let mut buf = [0u16; 520];
    let mut len = (buf.len() * 2) as u32;
    let key = HSTRING::from(format!("{}\\InprocServer32", class_key()));
    let found = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            &key,
            None,
            RRF_RT_REG_SZ,
            None,
            Some(buf.as_mut_ptr().cast()),
            Some(&mut len),
        )
        .is_ok()
    };
    found
        && Path::new(String::from_utf16_lossy(&buf[..(len as usize / 2).saturating_sub(1)]).trim())
            .exists()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn missing_entry_point_returns_notimpl_instead_of_crashing() {
        let k32 = SensorGroup::open(w!("kernel32.dll")).expect("kernel32 loads");
        let err = k32
            .symbol(s!("MFCreateVirtualCamera"))
            .expect_err("kernel32 must not export MFCreateVirtualCamera");
        assert_eq!(err.code(), E_NOTIMPL);
        assert!(SensorGroup::open(w!("owlmic_missing_nonexistent.dll")).is_err());
    }
}
