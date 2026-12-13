"""Standalone desktop window launcher for CALIBRE // 730."""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path

from .icon_gen import generate_icons
from .server import ASSETS_DIR, start_server
from .steam_discovery import APP_DATA_DIR


def _find_app_browser() -> tuple[str, str] | None:
    """Locate Edge or Chrome executable for standalone --app desktop window mode."""
    if sys.platform == "win32":
        candidates = [
            ("edge", Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")),
            ("edge", Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe")),
            ("chrome", Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")),
            ("chrome", Path(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe")),
            ("chrome", Path(os.environ.get("LOCALAPPDATA", "")) / r"Google\Chrome\Application\chrome.exe"),
        ]
        for kind, path in candidates:
            if path.exists():
                return kind, str(path)
    else:
        for exe in ("google-chrome", "chromium", "chromium-browser", "microsoft-edge"):
            found = shutil.which(exe)
            if found:
                return "chrome", found
    return None


def main() -> int:
    parser = argparse.ArgumentParser(description="CALIBRE // 730 — CS:GO Config Instrument")
    parser.add_argument("--port", type=int, default=0, help="Port to bind (0 = ephemeral)")
    parser.add_argument("--server-only", action="store_true", help="Run HTTP backend without launching window")
    args = parser.parse_args()

    ico_path = ASSETS_DIR / "calibre.ico"
    if not ico_path.exists():
        try:
            generate_icons(ASSETS_DIR)
        except Exception:
            pass

    auto_shutdown = not args.server_only
    httpd, bound_port, runtime = start_server(
        host="127.0.0.1",
        port=args.port,
        auto_shutdown=auto_shutdown,
    )
    url = f"http://127.0.0.1:{bound_port}/"

    if args.server_only:
        print(f"CALIBRE // 730 running at {url}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
        return 0

    server_thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    server_thread.start()

    browser = _find_app_browser()
    profile_dir = APP_DATA_DIR / "window_profile"
    profile_dir.mkdir(parents=True, exist_ok=True)

    proc: subprocess.Popen[bytes] | None = None
    if browser:
        _, exe_path = browser
        cmd = [
            exe_path,
            f"--app={url}",
            f"--user-data-dir={profile_dir}",
            "--window-size=1460,920",
            "--no-first-run",
            "--no-default-browser-check",
            "--proxy-bypass-list=127.0.0.1;localhost",
            "--disable-features=TranslateUI",
        ]
        proc = subprocess.Popen(cmd)
    else:
        webbrowser.open(url)

    try:
        while not runtime.stop_event.is_set():
            if proc is not None and proc.poll() is not None:
                # App window exited; give watchdog short grace if second window opened, else stop
                time.sleep(1.0)
                if runtime.active_clients == 0:
                    runtime.request_shutdown()
                    break
            time.sleep(0.5)
    except KeyboardInterrupt:
        runtime.request_shutdown()

    httpd.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
