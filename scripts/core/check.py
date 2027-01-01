#!/usr/bin/env python3
"""Owlmic Unified Pre-Flight Verification Runner.

Runs repository invariant validation, Rust workspace checks (fmt, clippy, test),
and Android client tests across all supported developer platforms with compact,
legible, high-signal output.
"""

import argparse
import os
import platform
import re
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent

# Enable ANSI virtual terminal processing on Windows if supported
if sys.platform == "win32":
    try:
        os.system("")
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

# Check if color is disabled via standard NO_COLOR environment variable
if os.environ.get("NO_COLOR"):
    GREEN = CYAN = YELLOW = RED = BOLD = DIM = RESET = ""
else:
    GREEN = "\033[92m"
    CYAN = "\033[96m"
    YELLOW = "\033[93m"
    RED = "\033[91m"
    BOLD = "\033[1m"
    DIM = "\033[2m"
    RESET = "\033[0m"


def print_banner(title: str = "Owlmic Pre-Flight Verification"):
    print(f"\n{CYAN}{BOLD}🦅 {title}{RESET}")
    print(f"{DIM}────────────────────────────────────────────────────────────{RESET}")


def format_row(label: str, status: str, detail: str = "", indent: int = 1, width: int = 44) -> str:
    prefix = " " * indent + label + " "
    dots_len = max(2, width - len(prefix))
    dots = f"{DIM}{'.' * dots_len}{RESET}"
    if status == "OK":
        badge = f"{GREEN}{BOLD}[ OK ]{RESET}"
    elif status == "FAIL":
        badge = f"{RED}{BOLD}[ FAIL ]{RESET}"
    elif status == "SKIP":
        badge = f"{YELLOW}{BOLD}[ SKIP ]{RESET}"
    elif status == "WARN":
        badge = f"{YELLOW}{BOLD}[ WARN ]{RESET}"
    elif status == "FIXED":
        badge = f"{GREEN}{BOLD}[ FIXED ]{RESET}"
    else:
        badge = f"[{status}]"

    det = f" {DIM}{detail}{RESET}" if detail else ""
    return f"{prefix}{dots} {badge}{det}"


def print_row(label: str, status: str, detail: str = "", indent: int = 1, width: int = 44):
    print(format_row(label, status, detail, indent, width), flush=True)


def print_error_box(title: str, content: str):
    print(f"\n{RED}{BOLD}❌ {title}{RESET}")
    print(f"{DIM}------------------------------------------------------------{RESET}")
    clean_content = content.strip() if content else ""
    if clean_content:
        print(clean_content)
    else:
        print("(No failure output recorded)")
    print(f"{DIM}------------------------------------------------------------{RESET}\n")


ZERO_SHA = "0" * 40
RUST_PREFIXES = ("desktop/", "shared/design/", "shared/protocol/")
ANDROID_PREFIXES = ("android/", "shared/design/", "shared/protocol/")
FAST_TIMEOUT = 30
RUST_TIMEOUT = 180
ANDROID_TIMEOUT = 300


def _run_step(cmd, cwd, verbose: bool = False, timeout: int = RUST_TIMEOUT, env=None, shell: bool = False):
    if verbose:
        print(f"  -> {' '.join(cmd)}", flush=True)
    try:
        res = subprocess.run(
            cmd,
            cwd=cwd,
            stdin=subprocess.DEVNULL,
            capture_output=not verbose,
            text=True,
            timeout=timeout,
            env=env,
            shell=shell,
        )
        return res.returncode, res.stdout or "", res.stderr or "", False
    except subprocess.TimeoutExpired as exc:
        out = exc.stdout.decode("utf-8", errors="replace") if isinstance(exc.stdout, bytes) else (exc.stdout or "")
        err = exc.stderr.decode("utf-8", errors="replace") if isinstance(exc.stderr, bytes) else (exc.stderr or "")
        return -1, out, err, True


def _run_git(*args: str):
    try:
        return subprocess.run(
            ["git", *args],
            cwd=ROOT,
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            timeout=15,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None


def read_pre_push_changed_files():
    if sys.stdin.isatty():
        return None
    raw = sys.stdin.read()
    lines = [line.strip() for line in raw.splitlines() if line.strip()]
    if not lines:
        return None

    changed: set[str] = set()
    for line in lines:
        parts = line.split()
        if len(parts) != 4:
            return None
        _local_ref, local_sha, _remote_ref, remote_sha = parts
        if local_sha == ZERO_SHA:
            continue

        if remote_sha != ZERO_SHA:
            exists = _run_git("cat-file", "-e", f"{remote_sha}^{{commit}}")
            if not exists or exists.returncode != 0:
                return None
            base_sha = remote_sha
        else:
            base_sha = None
            for ref in ("upstream/main", "origin/main", "main"):
                mb = _run_git("merge-base", ref, local_sha)
                if mb and mb.returncode == 0 and mb.stdout.strip():
                    base_sha = mb.stdout.strip()
                    break
            if not base_sha:
                return None

        diff = _run_git("diff", "--name-only", f"{base_sha}..{local_sha}")
        if not diff or diff.returncode != 0:
            return None
        for path in diff.stdout.splitlines():
            p = path.strip().replace("\\", "/")
            if p:
                changed.add(p)

    return changed


def select_checks(changed_files):
    if changed_files is None:
        return True, True
    run_rust = any(p.startswith(RUST_PREFIXES) for p in changed_files)
    run_android = any(p.startswith(ANDROID_PREFIXES) for p in changed_files)
    return run_rust, run_android


def _fail_step(label: str, title: str, content: str, indent: int, timed_out: bool = False, timeout: int = 0) -> bool:
    detail = f"(timed out after {timeout}s)" if timed_out else ""
    print_row(label, "FAIL", detail, indent=indent)
    err_title = f"{title} (timed out after {timeout}s)" if timed_out else title
    print_error_box(err_title, content)
    return False


def check_invariants(verbose: bool = False) -> bool:
    verifier = ROOT / "scripts" / "core" / "verify-repo-invariants.py"
    if not verifier.exists():
        print_row("[1/3] Repository Invariants", "FAIL", "script not found", indent=1)
        print_error_box("Invariant Verifier Missing", f"Could not find: {verifier}")
        return False

    code, out, err, timed_out = _run_step(
        [sys.executable, str(verifier)], cwd=ROOT, verbose=verbose, timeout=FAST_TIMEOUT
    )
    if timed_out:
        return _fail_step("[1/3] Repository Invariants", "Repo Invariant Check FAILED", out + "\n" + err, 1, True, FAST_TIMEOUT)
    if code != 0:
        if verbose:
            return False
        return _fail_step("[1/3] Repository Invariants", "Repo Invariant Check FAILED", out + "\n" + err, 1)

    if not verbose:
        print_row("[1/3] Repository Invariants", "OK", "(casing, binary ban, tokio, JSON, versions)", indent=1)
    return True


def check_rust(fix: bool = False, verbose: bool = False, timeout: int = RUST_TIMEOUT) -> bool:
    print(" [2/3] Rust Workspace (desktop/)", flush=True)
    desktop_dir = ROOT / "desktop"
    if not desktop_dir.exists():
        print_row("• Workspace Check", "SKIP", "desktop/ directory not found", indent=7)
        return True

    fmt_cmd = ["cargo", "fmt", "--all"] if fix else ["cargo", "fmt", "--all", "--check"]
    fmt_title = "cargo fmt --all failed" if fix else "Rust formatting check failed. Run 'python scripts/menu.py check --fix' to format."
    code, out, err, timed_out = _run_step(fmt_cmd, cwd=desktop_dir, verbose=verbose, timeout=FAST_TIMEOUT)
    if timed_out:
        return _fail_step("• Formatting (cargo fmt)", fmt_title, err or out, 7, True, FAST_TIMEOUT)
    if code != 0:
        return False if verbose else _fail_step("• Formatting (cargo fmt)", fmt_title, err or out, 7)
    if fix:
        print_row("• Formatting (cargo fmt)", "FIXED", "(auto-formatted)", indent=7)
    elif not verbose:
        print_row("• Formatting (cargo fmt)", "OK", "", indent=7)

    clippy_cmd = ["cargo", "clippy", "--workspace", "--all-targets", "--", "-D", "warnings"]
    code, out, err, timed_out = _run_step(clippy_cmd, cwd=desktop_dir, verbose=verbose, timeout=timeout)
    if timed_out:
        return _fail_step("• Linter (cargo clippy)", "Cargo Clippy Lints Failed", err or out, 7, True, timeout)
    if code != 0:
        return False if verbose else _fail_step("• Linter (cargo clippy)", "Cargo Clippy Lints Failed", err or out, 7)
    if not verbose:
        print_row("• Linter (cargo clippy)", "OK", "(workspace clean)", indent=7)

    code, out, err, timed_out = _run_step(["cargo", "test", "--workspace"], cwd=desktop_dir, verbose=verbose, timeout=timeout)
    if timed_out:
        return _fail_step("• Tests (cargo test)", "Cargo Tests Failed", err or out, 7, True, timeout)
    if code != 0:
        if verbose:
            return False
        fail_out = out if "FAILED" in out else (err + "\n" + out)
        return _fail_step("• Tests (cargo test)", "Cargo Tests Failed", fail_out, 7)
    if verbose:
        return True

    results = re.findall(r"test result:\s*(\w+)\.\s*(\d+)\s+passed;\s*(\d+)\s+failed;\s*(\d+)\s+ignored", out)
    total_passed = sum(int(r[1]) for r in results)
    total_ignored = sum(int(r[3]) for r in results)
    suites = sum(1 for r in results if int(r[1]) + int(r[2]) + int(r[3]) > 0)

    detail = f"({total_passed} passed"
    if total_ignored > 0:
        detail += f", {total_ignored} ignored"
    if suites > 0:
        detail += f" across {suites} test suites"
    detail += ")"

    print_row("• Tests (cargo test)", "OK", detail, indent=7)
    return True


def check_android(verbose: bool = False, timeout: int = ANDROID_TIMEOUT) -> bool:
    print(" [3/3] Android Client (android/)", flush=True)
    android_dir = ROOT / "android"
    if not android_dir.exists():
        print_row("• Unit Tests & Lint", "SKIP", "android/ directory not found", indent=7)
        return True

    is_windows = platform.system() == "Windows"
    gradlew_name = "gradlew.bat" if is_windows else "gradlew"
    gradlew = android_dir / gradlew_name

    if not gradlew.exists():
        print_row("• Unit Tests & Lint", "SKIP", f"{gradlew_name} not found", indent=7)
        return True

    cmd = [str(gradlew), "--console=plain", "testDebugUnitTest", "lintDebug"]
    code, out, err, timed_out = _run_step(cmd, cwd=android_dir, verbose=verbose, timeout=timeout, shell=is_windows)
    if timed_out:
        return _fail_step("• Unit Tests & Lint (Debug)", "Android Tests / Lint Failed", out + "\n" + err, 7, True, timeout)
    if code != 0:
        return False if verbose else _fail_step("• Unit Tests & Lint (Debug)", "Android Tests / Lint Failed", out + "\n" + err, 7)
    if verbose:
        return True

    m_build = re.search(r"BUILD SUCCESSFUL in ([^\n\r]+)", out)
    m_tasks = re.search(r"(\d+)\s+actionable tasks", out)
    build_time = m_build.group(1).strip() if m_build else ""
    task_count = m_tasks.group(1).strip() if m_tasks else ""

    parts = []
    if task_count:
        parts.append(f"{task_count} tasks verified")
    else:
        parts.append("build successful")
    if build_time:
        parts.append(build_time)
    detail = f"({', '.join(parts)})"

    print_row("• Unit Tests & Lint (Debug)", "OK", detail, indent=7)
    return True


def main():
    start_time = time.time()
    parser = argparse.ArgumentParser(description="Owlmic Master Pre-Flight Checker")
    parser.add_argument("--skip-invariants", action="store_true", help="Skip repository invariant checks")
    parser.add_argument("--skip-rust", action="store_true", help="Skip Rust checks")
    parser.add_argument("--skip-android", action="store_true", help="Skip Android checks")
    parser.add_argument("--fix", action="store_true", help="Automatically format code where possible")
    parser.add_argument("--pre-push", action="store_true", help="Called from git pre-push hook")
    parser.add_argument("--timeout", type=int, default=None, help="Override heavy-step timeout in seconds")
    parser.add_argument("-v", "--verbose", action="store_true", help="Display verbose tool output")
    parser.add_argument("git_args", nargs="*", help="Git hook arguments (e.g. remote name and url)")
    args = parser.parse_args()

    is_pre_push = args.pre_push or os.environ.get("OWLMIC_PRE_PUSH") == "1"
    banner_title = "Owlmic Pre-Push Verification" if is_pre_push else "Owlmic Pre-Flight Verification"
    print_banner(banner_title)

    changed_files = read_pre_push_changed_files() if args.pre_push else None
    run_rust, run_android = select_checks(changed_files)
    rust_timeout = args.timeout if args.timeout is not None else RUST_TIMEOUT
    android_timeout = args.timeout if args.timeout is not None else ANDROID_TIMEOUT

    has_skips = False

    # Step 1: Invariants
    if not args.skip_invariants:
        if not check_invariants(verbose=args.verbose):
            sys.exit(1)
    else:
        has_skips = True
        print_row("[1/3] Repository Invariants", "SKIP", "(skipped by flag)", indent=1)

    # Step 2: Rust
    if args.skip_rust:
        has_skips = True
        print(" [2/3] Rust Workspace (desktop/)", flush=True)
        print_row("• Workspace Checks", "SKIP", "(skipped by flag)", indent=7)
    elif not run_rust:
        has_skips = True
        print(" [2/3] Rust Workspace (desktop/)", flush=True)
        print_row("• Workspace Checks", "SKIP", "(no desktop/ or shared/ changes)", indent=7)
    else:
        if not check_rust(fix=args.fix, verbose=args.verbose, timeout=rust_timeout):
            sys.exit(1)

    # Step 3: Android
    if args.skip_android:
        has_skips = True
        print(" [3/3] Android Client (android/)", flush=True)
        print_row("• Unit Tests & Lint", "SKIP", "(skipped by flag)", indent=7)
    elif not run_android:
        has_skips = True
        print(" [3/3] Android Client (android/)", flush=True)
        print_row("• Unit Tests & Lint", "SKIP", "(no android/ or shared/ changes)", indent=7)
    else:
        if not check_android(verbose=args.verbose, timeout=android_timeout):
            sys.exit(1)

    elapsed = time.time() - start_time
    print(f"{DIM}────────────────────────────────────────────────────────────{RESET}")
    if has_skips:
        print(f"{GREEN}{BOLD}✨ Owlmic verification completed with skips.{RESET} {DIM}(Total: {elapsed:.1f}s){RESET}\n")
    else:
        print(f"{GREEN}{BOLD}✨ All Owlmic checks passed!{RESET} {DIM}(Total: {elapsed:.1f}s){RESET}\n")


if __name__ == "__main__":
    main()
