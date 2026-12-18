#!/usr/bin/env python3
"""Owlmic Unified Release Builder.

Builds, packages, and verifies production-ready Owlmic distributables for
Android, Windows, and Linux, routing output artifacts to the centralized `releases/` directory.
"""

import argparse
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
from pathlib import Path
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parent.parent.parent
RELEASES = ROOT / "releases"
RELEASES_OTHERS = RELEASES / "others"
PACKAGING_MANIFEST = ROOT / "scripts" / "packaging" / "windows" / "dependencies.json"

SOFTCAM_HASH = "9D635E0AF682A883C3C7D407513D47E59B0883771701B101216820DFCF997F0B"
SOFTCAM_URL = "https://raw.githubusercontent.com/diveshpatil9104/owlmic/3f78b5767f64f4542b4307c586da4b609d54d38e/pc/softcam.dll"

DRIVER_HASH = "B950E39F01AF1D04EA623C8F6D8EB9B6EA5C477C637295FABF20631C85116BFB"
DRIVER_URLS = [
    "https://download.vb-audio.com/Download_CABLE/VBCABLE_Driver_Pack45.zip",
    "https://web.archive.org/web/20240901000000id_/https://download.vb-audio.com/Download_CABLE/VBCABLE_Driver_Pack45.zip",
]


def load_dependencies() -> dict:
    """Load Windows packaging dependencies manifest from dependencies.json."""
    if PACKAGING_MANIFEST.exists():
        try:
            return json.loads(PACKAGING_MANIFEST.read_text(encoding="utf-8"))
        except Exception as e:
            print(f"  [WARN] Failed to parse dependencies.json ({e}), using default fallback metadata.")
    return {
        "dependencies": {
            "vbcable": {
                "name": "VB-CABLE Virtual Audio Device",
                "role": "Microphone virtual audio cable driver (Owlmic Mic)",
                "version": "Pack45",
                "upstream_url": "https://vb-audio.com/Cable/",
                "primary_url": DRIVER_URLS[0],
                "mirror_urls": DRIVER_URLS[1:],
                "sha256": DRIVER_HASH,
                "type": "zip",
                "local_cache": "scripts/packaging/cache/vbcable.zip",
                "local_dir": "scripts/packaging/windows/driver",
                "primary_file": "VBCABLE_Setup_x64.exe",
            },
            "softcam": {
                "name": "Softcam DirectShow Virtual Camera Filter",
                "role": "DirectShow virtual camera fallback filter for Windows 10 (Owlmic Cam)",
                "version": "0.1.0",
                "upstream_url": "https://github.com/tshino/softcam",
                "primary_url": SOFTCAM_URL,
                "mirror_urls": [
                    "https://github.com/diveshpatil9104/owlmic/releases/download/v0.1.0/softcam.dll",
                ],
                "sha256": SOFTCAM_HASH,
                "type": "file",
                "local_cache": "scripts/packaging/cache/softcam.dll",
                "local_dir": "scripts/packaging/cache",
                "primary_file": "softcam.dll",
            },
        }
    }


def save_dependencies(data: dict):
    """Save updated dependencies manifest."""
    PACKAGING_MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    PACKAGING_MANIFEST.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def sha256_file(path: Path) -> str:
    """Calculate the SHA-256 digest of a file in lowercase."""
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while chunk := f.read(65536):
            h.update(chunk)
    return h.hexdigest().lower()


def get_version() -> str:
    """Read canonical version from desktop/Cargo.toml."""
    cargo_toml = ROOT / "desktop" / "Cargo.toml"
    if cargo_toml.exists():
        m = re.search(r'^version\s*=\s*"([^"]+)"', cargo_toml.read_text(encoding="utf-8"), re.M)
        if m:
            return m.group(1)
    return "1.0.0"


def ensure_dirs():
    """Ensure releases, releases/others, and driver cache directories exist."""
    RELEASES.mkdir(parents=True, exist_ok=True)
    RELEASES_OTHERS.mkdir(parents=True, exist_ok=True)
    (ROOT / "scripts" / "packaging" / "cache").mkdir(parents=True, exist_ok=True)


def download_file(url: str, dest: Path, expected_hash: str = None) -> bool:
    """Download a file over HTTPS with hash verification."""
    print(f"  Downloading {url} ...")
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) OwlmicBuilder/1.0"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as response, open(dest, "wb") as out_file:
            shutil.copyfileobj(response, out_file)
        if expected_hash:
            actual = sha256_file(dest).upper()
            if actual != expected_hash.upper():
                print(f"  [WARN] Checksum mismatch for {url}: got {actual}, expected {expected_hash}")
                dest.unlink(missing_ok=True)
                return False
        return True
    except Exception as e:
        print(f"  [WARN] Download error: {e}")
        dest.unlink(missing_ok=True)
        return False


def find_iscc() -> Path | None:
    """Locate the Inno Setup 6 compiler executable (ISCC.exe).

    Searches PATH, user programs, Program Files, local packaging cache,
    and attempts non-interactive winget setup if unavailable on Windows.
    """
    iscc = shutil.which("ISCC.exe") or shutil.which("iscc")
    if iscc:
        return Path(iscc)
    candidates = [
        Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "Inno Setup 6" / "ISCC.exe",
        Path(os.environ.get("ProgramFiles(x86)", "C:/Program Files (x86)")) / "Inno Setup 6" / "ISCC.exe",
        Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Inno Setup 6" / "ISCC.exe",
        ROOT / "scripts" / "packaging" / "cache" / "innosetup" / "ISCC.exe",
    ]
    for c in candidates:
        if c.exists():
            return c

    # Attempt automatic winget installation on Windows if missing
    if platform.system() == "Windows":
        winget = shutil.which("winget.exe") or shutil.which("winget")
        if winget:
            print("  ISCC.exe not found. Attempting non-interactive setup via winget...")
            cmd = [
                winget, "install", "--id", "JRSoftware.InnoSetup",
                "-e", "--silent", "--accept-source-agreements", "--accept-package-agreements"
            ]
            try:
                res = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
                if res.returncode == 0:
                    for c in candidates:
                        if c.exists():
                            print(f"  [OK] Inno Setup installed via winget: {c}")
                            return c
            except Exception as e:
                print(f"  [WARN] winget installation attempt failed: {e}")

    return None


def ensure_windows_prerequisites(force_refresh: bool = False) -> bool:
    """Verify or fetch softcam.dll and VB-CABLE driver pack into local folders.

    Checks local folders first. If files are missing, corrupted, or force_refresh is requested,
    reaches out to primary and mirror URLs defined in dependencies.json and verifies SHA-256 digests.
    """
    manifest = load_dependencies()
    deps = manifest.get("dependencies", {})

    # 1. Softcam (Windows 10 DirectShow fallback virtual camera)
    softcam_spec = deps.get("softcam", {})
    softcam_hash = softcam_spec.get("sha256", SOFTCAM_HASH)
    softcam_urls = [softcam_spec.get("primary_url")] + softcam_spec.get("mirror_urls", [])
    softcam_urls = [u for u in softcam_urls if u]
    softcam_path = ROOT / softcam_spec.get("local_cache", "scripts/packaging/cache/softcam.dll")

    if force_refresh or not softcam_path.exists() or sha256_file(softcam_path).upper() != softcam_hash.upper():
        print(f"  softcam.dll missing or outdated in {softcam_path.relative_to(ROOT)}. Downloading ...")
        softcam_path.parent.mkdir(parents=True, exist_ok=True)
        downloaded = False
        for url in softcam_urls:
            if download_file(url, softcam_path, softcam_hash):
                downloaded = True
                break
        if not downloaded:
            print("  [ERROR] Failed to obtain verified softcam.dll from remote URLs.")
            return False
        print(f"  [OK] softcam.dll verified and saved to local folder: {softcam_path.relative_to(ROOT)}")
    else:
        print(f"  [OK] softcam.dll is present in local folder and verified ({softcam_path.relative_to(ROOT)}).")

    # 2. VB-CABLE driver pack (Windows microphone virtual audio endpoint)
    driver_spec = deps.get("vbcable", {})
    driver_hash = driver_spec.get("sha256", DRIVER_HASH)
    driver_urls = [driver_spec.get("primary_url")] + driver_spec.get("mirror_urls", [])
    driver_urls = [u for u in driver_urls if u]
    driver_dir = ROOT / driver_spec.get("local_dir", "scripts/packaging/windows/driver")
    driver_check_file = driver_dir / driver_spec.get("primary_file", "VBCABLE_Setup_x64.exe")

    if force_refresh or not driver_check_file.exists():
        print(f"  VB-CABLE driver files missing in {driver_dir.relative_to(ROOT)}. Downloading driver pack ...")
        temp_zip = ROOT / driver_spec.get("local_cache", "scripts/packaging/cache/vbcable.zip")
        temp_zip.parent.mkdir(parents=True, exist_ok=True)
        downloaded = False
        for url in driver_urls:
            if download_file(url, temp_zip, driver_hash):
                downloaded = True
                break
        if not downloaded:
            print("  [ERROR] Failed to download verified VB-CABLE driver pack from remote URLs.")
            return False
        driver_dir.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(temp_zip, "r") as zf:
            zf.extractall(driver_dir)
        temp_zip.unlink(missing_ok=True)
        print(f"  [OK] Driver pack unpacked to local folder: {driver_dir.relative_to(ROOT)}")
    else:
        print(f"  [OK] Microphone driver pack is present in local folder ({driver_dir.relative_to(ROOT)}).")

    return True


def check_dependencies() -> bool:
    """Audit and report state of all Windows packaging dependencies."""
    manifest = load_dependencies()
    deps = manifest.get("dependencies", {})
    all_ok = True

    print("\n======================================================================")
    print("            OWLMIC WINDOWS PACKAGING DEPENDENCIES AUDIT")
    print("======================================================================")

    # 1. VB-CABLE
    vbc = deps.get("vbcable", {})
    driver_dir = ROOT / vbc.get("local_dir", "scripts/packaging/windows/driver")
    vbc_file = driver_dir / vbc.get("primary_file", "VBCABLE_Setup_x64.exe")
    vbc_present = vbc_file.exists()
    all_ok = all_ok and vbc_present
    status_vbc = "PRESENT" if vbc_present else "MISSING"
    print(f"\n[1] {vbc.get('name', 'VB-CABLE Audio Driver')} ({vbc.get('version', 'N/A')})")
    print(f"    Role         : {vbc.get('role', 'N/A')}")
    print(f"    Local Status : {status_vbc} ({vbc_file.relative_to(ROOT) if vbc_present else vbc_file})")
    print(f"    Primary URL  : {vbc.get('primary_url', 'N/A')}")
    print(f"    Expected SHA : {vbc.get('sha256', 'N/A')}")

    # 2. Softcam
    sc = deps.get("softcam", {})
    sc_file = ROOT / sc.get("local_cache", "scripts/packaging/cache/softcam.dll")
    sc_present = sc_file.exists()
    sc_hash_ok = False
    if sc_present:
        actual_hash = sha256_file(sc_file).upper()
        sc_hash_ok = (actual_hash == sc.get("sha256", "").upper())
    all_ok = all_ok and sc_hash_ok
    status_sc = "PRESENT & VERIFIED" if sc_hash_ok else ("CHECKSUM MISMATCH" if sc_present else "MISSING")
    print(f"\n[2] {sc.get('name', 'Softcam DirectShow Filter')} ({sc.get('version', 'N/A')})")
    print(f"    Role         : {sc.get('role', 'N/A')}")
    print(f"    Local Status : {status_sc} ({sc_file.relative_to(ROOT) if sc_present else sc_file})")
    print(f"    Primary URL  : {sc.get('primary_url', 'N/A')}")
    print(f"    Expected SHA : {sc.get('sha256', 'N/A')}")

    # 3. Owlmic Media Foundation VCAM
    vcam_crate = ROOT / "desktop" / "crates" / "owlmic-vcam"
    vcam_bin = ROOT / "desktop" / "target" / "release" / "owlmic_vcam.dll"
    print("\n[3] Owlmic Media Foundation Virtual Camera (Windows 11)")
    print("    Role         : Native Media Foundation virtual camera driver (IMFVirtualCamera)")
    print(f"    Source Crate : {'PRESENT' if vcam_crate.exists() else 'MISSING'} ({vcam_crate.relative_to(ROOT)})")
    print(f"    Release DLL  : {'BUILT' if vcam_bin.exists() else 'NOT YET BUILT'} ({vcam_bin.relative_to(ROOT) if vcam_bin.exists() else 'run build to compile'})")

    # 4. Inno Setup Compiler
    iscc = find_iscc()
    iscc_ok = iscc is not None
    all_ok = all_ok and iscc_ok
    print("\n[4] Inno Setup Compiler (ISCC.exe)")
    print(f"    Status       : {'DETECTED (' + str(iscc) + ')' if iscc else 'NOT FOUND'}")

    print("\n----------------------------------------------------------------------")
    if all_ok:
        print("  [SUCCESS] All Windows packaging prerequisites are satisfied locally.")
    else:
        print("  [NOTICE] Run 'python scripts/menu.py deps --fetch' to download missing local components.")
    print("======================================================================\n")
    return all_ok


def update_dependency_link(component: str, url: str, expected_hash: str = None, version: str = None) -> bool:
    """Update remote link and checksum for a packaging dependency, installing it locally."""
    manifest = load_dependencies()
    deps = manifest.setdefault("dependencies", {})
    key = component.lower().strip()
    if key not in deps:
        print(f"  [ERROR] Unknown dependency: '{component}'. Supported: {list(deps.keys())}")
        return False

    spec = deps[key]
    print(f"\nUpdating dependency '{key}' ({spec.get('name')}) ...")
    print(f"  New Primary URL: {url}")

    cache_dir = ROOT / "scripts" / "packaging" / "cache"
    cache_dir.mkdir(parents=True, exist_ok=True)
    temp_download = cache_dir / f"update_{key}_{Path(url.split('?')[0]).name}"

    print(f"  Downloading from new URL to verify ...")
    if not download_file(url, temp_download):
        print(f"  [ERROR] Failed to download from {url}")
        return False

    computed_hash = sha256_file(temp_download).upper()
    print(f"  Computed SHA-256: {computed_hash}")

    if expected_hash:
        if computed_hash != expected_hash.upper():
            print(f"  [ERROR] Hash mismatch! Expected {expected_hash}, got {computed_hash}")
            temp_download.unlink(missing_ok=True)
            return False
        print("  [OK] Hash matches specified checksum.")

    # Archive or raw file installation into local project folders
    if spec.get("type") == "zip":
        target_dir = ROOT / spec.get("local_dir", "scripts/packaging/windows/driver")
        target_dir.mkdir(parents=True, exist_ok=True)
        print(f"  Unpacking updated archive to local folder {target_dir.relative_to(ROOT)} ...")
        with zipfile.ZipFile(temp_download, "r") as zf:
            zf.extractall(target_dir)
        temp_download.unlink(missing_ok=True)
    else:
        target_file = ROOT / spec.get("local_cache", "scripts/packaging/cache/softcam.dll")
        shutil.move(str(temp_download), str(target_file))
        print(f"  Installed updated binary to local folder: {target_file.relative_to(ROOT)}")

    # Update manifest data
    spec["primary_url"] = url
    spec["sha256"] = computed_hash
    if version:
        spec["version"] = version
    manifest["updated_at"] = "2026-11-14"
    save_dependencies(manifest)

    print(f"  [SUCCESS] Updated '{key}' in scripts/packaging/windows/dependencies.json.")
    print("  Local folders and manifest are in sync.\n")
    return True


# =============================================================================
# PLATFORM BUILD IMPLEMENTATIONS
# =============================================================================

def build_android(version: str, out_dir: Path = RELEASES) -> Path | None:
    """Build production Android Release APK."""
    print("\n========================================================")
    print("  BUILDING ANDROID CLIENT (RELEASE APK)")
    print("========================================================")
    out_dir.mkdir(parents=True, exist_ok=True)
    android_dir = ROOT / "android"
    gradlew = android_dir / ("gradlew.bat" if platform.system() == "Windows" else "gradlew")
    if not gradlew.exists():
        print("  [ERROR] Gradle wrapper not found at:", gradlew)
        return None

    cmd = [str(gradlew), "assembleRelease"]
    print(f"  Running: {' '.join(cmd)} ...")
    res = subprocess.run(cmd, cwd=android_dir)

    apk_source = android_dir / "app" / "build" / "outputs" / "apk" / "release" / "app-release.apk"
    if not apk_source.exists():
        unsigned = android_dir / "app" / "build" / "outputs" / "apk" / "release" / "app-release-unsigned.apk"
        if unsigned.exists():
            apk_source = unsigned

    if res.returncode != 0 or not apk_source.exists():
        print("  [ERROR] Android release build failed.")
        return None

    dest_apk = out_dir / f"Owlmic-v{version}.apk"
    shutil.copy2(apk_source, dest_apk)
    size_mb = dest_apk.stat().st_size / (1024 * 1024)
    sha = sha256_file(dest_apk)

    print(f"\n  [SUCCESS] Android APK created: {dest_apk}")
    print(f"  Size:    {size_mb:.2f} MB")
    print(f"  SHA-256: {sha}")
    return dest_apk


def build_windows(version: str, out_dir: Path = RELEASES, mode: str = "all") -> list[Path]:
    """Build Windows packages (installer, portable standalone exe, or both)."""
    print("\n========================================================")
    print(f"  BUILDING WINDOWS DESKTOP ({mode.upper()})")
    print("========================================================")
    out_dir.mkdir(parents=True, exist_ok=True)
    artifacts = []

    if platform.system() != "Windows":
        print("  [ERROR] Windows desktop build must run on a Windows host.")
        return artifacts

    if not ensure_windows_prerequisites():
        return artifacts

    desktop_dir = ROOT / "desktop"
    manifest = "desktop/Cargo.toml"
    print("  Compiling release binaries (cargo build --release) ...")
    env = os.environ.copy()
    env["RUSTFLAGS"] = "-C target-feature=+crt-static"
    res = subprocess.run(["cargo", "build", "--release", "--manifest-path", manifest], cwd=ROOT, env=env)
    if res.returncode != 0:
        print("  [WARN] Static CRT build failed, retrying standard release build ...")
        env.pop("RUSTFLAGS", None)
        res = subprocess.run(["cargo", "build", "--release", "--manifest-path", manifest], cwd=ROOT, env=env)
        if res.returncode != 0:
            print("  [ERROR] Rust build failed.")
            return artifacts

    exe = desktop_dir / "target" / "release" / "owlmic.exe"
    vcam = desktop_dir / "target" / "release" / "owlmic_vcam.dll"
    if not exe.exists() or not vcam.exists():
        print("  [ERROR] Expected binaries missing from target/release.")
        return artifacts

    # 1. Portable Standalone Binary & Supporting DLLs -> releases/others/
    others_dir = out_dir / "others"
    others_dir.mkdir(parents=True, exist_ok=True)
    if mode in ("all", "portable"):
        standalone = others_dir / f"Owlmic-v{version}-windows-x64.exe"
        shutil.copy2(exe, standalone)
        vcam_dst = others_dir / "owlmic_vcam.dll"
        shutil.copy2(vcam, vcam_dst)
        softcam_cache = ROOT / "scripts" / "packaging" / "cache" / "softcam.dll"
        if softcam_cache.exists():
            shutil.copy2(softcam_cache, others_dir / "softcam.dll")
        size_mb = standalone.stat().st_size / (1024 * 1024)
        sha = sha256_file(standalone)
        print(f"\n  [SUCCESS] Windows Portable Binary: {standalone}")
        print(f"  Size:    {size_mb:.2f} MB")
        print(f"  SHA-256: {sha}")
        artifacts.append(standalone)

    # 2. Inno Setup Installer
    if mode in ("all", "installer"):
        iscc = find_iscc()
        if not iscc:
            print("  [WARN] Inno Setup compiler (ISCC.exe) not found.")
            print("  Please install Inno Setup 6: https://jrsoftware.org/isdl.php")
        else:
            iss_file = ROOT / "scripts" / "packaging" / "windows" / "owlmic.iss"
            print(f"  Compiling installer with Inno Setup ({iscc}) ...")
            inno_cmd = [
                str(iscc),
                f"/DMyAppVersion={version}",
                f"/O{str(out_dir)}",
                str(iss_file),
            ]
            res_inno = subprocess.run(inno_cmd, cwd=iss_file.parent)
            if res_inno.returncode == 0:
                setup_exe = out_dir / f"Owlmic-Setup-{version}.exe"
                if setup_exe.exists():
                    size_mb = setup_exe.stat().st_size / (1024 * 1024)
                    sha = sha256_file(setup_exe)
                    print(f"\n  [SUCCESS] Windows Installer created: {setup_exe}")
                    print(f"  Size:    {size_mb:.2f} MB")
                    print(f"  SHA-256: {sha}")
                    if size_mb > 5.0:
                        print(f"  [WARN] Installer size ({size_mb:.2f} MB) exceeds 5.0 MB budget.")
                    artifacts.append(setup_exe)
                else:
                    print(f"  [ERROR] Setup executable not found at: {setup_exe}")
            else:
                print("  [ERROR] Inno Setup compilation failed.")

    return artifacts


def _find_wsl_distro() -> str | None:
    """Return the default WSL distro name if WSL is installed with at least one distro."""
    if platform.system() != "Windows" or not shutil.which("wsl"):
        return None
    try:
        res = subprocess.run(["wsl", "-l", "-q"], capture_output=True, timeout=10)
        if res.returncode != 0:
            return None
        # wsl -l -q emits UTF-16LE on Windows
        text = res.stdout.decode("utf-16-le", errors="ignore").replace("\x00", "")
        distros = [line.strip() for line in text.splitlines() if line.strip()]
        return distros[0] if distros else None
    except Exception:
        return None


def _find_zig() -> Path | None:
    """Locate the Zig compiler executable, installing via winget on Windows if missing."""
    if zig := shutil.which("zig"):
        return Path(zig)

    if platform.system() == "Windows":
        local_app = Path(os.environ.get("LOCALAPPDATA", ""))
        candidates = [
            local_app / "Microsoft" / "WinGet" / "Links" / "zig.exe",
            local_app / "Programs" / "zig" / "zig.exe",
            ROOT / "scripts" / "packaging" / "cache" / "zig" / "zig.exe",
        ]
        for c in candidates:
            if c.exists():
                return c
        winget_pkgs = local_app / "Microsoft" / "WinGet" / "Packages"
        if winget_pkgs.exists():
            for match in winget_pkgs.glob("zig.zig_*/**/zig.exe"):
                return match

        winget = shutil.which("winget.exe") or shutil.which("winget")
        if winget:
            print("  Zig not found. Installing Zig via winget for Linux cross-compilation...")
            cmd = [
                winget, "install", "--id", "zig.zig",
                "-e", "--silent", "--accept-source-agreements", "--accept-package-agreements",
            ]
            try:
                res = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
                if res.returncode == 0 and winget_pkgs.exists():
                    for match in winget_pkgs.glob("zig.zig_*/**/zig.exe"):
                        print(f"  [OK] Zig installed via winget: {match}")
                        return match
            except Exception as e:
                print(f"  [WARN] winget Zig installation attempt failed: {e}")

    return None


def _ensure_rust_target(target: str) -> bool:
    """Ensure the requested Rust target triple is installed via rustup."""
    if not shutil.which("rustup"):
        return False
    res = subprocess.run(["rustup", "target", "list", "--installed"], capture_output=True, text=True)
    if res.returncode == 0 and target in res.stdout.splitlines():
        return True
    print(f"  Installing Rust target `{target}` ...")
    return subprocess.run(["rustup", "target", "add", target]).returncode == 0


def _build_linux_with_zig(
    zig_exe: Path,
    manifest: str,
    cross_bin: Path,
    target: str = "x86_64-unknown-linux-musl",
    zig_target: str = "x86_64-linux-musl",
) -> Path | None:
    """Cross-compile `owlmic` using Zig as C compiler & linker."""
    if not _ensure_rust_target(target):
        return None

    wrap_dir = ROOT / "scripts" / "packaging" / "cache" / "zigwrap"
    wrap_dir.mkdir(parents=True, exist_ok=True)
    zigcc_py = wrap_dir / "zigcc.py"
    zigcc_py.write_text(
        "import subprocess, sys\n"
        'args = [a for a in sys.argv[1:] if not a.startswith("--target=")]\n'
        f'cmd = [r"{zig_exe}", "cc", "-target", "{zig_target}", "-fno-sanitize=all"] + args\n'
        "sys.exit(subprocess.call(cmd))\n",
        encoding="utf-8",
    )

    is_win = platform.system() == "Windows"
    ext = ".cmd" if is_win else ".sh"
    zigcc_wrap = wrap_dir / f"zigcc{ext}"
    zigar_wrap = wrap_dir / f"zigar{ext}"
    if is_win:
        zigcc_wrap.write_text(f'@"{sys.executable}" "{zigcc_py}" %*\n', encoding="ascii")
        zigar_wrap.write_text(f'@"{zig_exe}" ar %*\n', encoding="ascii")
    else:
        zigcc_wrap.write_text(f'#!/usr/bin/env sh\nexec "{sys.executable}" "{zigcc_py}" "$@"\n', encoding="utf-8")
        zigar_wrap.write_text(f'#!/usr/bin/env sh\nexec "{zig_exe}" ar "$@"\n', encoding="utf-8")
        zigcc_wrap.chmod(0o755)
        zigar_wrap.chmod(0o755)

    env = os.environ.copy()
    env_key = target.replace("-", "_")
    env[f"CC_{env_key}"] = str(zigcc_wrap)
    env[f"AR_{env_key}"] = str(zigar_wrap)
    env[f"CARGO_TARGET_{env_key.upper()}_LINKER"] = str(zigcc_wrap)
    if target.endswith("-musl"):
        existing_flags = env.get("RUSTFLAGS", "").strip()
        env["RUSTFLAGS"] = f"{existing_flags} -C target-feature=+crt-static -C link-self-contained=no".strip()

    print(f"  Cross-compiling Linux release binary ({target}) via Zig ...")
    res = subprocess.run(
        ["cargo", "build", "--release", "--manifest-path", manifest, "-p", "owlmic-app", "--target", target],
        cwd=ROOT,
        env=env,
    )
    return cross_bin if res.returncode == 0 and cross_bin.exists() else None


def _build_linux_binary(desktop_dir: Path) -> Path | None:
    """Compile or locate the release `owlmic` Linux x86_64 binary (preferring static musl)."""
    manifest = "desktop/Cargo.toml"
    musl_target = "x86_64-unknown-linux-musl"
    gnu_target = "x86_64-unknown-linux-gnu"
    musl_bin = desktop_dir / "target" / musl_target / "release" / "owlmic"
    gnu_bin = desktop_dir / "target" / gnu_target / "release" / "owlmic"
    native_bin = desktop_dir / "target" / "release" / "owlmic"

    if platform.system() == "Linux":
        if shutil.which("musl-gcc") and _ensure_rust_target(musl_target):
            print(f"  Compiling static Linux release binary ({musl_target}) ...")
            env = os.environ.copy()
            env["CC_x86_64_unknown_linux_musl"] = "musl-gcc"
            existing_flags = env.get("RUSTFLAGS", "").strip()
            env["RUSTFLAGS"] = f"{existing_flags} -C target-feature=+crt-static".strip()
            res = subprocess.run(
                ["cargo", "build", "--release", "--manifest-path", manifest, "-p", "owlmic-app", "--target", musl_target],
                cwd=ROOT,
                env=env,
            )
            if res.returncode == 0 and musl_bin.exists():
                return musl_bin
        print("  Compiling native Linux release binary (cargo build --release -p owlmic-app) ...")
        res = subprocess.run(
            ["cargo", "build", "--release", "--manifest-path", manifest, "-p", "owlmic-app"],
            cwd=ROOT,
        )
        return native_bin if res.returncode == 0 and native_bin.exists() else None

    if zig_exe := _find_zig():
        if built := _build_linux_with_zig(zig_exe, manifest, musl_bin, musl_target, "x86_64-linux-musl"):
            return built
        if built := _build_linux_with_zig(zig_exe, manifest, gnu_bin, gnu_target, "x86_64-linux-gnu.2.28"):
            return built

    if distro := _find_wsl_distro():
        print(f"  Compiling Linux release binary inside WSL ({distro}) ...")
        wsl_root = str(ROOT).replace("\\", "/")
        drive, rest = wsl_root[0].lower(), wsl_root[2:]
        wsl_path = f"/mnt/{drive}{rest}"
        wsl_cmd = (
            f'cd "{wsl_path}" && '
            f"cargo build --release --manifest-path desktop/Cargo.toml -p owlmic-app --target {gnu_target}"
        )
        res = subprocess.run(["wsl", "-d", distro, "bash", "-lc", wsl_cmd])
        if res.returncode == 0 and gnu_bin.exists():
            return gnu_bin

    if shutil.which("cross"):
        print("  Compiling Linux x86_64 release binary via `cross` ...")
        res = subprocess.run(
            ["cross", "build", "--release", "--manifest-path", manifest, "-p", "owlmic-app", "--target", musl_target],
            cwd=ROOT,
        )
        if res.returncode == 0 and musl_bin.exists():
            return musl_bin

    if musl_bin.exists():
        print(f"  Using pre-built static Linux binary: {musl_bin.relative_to(ROOT)}")
        return musl_bin
    if gnu_bin.exists():
        print(f"  Using pre-built Linux binary: {gnu_bin.relative_to(ROOT)}")
        return gnu_bin

    return None


def _build_linux_deb(bin_path: Path, version: str, out_dir: Path) -> Path | None:
    """Package a .deb archive if `dpkg-deb` is available."""
    if not shutil.which("dpkg-deb"):
        return None
    pkg_dir = ROOT / "scripts" / "packaging" / "linux" / "deb_staging"
    shutil.rmtree(pkg_dir, ignore_errors=True)
    for rel in (
        "DEBIAN",
        "usr/bin",
        "usr/lib/systemd/user",
        "usr/share/applications",
        "usr/share/icons/hicolor/scalable/apps",
    ):
        (pkg_dir / rel).mkdir(parents=True, exist_ok=True)

    shutil.copy2(bin_path, pkg_dir / "usr/bin/owlmic")
    (pkg_dir / "usr/bin/owlmic").chmod(0o755)

    svc = ROOT / "scripts" / "packaging" / "linux" / "owlmic.service"
    if svc.exists():
        svc_text = svc.read_text(encoding="utf-8").replace("%h/.local/bin/owlmic", "/usr/bin/owlmic")
        (pkg_dir / "usr/lib/systemd/user/owlmic.service").write_text(svc_text, encoding="utf-8")

    desktop = ROOT / "scripts" / "packaging" / "linux" / "owlmic.desktop"
    if desktop.exists():
        shutil.copy2(desktop, pkg_dir / "usr/share/applications/owlmic.desktop")

    icon = ROOT / "shared" / "assets" / "brand" / "icon.svg"
    if icon.exists():
        shutil.copy2(icon, pkg_dir / "usr/share/icons/hicolor/scalable/apps/owlmic.svg")

    control = (
        f"Package: owlmic\n"
        f"Version: {version}\n"
        f"Section: sound\n"
        f"Priority: optional\n"
        f"Architecture: amd64\n"
        f"Maintainer: Owlmic Contributors <https://github.com/diveshpatil9104/owlmic>\n"
        f"Recommends: pulseaudio-utils | pipewire-pulse, ffmpeg, v4l2loopback-dkms, android-tools-adb\n"
        f"Description: Use your Android phone as a PC microphone, webcam, and speaker\n"
        f" Local peer-to-peer continuity mic, 1080p60 virtual camera, and speaker loopback.\n"
    )
    (pkg_dir / "DEBIAN/control").write_text(control, encoding="utf-8")

    dest = out_dir / f"Owlmic-v{version}-linux-amd64.deb"
    res = subprocess.run(["dpkg-deb", "--root-owner-group", "--build", str(pkg_dir), str(dest)])
    shutil.rmtree(pkg_dir, ignore_errors=True)
    return dest if res.returncode == 0 and dest.exists() else None


def _build_linux_rpm(bin_path: Path, version: str, out_dir: Path) -> Path | None:
    """Package an .rpm archive if `rpmbuild` is available."""
    if not shutil.which("rpmbuild"):
        return None
    topdir = ROOT / "scripts" / "packaging" / "linux" / "rpm_staging"
    shutil.rmtree(topdir, ignore_errors=True)
    for d in ("BUILD", "RPMS", "SOURCES", "SPECS", "SRPMS"):
        (topdir / d).mkdir(parents=True, exist_ok=True)

    src_dir = topdir / "SOURCES"
    shutil.copy2(bin_path, src_dir / "owlmic")
    svc = ROOT / "scripts" / "packaging" / "linux" / "owlmic.service"
    svc_text = svc.read_text(encoding="utf-8").replace("%h/.local/bin/owlmic", "/usr/bin/owlmic")
    (src_dir / "owlmic.service").write_text(svc_text, encoding="utf-8")
    shutil.copy2(ROOT / "scripts" / "packaging" / "linux" / "owlmic.desktop", src_dir / "owlmic.desktop")
    shutil.copy2(ROOT / "shared" / "assets" / "brand" / "icon.svg", src_dir / "owlmic.svg")

    spec = (
        f"Name:           owlmic\n"
        f"Version:        {version}\n"
        f"Release:        1%{{?dist}}\n"
        f"Summary:        Use your Android phone as a PC microphone, webcam, and speaker\n"
        f"License:        MIT\n"
        f"URL:            https://github.com/diveshpatil9104/owlmic\n"
        f"AutoReqProv:    no\n\n"
        f"%description\n"
        f"Local peer-to-peer continuity microphone, virtual camera, and speaker loopback.\n\n"
        f"%install\n"
        f"install -Dm755 {src_dir}/owlmic %{{buildroot}}/usr/bin/owlmic\n"
        f"install -Dm644 {src_dir}/owlmic.service %{{buildroot}}/usr/lib/systemd/user/owlmic.service\n"
        f"install -Dm644 {src_dir}/owlmic.desktop %{{buildroot}}/usr/share/applications/owlmic.desktop\n"
        f"install -Dm644 {src_dir}/owlmic.svg %{{buildroot}}/usr/share/icons/hicolor/scalable/apps/owlmic.svg\n\n"
        f"%files\n"
        f"/usr/bin/owlmic\n"
        f"/usr/lib/systemd/user/owlmic.service\n"
        f"/usr/share/applications/owlmic.desktop\n"
        f"/usr/share/icons/hicolor/scalable/apps/owlmic.svg\n"
    )
    spec_path = topdir / "SPECS" / "owlmic.spec"
    spec_path.write_text(spec, encoding="utf-8")

    res = subprocess.run(
        ["rpmbuild", "-bb", "--target", "x86_64", "--define", f"_topdir {topdir}", str(spec_path)],
        capture_output=True,
        text=True,
    )
    dest = out_dir / f"Owlmic-v{version}-linux-x86_64.rpm"
    built = list((topdir / "RPMS").rglob("*.rpm"))
    if res.returncode == 0 and built:
        shutil.copy2(built[0], dest)
        shutil.rmtree(topdir, ignore_errors=True)
        return dest
    shutil.rmtree(topdir, ignore_errors=True)
    return None


def _build_linux_appimage(bin_path: Path, version: str, out_dir: Path) -> Path | None:
    """Package an AppImage if `appimagetool` or APPIMAGETOOL is available."""
    tool = os.environ.get("APPIMAGETOOL") or shutil.which("appimagetool")
    if not tool or not Path(tool).exists():
        return None
    appdir = ROOT / "scripts" / "packaging" / "linux" / "Owlmic.AppDir"
    shutil.rmtree(appdir, ignore_errors=True)
    (appdir / "usr/bin").mkdir(parents=True, exist_ok=True)
    (appdir / "usr/share/icons/hicolor/scalable/apps").mkdir(parents=True, exist_ok=True)

    shutil.copy2(bin_path, appdir / "usr/bin/owlmic")
    (appdir / "usr/bin/owlmic").chmod(0o755)
    shutil.copy2(ROOT / "scripts" / "packaging" / "linux" / "owlmic.desktop", appdir / "owlmic.desktop")
    icon = ROOT / "shared" / "assets" / "brand" / "icon.svg"
    shutil.copy2(icon, appdir / "owlmic.svg")
    shutil.copy2(icon, appdir / "usr/share/icons/hicolor/scalable/apps/owlmic.svg")

    apprun = appdir / "AppRun"
    apprun.write_text('#!/bin/sh\nHERE="$(dirname "$(readlink -f "$0")")"\nexec "${HERE}/usr/bin/owlmic" "$@"\n', encoding="utf-8")
    apprun.chmod(0o755)

    dest = out_dir / f"Owlmic-v{version}-linux-x86_64.AppImage"
    env = os.environ.copy()
    env["ARCH"] = "x86_64"
    res = subprocess.run([str(tool), "--appimage-extract-and-run", str(appdir), str(dest)], env=env)
    if res.returncode != 0:
        res = subprocess.run([str(tool), str(appdir), str(dest)], env=env)
    shutil.rmtree(appdir, ignore_errors=True)
    return dest if res.returncode == 0 and dest.exists() else None


def build_linux(version: str, out_dir: Path = RELEASES) -> Path | None:
    """Build Linux packages (.tar.gz universal bundle + .deb / .rpm / .AppImage when tools exist)."""
    print("\n========================================================")
    print("  BUILDING LINUX PACKAGE")
    print("========================================================")
    out_dir.mkdir(parents=True, exist_ok=True)
    folder_name = f"Owlmic-v{version}-linux-x86_64"
    archive_name = f"{folder_name}.tar.gz"
    dest_archive = out_dir / archive_name

    desktop_dir = ROOT / "desktop"
    bin_path = _build_linux_binary(desktop_dir)
    if not bin_path:
        print(f"  [ERROR] Cannot compile Linux `owlmic` binary on host OS ({platform.system()}).")
        print("  No Linux toolchain found (`wsl`, `cross`, or `zig`).")
        if dest_archive.exists() and dest_archive.stat().st_size < 100_000:
            dest_archive.unlink(missing_ok=True)
        return None

    staging_dir = ROOT / "scripts" / "packaging" / "linux" / "staging"
    shutil.rmtree(staging_dir, ignore_errors=True)
    bundle_dir = staging_dir / folder_name
    bundle_dir.mkdir(parents=True, exist_ok=True)

    shutil.copy2(bin_path, bundle_dir / "owlmic")
    for name in ("install.sh", "owlmic.service", "owlmic.desktop", "setup-linux-devices.sh"):
        src = ROOT / "scripts" / "packaging" / "linux" / name
        if src.exists():
            shutil.copy2(src, bundle_dir / name)
    icon = ROOT / "shared" / "assets" / "brand" / "icon.svg"
    if icon.exists():
        shutil.copy2(icon, bundle_dir / "owlmic.svg")
    (bundle_dir / "README.txt").write_text(
        f"Owlmic v{version} (Linux x86_64 static build)\n\n"
        "Quick Install:\n"
        "  ./install.sh --cli       (minimal CLI binary only)\n"
        "  ./install.sh --desktop   (launcher, icon, systemd service)\n\n"
        "Or run directly without installing:\n"
        "  ./owlmic\n",
        encoding="utf-8",
    )

    import tarfile

    exec_names = {"owlmic", "install.sh", "setup-linux-devices.sh"}

    def _set_perms(tarinfo: tarfile.TarInfo) -> tarfile.TarInfo:
        base = Path(tarinfo.name).name
        if tarinfo.isdir():
            tarinfo.mode = 0o755
        else:
            tarinfo.mode = 0o755 if base in exec_names else 0o644
        return tarinfo

    with tarfile.open(dest_archive, "w:gz") as tar:
        tar.add(bundle_dir, arcname=folder_name, filter=_set_perms)

    cli_folder_name = f"{folder_name}-cli"
    cli_archive = out_dir / f"{cli_folder_name}.tar.gz"
    cli_bundle_dir = staging_dir / cli_folder_name
    cli_bundle_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy2(bin_path, cli_bundle_dir / "owlmic")
    for name in ("install.sh", "owlmic.service"):
        src = ROOT / "scripts" / "packaging" / "linux" / name
        if src.exists():
            shutil.copy2(src, cli_bundle_dir / name)
    (cli_bundle_dir / "README.txt").write_text(
        f"Owlmic Lite v{version} (Linux x86_64)\n\n"
        "Install Owlmic Lite:\n"
        "  ./install.sh --lite\n\n"
        "Or run directly:\n"
        "  ./owlmic\n",
        encoding="utf-8",
    )
    with tarfile.open(cli_archive, "w:gz") as tar:
        tar.add(cli_bundle_dir, arcname=cli_folder_name, filter=_set_perms)

    shutil.rmtree(staging_dir, ignore_errors=True)

    size_mb = dest_archive.stat().st_size / (1024 * 1024)
    sha = sha256_file(dest_archive)
    print(f"\n  [SUCCESS] Linux tarball created: {dest_archive}")
    print(f"  Size:    {size_mb:.2f} MB")
    print(f"  SHA-256: {sha}")
    cli_mb = cli_archive.stat().st_size / (1024 * 1024)
    print(f"  [SUCCESS] Linux CLI tarball created: {cli_archive} ({cli_mb:.2f} MB)")

    for label, builder in (
        (".deb", _build_linux_deb),
        (".rpm", _build_linux_rpm),
        (".AppImage", _build_linux_appimage),
    ):
        if pkg := builder(bin_path, version, out_dir):
            print(f"  [SUCCESS] Linux {label} created: {pkg} ({pkg.stat().st_size / (1024 * 1024):.2f} MB)")

    return dest_archive


# =============================================================================
# COMPOSITE SUITES & RELEASE BUNDLE
# =============================================================================

def generate_checksums(directory: Path = RELEASES) -> Path | None:
    """Generate SHA256SUMS.txt inside `releases/others/` for all built release artifacts."""
    directory.mkdir(parents=True, exist_ok=True)
    others_dir = directory / "others"
    others_dir.mkdir(parents=True, exist_ok=True)
    valid_exts = {".exe", ".apk", ".dll", ".tar.gz", ".zip", ".deb", ".rpm", ".AppImage"}
    artifacts = []
    for scan_dir in (directory, others_dir):
        if not scan_dir.exists():
            continue
        for f in scan_dir.iterdir():
            if f.is_file() and (f.suffix in valid_exts or f.name.endswith(".tar.gz")) and f.name != "SHA256SUMS.txt":
                rel = f.relative_to(directory).as_posix()
                sha = sha256_file(f)
                artifacts.append((sha, rel, f.stat().st_size / (1024 * 1024)))

    if not artifacts:
        print(f"  [INFO] No release artifacts found in {directory.relative_to(ROOT)}.")
        return None

    manifest = others_dir / "SHA256SUMS.txt"
    lines = [f"{sha}  {rel}" for sha, rel, _ in sorted(artifacts, key=lambda x: x[1])]
    manifest.write_text("\n".join(lines) + "\n", encoding="utf-8")

    print("\n========================================================")
    print(f"  SHA-256 MANIFEST: {manifest.relative_to(ROOT)}")
    print("========================================================")
    for sha, rel, size_mb in sorted(artifacts, key=lambda x: x[1]):
        print(f"  {sha}  {rel:<46} ({size_mb:.2f} MB)")
    print(f"\n  [OK] Saved manifest to: {manifest}")
    return manifest


def build_release(version: str) -> bool:
    """Build everything directly into releases/ (primary) and releases/others/ (supporting)."""
    print("\n########################################################")
    print(f"   STARTING FULL RELEASE BUILD (v{version})")
    print("   Output Destination: releases/")
    print("########################################################")
    ensure_dirs()
    ok = True

    # 1. Android Client Release APK
    apk = build_android(version, out_dir=RELEASES)
    ok = (apk is not None) and ok

    # 2. Windows Installer & Standalone Executable
    win_files = build_windows(version, out_dir=RELEASES, mode="all")
    ok = (len(win_files) > 0) and ok

    # 3. Linux Package
    linux_pkg = build_linux(version, out_dir=RELEASES)
    ok = (linux_pkg is not None) and ok

    # 4. Generate SHA256SUMS.txt inside releases/others/
    generate_checksums(directory=RELEASES)

    print("\n========================================================")
    print("  [COMPLETE] RELEASE BUNDLE READY IN releases/")
    print("========================================================")
    for f in sorted(RELEASES.iterdir()):
        if f.is_file():
            print(f"    - {f.name:<40} ({f.stat().st_size / (1024 * 1024):.2f} MB)")
    if RELEASES_OTHERS.exists():
        print("  Supporting artifacts (releases/others/):")
        for f in sorted(RELEASES_OTHERS.iterdir()):
            if f.is_file():
                print(f"    - others/{f.name:<33} ({f.stat().st_size / (1024 * 1024):.2f} MB)")
    return ok


def build_all(version: str) -> bool:
    """Build all platform targets directly into releases/."""
    return build_release(version)


def build_pc(version: str) -> bool:
    """Build PC Desktop targets only (Windows + Linux) directly into releases/."""
    ensure_dirs()
    ok = True
    ok = (len(build_windows(version, out_dir=RELEASES, mode="all")) > 0) and ok
    ok = (build_linux(version, out_dir=RELEASES) is not None) and ok
    generate_checksums(directory=RELEASES)
    return ok


def clean_releases():
    """Wipe build outputs in releases/ for a fresh clean state."""
    print("  Cleaning releases/ directory ...")
    if RELEASES.exists():
        for item in RELEASES.iterdir():
            if item.is_file():
                item.unlink(missing_ok=True)
            elif item.is_dir():
                shutil.rmtree(item, ignore_errors=True)
    ensure_dirs()
    print("  [OK] releases/ cleaned.")


def verify_repository() -> bool:
    """Run repository invariant checker."""
    print("\n========================================================")
    print("  RUNNING REPOSITORY INVARIANTS CHECK")
    print("========================================================")
    res = subprocess.run([sys.executable, str(ROOT / "scripts" / "core" / "verify-repo-invariants.py")], cwd=ROOT)
    return res.returncode == 0


# =============================================================================
# INTERACTIVE MENU & CLI
# =============================================================================

def dependencies_menu():
    """Interactive management for packaging dependencies."""
    while True:
        print("""
----------------------------------------------------------------------
             WINDOWS PACKAGING DEPENDENCIES MANAGER
----------------------------------------------------------------------
  [1] Audit Dependencies  -> Check local files, hashes, and URLs
  [2] Prefetch to Local   -> Download and verify all dependencies to local folders
  [3] Update Remote Link  -> Update URL and checksum in dependencies.json
  [0] Return to Main Menu
----------------------------------------------------------------------""")
        try:
            choice = input("Select an option [0-3]: ").strip()
        except (KeyboardInterrupt, EOFError):
            break

        if choice == "1":
            check_dependencies()
        elif choice == "2":
            ensure_windows_prerequisites(force_refresh=True)
        elif choice == "3":
            comp = input("Dependency identifier (vbcable or softcam): ").strip()
            url = input("New download URL: ").strip()
            h = input("Expected SHA-256 (press Enter to auto-calculate): ").strip() or None
            v = input("Version string (optional, press Enter to keep): ").strip() or None
            if comp and url:
                update_dependency_link(comp, url, h, v)
        elif choice == "0":
            break


def interactive_menu():
    """Clean, focused release management console."""
    version = get_version()
    ensure_dirs()
    host_os = platform.system()

    while True:
        menu = f"""
======================================================================
                     OWLMIC RELEASE BUILDER (v{version})
======================================================================
  Host Platform: {host_os} ({platform.machine()})

  [1] Release Build      -> Full Release Bundle (releases/ + releases/others/)
  [2] Build All          -> All Platforms (releases/ + releases/others/)
  [3] Desktop Build      -> Windows + Linux Only (releases/)
  [4] Android Client Only-> APK -> releases/Owlmic-v{version}.apk
  [5] Windows Build Only -> Installer -> releases/, Portable/DLLs -> releases/others/
  [6] Linux Build Only   -> Portable Archive -> releases/

  --- Dependency & Packaging Maintenance ---
  [7] Manage Dependencies-> Audit, prefetch, or update VB-CABLE and softcam
  [8] Verify Invariants  -> Check repo casing, binary ban, and JSON schemas
  [9] Clean releases/    -> Reset all build outputs

  [0] Exit
----------------------------------------------------------------------
"""
        print(menu)
        try:
            choice = input("Select an option [0-9]: ").strip()
        except (KeyboardInterrupt, EOFError):
            print("\nExiting.")
            sys.exit(0)

        if choice == "1":
            build_release(version)
        elif choice == "2":
            build_all(version)
        elif choice == "3":
            build_pc(version)
        elif choice == "4":
            if build_android(version, out_dir=RELEASES):
                generate_checksums(directory=RELEASES)
        elif choice == "5":
            if build_windows(version, out_dir=RELEASES, mode="all"):
                generate_checksums(directory=RELEASES)
        elif choice == "6":
            if build_linux(version, out_dir=RELEASES):
                generate_checksums(directory=RELEASES)
        elif choice == "7":
            dependencies_menu()
        elif choice == "8":
            verify_repository()
        elif choice == "9":
            clean_releases()
        elif choice == "0":
            print("Exiting.")
            sys.exit(0)
        else:
            print("Invalid selection, please try again.")


def main():
    parser = argparse.ArgumentParser(description="Owlmic release packaging tool")
    parser.add_argument(
        "--target",
        choices=["release", "all", "desktop", "pc", "android", "windows", "linux"],
        help="Target suite to build non-interactively",
    )
    parser.add_argument("--clean", action="store_true", help="Clean releases/ directory")
    parser.add_argument("--verify", action="store_true", help="Run repo invariants check")
    parser.add_argument("--check-deps", action="store_true", help="Audit local packaging dependencies, hashes and URLs")
    parser.add_argument("--fetch-deps", action="store_true", help="Download/refresh all dependencies into local folders")
    parser.add_argument("--update-dep", metavar="NAME", help="Update dependency link (vbcable or softcam)")
    parser.add_argument("--url", metavar="URL", help="New download URL for --update-dep")
    parser.add_argument("--sha256", metavar="HASH", help="Expected SHA-256 for --update-dep (optional)")
    parser.add_argument("--dep-version", metavar="VER", help="Version string for --update-dep (optional)")
    args = parser.parse_args()

    version = get_version()
    ensure_dirs()

    if args.clean:
        clean_releases()

    if args.verify:
        if not verify_repository():
            sys.exit(1)

    if args.check_deps:
        ok = check_dependencies()
        sys.exit(0 if ok else 1)

    if args.fetch_deps:
        ok = ensure_windows_prerequisites(force_refresh=True)
        sys.exit(0 if ok else 1)

    if args.update_dep:
        if not args.url:
            print("  [ERROR] --url is required when using --update-dep.")
            sys.exit(1)
        ok = update_dependency_link(args.update_dep, args.url, args.sha256, args.dep_version)
        sys.exit(0 if ok else 1)

    if args.target:
        ok = True
        if args.target == "release":
            ok = build_release(version)
        elif args.target == "all":
            ok = build_all(version)
        elif args.target in ("desktop", "pc"):
            ok = build_pc(version)
        elif args.target == "android":
            ok = (build_android(version, out_dir=RELEASES) is not None)
            if ok:
                generate_checksums(directory=RELEASES)
        elif args.target == "windows":
            ok = (len(build_windows(version, out_dir=RELEASES, mode="all")) > 0)
            if ok:
                generate_checksums(directory=RELEASES)
        elif args.target == "linux":
            ok = (build_linux(version, out_dir=RELEASES) is not None)
            if ok:
                generate_checksums(directory=RELEASES)
        sys.exit(0 if ok else 1)
    elif not (args.clean or args.verify):
        interactive_menu()


if __name__ == "__main__":
    main()
