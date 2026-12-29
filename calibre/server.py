"""Local HTTP + JSON API + static frontend server for CALIBRE // 730."""

from __future__ import annotations

import base64
import json
import mimetypes
import os
import subprocess
import sys
import threading
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from . import __version__
from .cfg_parser import compare_configs, compute_diff, parse_cfg, serialize_cfg
from .cvar_catalog import (
    CVAR_CATALOG,
    LAUNCH_FLAGS_CATALOG,
    PRO_PRESETS,
    RECIPE_TEMPLATES,
    SECTION_LABELS,
    SECTION_ORDER,
)
from .netcon import DEFAULT_NETCON_PORT, send_commands, test_connection
from .sharecode import decode_sharecode, encode_sharecode
from .steam_discovery import (
    APP_DATA_DIR,
    atomic_write_cfg,
    discover_csgo_environment,
    list_backups,
    load_preferences,
    save_preferences,
)
from .video_txt import (
    VIDEO_CATALOG,
    VIDEO_PRESETS,
    default_video_values,
    diff_video_txt,
    parse_video_txt,
    serialize_video_txt,
)

UI_DIR = Path(__file__).resolve().parent.parent / "ui"
ASSETS_DIR = Path(__file__).resolve().parent.parent / "assets"


class ServerRuntime:
    """Tracks active client connections for graceful auto-exit when window closes."""

    def __init__(self, auto_shutdown: bool = False) -> None:
        self.auto_shutdown = auto_shutdown
        self.last_ping = time.monotonic()
        self.active_clients = 0
        self.had_client = False
        self.lock = threading.Lock()
        self.stop_event = threading.Event()
        self.httpd: ThreadingHTTPServer | None = None

    def mark_client_connect(self) -> None:
        with self.lock:
            self.active_clients += 1
            self.had_client = True
            self.last_ping = time.monotonic()

    def mark_client_disconnect(self) -> None:
        with self.lock:
            self.active_clients = max(0, self.active_clients - 1)
            self.last_ping = time.monotonic()

    def touch(self) -> None:
        with self.lock:
            self.last_ping = time.monotonic()

    def request_shutdown(self) -> None:
        self.stop_event.set()
        if self.httpd:
            threading.Thread(target=self.httpd.shutdown, daemon=True).start()


def _native_file_dialog(mode: str, initial_dir: str = "", default_name: str = "autoexec.cfg") -> str | None:
    """Open native Windows Explorer file/folder picker via Tkinter."""
    import tkinter as tk
    from tkinter import filedialog

    root = tk.Tk()
    root.withdraw()
    try:
        root.wm_attributes("-topmost", True)
    except Exception:
        pass

    start_dir = initial_dir if initial_dir and Path(initial_dir).exists() else str(Path.home())
    result: str | None = None
    try:
        if mode == "open":
            result = filedialog.askopenfilename(
                parent=root,
                title="CALIBRE // 730 — Open CS:GO Config",
                initialdir=start_dir,
                filetypes=[("CS:GO Config (*.cfg)", "*.cfg"), ("All Files", "*.*")],
            )
        elif mode == "save_as":
            result = filedialog.asksaveasfilename(
                parent=root,
                title="CALIBRE // 730 — Save Config As",
                initialdir=start_dir,
                initialfile=default_name,
                defaultextension=".cfg",
                filetypes=[("CS:GO Config (*.cfg)", "*.cfg"), ("All Files", "*.*")],
            )
        elif mode == "save_png":
            result = filedialog.asksaveasfilename(
                parent=root,
                title="CALIBRE // 730 — Export Profile Card PNG",
                initialdir=start_dir,
                initialfile=default_name or "calibre730_profile.png",
                defaultextension=".png",
                filetypes=[("PNG Image (*.png)", "*.png")],
            )
        elif mode == "folder":
            result = filedialog.askdirectory(
                parent=root,
                title="CALIBRE // 730 — Select CFG Folder",
                initialdir=start_dir,
            )
    finally:
        root.destroy()

    return result or None


def _default_starter_cfg() -> str:
    """Return initial default autoexec.cfg text when no Steam file is opened yet."""
    default_recipe = RECIPE_TEMPLATES[0]
    return serialize_cfg(
        {
            "cvars": default_recipe["cvars"],
            "binds": default_recipe["binds"],
            "aliases": default_recipe["aliases"],
            "custom_lines": [],
            "has_host_writeconfig": True,
        },
        mode="organized",
        ensure_host_writeconfig=True,
    )


def make_handler(runtime: ServerRuntime):
    """Create HTTP handler bound to runtime lifecycle."""

    class CalibreHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def handle(self) -> None:
            try:
                super().handle()
            except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
                pass

        def log_message(self, fmt: str, *args: Any) -> None:  # noqa: A002
            return

        def _send_json(self, payload: Any, status: int = HTTPStatus.OK) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def _read_json(self) -> dict[str, Any]:
            length = int(self.headers.get("Content-Length", "0") or "0")
            if length <= 0:
                return {}
            raw = self.rfile.read(length)
            return json.loads(raw.decode("utf-8"))

        def do_GET(self) -> None:  # noqa: N802
            runtime.touch()
            parsed_url = urlparse(self.path)
            path = parsed_url.path

            if path == "/api/health":
                self._send_json({"ok": True, "version": __version__})
                return

            if path == "/api/events":
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Connection", "keep-alive")
                self.end_headers()
                runtime.mark_client_connect()
                try:
                    self.wfile.write(b"event: ready\ndata: {}\n\n")
                    self.wfile.flush()
                    while not runtime.stop_event.is_set():
                        time.sleep(2.0)
                        self.wfile.write(b": ping\n\n")
                        self.wfile.flush()
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
                    pass
                finally:
                    runtime.mark_client_disconnect()
                return

            if path == "/api/bootstrap":
                env = discover_csgo_environment()
                # Pick first existing autoexec.cfg or config.cfg if available
                initial_path = str(APP_DATA_DIR / "configs" / "autoexec.cfg")
                initial_raw = ""
                is_virtual = True

                candidates: list[Path] = []
                for acc in env.get("accounts", []):
                    for f in acc.get("files", []):
                        if f["name"].lower() in ("autoexec.cfg", "config.cfg"):
                            candidates.append(Path(f["path"]))
                for gd in env.get("game_cfg_dirs", []):
                    for f in gd.get("files", []):
                        if f["name"].lower() == "autoexec.cfg":
                            candidates.append(Path(f["path"]))
                for lf in env.get("local_files", []):
                    candidates.append(Path(lf["path"]))

                # Prefer autoexec.cfg if found
                candidates.sort(key=lambda p: (0 if p.name.lower() == "autoexec.cfg" else 1))
                for cand in candidates:
                    if cand.exists():
                        initial_path = str(cand)
                        initial_raw = cand.read_text(encoding="utf-8", errors="replace")
                        is_virtual = False
                        break

                if not initial_raw:
                    initial_raw = _default_starter_cfg()

                parsed = parse_cfg(initial_raw)

                # Discover initial video.txt from active Steam account or local workspace
                video_path = str(env.get("local_video_txt") or (APP_DATA_DIR / "configs" / "video.txt"))
                video_exists = False
                for acc in env.get("accounts", []):
                    vp = Path(str(acc.get("video_txt_path", "")))
                    if acc.get("most_recent") and acc.get("video_txt_exists"):
                        video_path = str(vp)
                        video_exists = True
                        break
                    if not video_exists and acc.get("video_txt_exists"):
                        video_path = str(vp)
                        video_exists = True
                if video_exists and Path(video_path).exists():
                    video_raw = Path(video_path).read_text(encoding="utf-8", errors="replace")
                    video_vals = parse_video_txt(video_raw)
                elif Path(video_path).exists():
                    video_exists = True
                    video_raw = Path(video_path).read_text(encoding="utf-8", errors="replace")
                    video_vals = parse_video_txt(video_raw)
                else:
                    video_vals = default_video_values()
                    video_raw = serialize_video_txt(video_vals)

                prefs = load_preferences()
                self._send_json({
                    "version": __version__,
                    "sections": [
                        {"id": sec, "label": SECTION_LABELS[sec]} for sec in SECTION_ORDER
                    ],
                    "catalog": CVAR_CATALOG,
                    "pro_presets": PRO_PRESETS,
                    "recipes": RECIPE_TEMPLATES,
                    "launch_flags": LAUNCH_FLAGS_CATALOG,
                    "video_catalog": VIDEO_CATALOG,
                    "video_presets": VIDEO_PRESETS,
                    "preferences": prefs,
                    "environment": env,
                    "backups": list_backups(),
                    "active_file": {
                        "path": initial_path,
                        "name": Path(initial_path).name,
                        "is_virtual": is_virtual,
                        "raw_text": initial_raw,
                        "parsed": parsed.to_dict(),
                    },
                    "video_file": {
                        "path": video_path,
                        "exists": video_exists,
                        "raw_text": video_raw,
                        "values": video_vals,
                    },
                })
                return

            if path == "/api/preferences":
                self._send_json({"preferences": load_preferences()})
                return

            if path == "/api/discover":
                self._send_json(discover_csgo_environment())
                return

            if path == "/api/backups":
                self._send_json({"backups": list_backups()})
                return

            # Static UI & assets
            if path == "/" or path == "":
                target = UI_DIR / "index.html"
            elif path.startswith("/assets/"):
                rel = path[len("/assets/"):].lstrip("/")
                target = (ASSETS_DIR / rel).resolve()
                if not str(target).startswith(str(ASSETS_DIR.resolve())):
                    self.send_error(HTTPStatus.FORBIDDEN)
                    return
            else:
                rel = path.lstrip("/")
                target = (UI_DIR / rel).resolve()
                if not str(target).startswith(str(UI_DIR.resolve())):
                    self.send_error(HTTPStatus.FORBIDDEN)
                    return

            if not target.exists() or not target.is_file():
                self.send_error(HTTPStatus.NOT_FOUND)
                return

            ctype, _ = mimetypes.guess_type(str(target))
            if target.suffix == ".js":
                ctype = "application/javascript; charset=utf-8"
            elif target.suffix == ".css":
                ctype = "text/css; charset=utf-8"
            elif target.suffix == ".html":
                ctype = "text/html; charset=utf-8"
            elif target.suffix == ".svg":
                ctype = "image/svg+xml"
            elif target.suffix == ".webp":
                ctype = "image/webp"
            elif target.suffix == ".png":
                ctype = "image/png"
            elif target.suffix == ".cvm":
                ctype = "application/octet-stream"
            elif target.suffix == ".ttf":
                ctype = "font/ttf"
            elif target.suffix == ".wav":
                ctype = "audio/wav"

            data = target.read_bytes()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", ctype or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)

        def do_POST(self) -> None:  # noqa: N802
            runtime.touch()
            path = urlparse(self.path).path
            try:
                body = self._read_json()
            except json.JSONDecodeError as exc:
                self._send_json({"error": f"Invalid JSON: {exc}"}, status=HTTPStatus.BAD_REQUEST)
                return

            if path == "/api/heartbeat":
                self._send_json({"ok": True})
                return

            if path == "/api/shutdown":
                self._send_json({"ok": True})
                if runtime.auto_shutdown:
                    runtime.request_shutdown()
                return

            if path == "/api/open":
                file_path = Path(str(body.get("path", "")))
                if not file_path.exists() or not file_path.is_file():
                    self._send_json({"error": "File not found"}, status=HTTPStatus.NOT_FOUND)
                    return
                raw = file_path.read_text(encoding="utf-8", errors="replace")
                parsed = parse_cfg(raw)
                self._send_json({
                    "path": str(file_path),
                    "name": file_path.name,
                    "is_virtual": False,
                    "raw_text": raw,
                    "parsed": parsed.to_dict(),
                })
                return

            if path == "/api/parse-raw":
                raw = str(body.get("raw_text", ""))
                parsed = parse_cfg(raw)
                self._send_json({"parsed": parsed.to_dict()})
                return

            if path == "/api/cfg/compare":
                left_text = str(body.get("left_text", ""))
                right_path_str = str(body.get("right_path", "")).strip()
                right_name = str(body.get("right_name", "compare.cfg"))
                if right_path_str:
                    rp = Path(right_path_str)
                    if not rp.exists() or not rp.is_file():
                        self._send_json({"error": "Comparison file not found"}, status=HTTPStatus.NOT_FOUND)
                        return
                    right_text = rp.read_text(encoding="utf-8", errors="replace")
                    right_name = rp.name
                else:
                    right_text = str(body.get("right_text", ""))
                res = compare_configs(left_text, right_text)
                res["right_name"] = right_name
                self._send_json(res)
                return

            if path == "/api/serialize":
                state = body.get("state", {})
                mode = str(body.get("mode", "organized"))
                original_text = str(body.get("original_text", ""))
                filename = str(body.get("filename", "autoexec.cfg"))
                ensure_hw = bool(body.get("ensure_host_writeconfig", True))
                serialized = serialize_cfg(
                    state,
                    mode=mode,
                    original_text=original_text,
                    ensure_host_writeconfig=ensure_hw,
                )
                diff = compute_diff(original_text, serialized, filename=filename)
                parsed = parse_cfg(serialized)
                self._send_json({
                    "raw_text": serialized,
                    "diff": diff,
                    "diagnostics": parsed.to_dict()["diagnostics"],
                })
                return

            if path == "/api/save":
                target_str = str(body.get("path", "")).strip()
                content = str(body.get("raw_text", ""))
                if not target_str:
                    self._send_json({"error": "Target path is empty"}, status=HTTPStatus.BAD_REQUEST)
                    return
                prefs = load_preferences()
                use_backup = body.get("create_backup")
                if use_backup is None:
                    use_backup = prefs.get("auto_backup_consent") == "granted"
                target = Path(target_str)
                result = atomic_write_cfg(target, content, create_backup_file=bool(use_backup))
                self._send_json({
                    "saved": result,
                    "backups": list_backups(),
                    "environment": discover_csgo_environment(),
                })
                return

            if path == "/api/preferences":
                prefs = save_preferences(body)
                self._send_json({"preferences": prefs})
                return

            if path == "/api/netcon/status":
                host = str(body.get("host", "127.0.0.1")).strip() or "127.0.0.1"
                port = int(body.get("port", load_preferences().get("netcon_port", DEFAULT_NETCON_PORT)))
                self._send_json(test_connection(host=host, port=port))
                return

            if path == "/api/netcon/push":
                host = str(body.get("host", "127.0.0.1")).strip() or "127.0.0.1"
                port = int(body.get("port", load_preferences().get("netcon_port", DEFAULT_NETCON_PORT)))
                commands = body.get("commands", [])
                if not isinstance(commands, list):
                    self._send_json({"error": "commands must be a list"}, status=HTTPStatus.BAD_REQUEST)
                    return
                self._send_json(send_commands(commands, host=host, port=port))
                return

            if path == "/api/video/open":
                vp_str = str(body.get("path", "")).strip()
                vp = Path(vp_str)
                if vp.exists() and vp.is_file():
                    raw = vp.read_text(encoding="utf-8", errors="replace")
                    vals = parse_video_txt(raw)
                    exists = True
                else:
                    vals = default_video_values()
                    raw = serialize_video_txt(vals)
                    exists = False
                self._send_json({
                    "path": str(vp),
                    "exists": exists,
                    "raw_text": raw,
                    "values": vals,
                })
                return

            if path == "/api/video/serialize":
                values = body.get("values", {})
                orig_raw = str(body.get("original_raw", ""))
                serialized = serialize_video_txt(values, orig_raw)
                old_vals = parse_video_txt(orig_raw) if orig_raw.strip() else default_video_values()
                diff = diff_video_txt(old_vals, values)
                self._send_json({"raw_text": serialized, "diff": diff})
                return

            if path == "/api/video/save":
                vp_str = str(body.get("path", "")).strip()
                values = body.get("values", {})
                orig_raw = str(body.get("original_raw", ""))
                if not vp_str:
                    self._send_json({"error": "video.txt path is empty"}, status=HTTPStatus.BAD_REQUEST)
                    return
                prefs = load_preferences()
                use_backup = body.get("create_backup")
                if use_backup is None:
                    use_backup = prefs.get("auto_backup_consent") == "granted"
                serialized = serialize_video_txt(values, orig_raw)
                result = atomic_write_cfg(Path(vp_str), serialized, create_backup_file=bool(use_backup))
                self._send_json({
                    "saved": result,
                    "raw_text": serialized,
                    "values": parse_video_txt(serialized),
                    "backups": list_backups(),
                    "environment": discover_csgo_environment(),
                })
                return

            if path == "/api/save-png":
                b64_data = str(body.get("base64_png", ""))
                if "," in b64_data:
                    b64_data = b64_data.split(",", 1)[1]
                suggested = str(body.get("suggested_name", "calibre730_profile.png"))
                if not b64_data:
                    self._send_json({"error": "Empty PNG data"}, status=HTTPStatus.BAD_REQUEST)
                    return
                picked = _native_file_dialog("save_png", "", suggested)
                if not picked:
                    self._send_json({"saved": False, "cancelled": True})
                    return
                png_bytes = base64.b64decode(b64_data)
                Path(picked).write_bytes(png_bytes)
                self._send_json({"saved": True, "path": picked, "bytes": len(png_bytes)})
                return

            if path == "/api/restore":
                backup_path = Path(str(body.get("backup_path", "")))
                target_str = str(body.get("target_path", "")).strip()
                target_path = Path(target_str) if target_str else None
                if not backup_path.exists():
                    self._send_json({"error": "Backup file not found"}, status=HTTPStatus.NOT_FOUND)
                    return
                raw = backup_path.read_text(encoding="utf-8", errors="replace")
                is_video = backup_path.suffix.lower() == ".txt" or '"VideoConfig"' in raw[:128]
                prefs = load_preferences()
                use_backup = body.get("create_backup")
                if use_backup is None:
                    use_backup = prefs.get("auto_backup_consent") == "granted"
                if target_path:
                    atomic_write_cfg(target_path, raw, create_backup_file=bool(use_backup))
                if is_video:
                    self._send_json({
                        "kind": "video",
                        "raw_text": raw,
                        "values": parse_video_txt(raw),
                        "backups": list_backups(),
                        "environment": discover_csgo_environment(),
                    })
                    return
                parsed = parse_cfg(raw)
                self._send_json({
                    "kind": "cfg",
                    "raw_text": raw,
                    "parsed": parsed.to_dict(),
                    "backups": list_backups(),
                    "environment": discover_csgo_environment(),
                })
                return

            if path == "/api/sharecode/decode":
                code = str(body.get("code", ""))
                try:
                    cvars = decode_sharecode(code)
                    self._send_json({"cvars": cvars, "code": code.strip()})
                except ValueError as exc:
                    self._send_json({"error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
                return

            if path == "/api/sharecode/encode":
                cvars = body.get("cvars", {})
                try:
                    code = encode_sharecode(cvars)
                    self._send_json({"code": code})
                except Exception as exc:
                    self._send_json({"error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
                return

            if path == "/api/pick-file":
                picked = _native_file_dialog("open", str(body.get("initial_dir", "")))
                self._send_json({"path": picked})
                return

            if path == "/api/save-as":
                picked = _native_file_dialog(
                    "save_as",
                    str(body.get("initial_dir", "")),
                    str(body.get("default_name", "autoexec.cfg")),
                )
                self._send_json({"path": picked})
                return

            if path == "/api/pick-folder":
                picked = _native_file_dialog("folder", str(body.get("initial_dir", "")))
                if not picked:
                    self._send_json({"path": None, "files": []})
                    return
                p = Path(picked)
                files = [
                    {"name": f.name, "path": str(f), "size": f.stat().st_size, "mtime": int(f.stat().st_mtime)}
                    for f in sorted(p.glob("*.cfg"))
                ]
                self._send_json({"path": str(p), "files": files})
                return

            if path == "/api/open-folder":
                target_str = str(body.get("path", "")).strip()
                p = Path(target_str)
                folder = p.parent if p.is_file() or p.suffix else p
                if folder.exists():
                    if sys.platform == "win32":
                        os.startfile(str(folder))  # type: ignore[attr-defined]
                    elif sys.platform == "darwin":
                        subprocess.Popen(["open", str(folder)])
                    else:
                        subprocess.Popen(["xdg-open", str(folder)])
                    self._send_json({"ok": True})
                else:
                    self._send_json({"error": "Folder does not exist"}, status=HTTPStatus.NOT_FOUND)
                return

            self.send_error(HTTPStatus.NOT_FOUND)

    return CalibreHandler


def _watchdog_loop(runtime: ServerRuntime) -> None:
    """Exit server automatically once all app windows have disconnected."""
    while not runtime.stop_event.is_set():
        time.sleep(1.0)
        if not runtime.auto_shutdown:
            continue
        with runtime.lock:
            idle = time.monotonic() - runtime.last_ping
            should_exit = (runtime.had_client and runtime.active_clients == 0 and idle > 3.0) or (
                not runtime.had_client and idle > 25.0
            )
        if should_exit:
            runtime.request_shutdown()
            break


def start_server(host: str = "127.0.0.1", port: int = 0, auto_shutdown: bool = False) -> tuple[ThreadingHTTPServer, int, ServerRuntime]:
    """Start threaded HTTP server and return (server, bound_port, runtime)."""
    runtime = ServerRuntime(auto_shutdown=auto_shutdown)
    httpd = ThreadingHTTPServer((host, port), make_handler(runtime))
    runtime.httpd = httpd
    bound_port = httpd.server_address[1]
    if auto_shutdown:
        threading.Thread(target=_watchdog_loop, args=(runtime,), daemon=True).start()
    return httpd, bound_port, runtime
