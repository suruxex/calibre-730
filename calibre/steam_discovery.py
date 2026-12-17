"""Steam installation, account persona & CS:GO config discovery + safe atomic backup manager."""

from __future__ import annotations

import json
import os
import re
import shutil
import winreg
from datetime import datetime
from pathlib import Path
from typing import Any


APP_DATA_DIR = Path.home() / ".calibre730"
BACKUPS_DIR = APP_DATA_DIR / "backups"
PREFS_FILE = APP_DATA_DIR / "preferences.json"

DEFAULT_PREFERENCES: dict[str, Any] = {
    "auto_backup_consent": "unset",  # "unset" | "granted" | "denied"
    "notifications_enabled": True,
    "netcon_port": 2121,
    "mouse_dpi": 800,
}


def load_preferences() -> dict[str, Any]:
    """Load persisted user preferences from ~/.calibre730/preferences.json."""
    prefs = dict(DEFAULT_PREFERENCES)
    if PREFS_FILE.exists():
        try:
            raw = json.loads(PREFS_FILE.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                if raw.get("auto_backup_consent") in ("unset", "granted", "denied"):
                    prefs["auto_backup_consent"] = raw["auto_backup_consent"]
                if isinstance(raw.get("notifications_enabled"), bool):
                    prefs["notifications_enabled"] = raw["notifications_enabled"]
                if isinstance(raw.get("netcon_port"), int) and 1 <= raw["netcon_port"] <= 65535:
                    prefs["netcon_port"] = raw["netcon_port"]
                if isinstance(raw.get("mouse_dpi"), (int, float)) and 50 <= raw["mouse_dpi"] <= 32000:
                    prefs["mouse_dpi"] = int(raw["mouse_dpi"])
        except (OSError, json.JSONDecodeError):
            pass
    return prefs


def save_preferences(updates: dict[str, Any]) -> dict[str, Any]:
    """Persist validated user preferences atomically."""
    prefs = load_preferences()
    if updates.get("auto_backup_consent") in ("unset", "granted", "denied"):
        prefs["auto_backup_consent"] = updates["auto_backup_consent"]
    if isinstance(updates.get("notifications_enabled"), bool):
        prefs["notifications_enabled"] = updates["notifications_enabled"]
    if "netcon_port" in updates:
        try:
            port_val = int(updates["netcon_port"])
            if 1 <= port_val <= 65535:
                prefs["netcon_port"] = port_val
        except (TypeError, ValueError):
            pass
    if "mouse_dpi" in updates:
        try:
            dpi_val = int(float(updates["mouse_dpi"]))
            if 50 <= dpi_val <= 32000:
                prefs["mouse_dpi"] = dpi_val
        except (TypeError, ValueError):
            pass
    APP_DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp = PREFS_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(prefs, indent=2), encoding="utf-8", newline="\n")
    os.replace(tmp, PREFS_FILE)
    return prefs


def _read_steam_registry_path() -> Path | None:
    """Query Windows Registry for the Steam installation path."""
    for root in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
        for subkey in (r"Software\Valve\Steam", r"SOFTWARE\WOW6432Node\Valve\Steam"):
            try:
                with winreg.OpenKey(root, subkey) as key:
                    val, _ = winreg.QueryValueEx(key, "SteamPath")
                    if val and Path(val).exists():
                        return Path(val)
            except OSError:
                continue
    default = Path(r"C:\Program Files (x86)\Steam")
    return default if default.exists() else None


def _parse_vdf_paths(vdf_path: Path) -> list[Path]:
    """Extract Steam library folder paths from libraryfolders.vdf."""
    if not vdf_path.exists():
        return []
    text = vdf_path.read_text(encoding="utf-8", errors="ignore")
    matches = re.findall(r'"path"\s+"([^"]+)"', text)
    paths: list[Path] = []
    for raw in matches:
        p = Path(raw.replace("\\\\", "\\"))
        if p.exists() and p not in paths:
            paths.append(p)
    return paths


def _parse_login_users(steam_root: Path) -> dict[str, dict[str, str]]:
    """Map SteamID3 (userdata folder ID) to Steam PersonaName & AccountName."""
    vdf_path = steam_root / "config" / "loginusers.vdf"
    if not vdf_path.exists():
        return {}
    text = vdf_path.read_text(encoding="utf-8", errors="ignore")
    users: dict[str, dict[str, str]] = {}
    # Match Steam64 block entries
    pattern = re.compile(r'"(7656\d{13})"\s*\{([^}]*)\}', re.DOTALL)
    for steam64_str, block in pattern.findall(text):
        steam64 = int(steam64_str)
        steam3 = str(steam64 - 76561197960265728)
        account_m = re.search(r'"AccountName"\s+"([^"]*)"', block)
        persona_m = re.search(r'"PersonaName"\s+"([^"]*)"', block)
        recent_m = re.search(r'"MostRecent"\s+"([^"]*)"', block)
        users[steam3] = {
            "steam64": steam64_str,
            "steam3": steam3,
            "account_name": account_m.group(1) if account_m else steam3,
            "persona_name": persona_m.group(1) if persona_m else steam3,
            "most_recent": (recent_m.group(1) == "1") if recent_m else False,
        }
    return users


def discover_csgo_environment() -> dict[str, Any]:
    """Auto-discover Steam root, CS:GO directories, accounts, and existing .cfg files."""
    steam_root = _read_steam_registry_path()
    accounts: list[dict[str, Any]] = []
    game_cfg_dirs: list[dict[str, Any]] = []

    if steam_root:
        users_map = _parse_login_users(steam_root)
        userdata_dir = steam_root / "userdata"
        if userdata_dir.exists():
            for child in sorted(userdata_dir.iterdir()):
                if not child.is_dir() or not child.name.isdigit() or child.name == "0":
                    continue
                cfg_730 = child / "730" / "local" / "cfg"
                if cfg_730.exists() or child.name in users_map:
                    uinfo = users_map.get(child.name, {})
                    cfg_files = []
                    if cfg_730.exists():
                        for f in sorted(cfg_730.glob("*.cfg")):
                            cfg_files.append({
                                "name": f.name,
                                "path": str(f),
                                "size": f.stat().st_size,
                                "mtime": int(f.stat().st_mtime),
                            })
                    video_file = cfg_730 / "video.txt"
                    accounts.append({
                        "steam3": child.name,
                        "persona_name": uinfo.get("persona_name") or f"User {child.name}",
                        "account_name": uinfo.get("account_name") or child.name,
                        "most_recent": uinfo.get("most_recent", False),
                        "cfg_dir": str(cfg_730),
                        "cfg_dir_exists": cfg_730.exists(),
                        "video_txt_path": str(video_file),
                        "video_txt_exists": video_file.exists(),
                        "files": cfg_files,
                    })

        libraries = [steam_root]
        for lib in _parse_vdf_paths(steam_root / "steamapps" / "libraryfolders.vdf"):
            if lib not in libraries:
                libraries.append(lib)

        priority_folders = [
            "Counter-Strike Global Offensive",
            "csgo legacy",
            "Counter-Strike Global Offensive Beta - Dedicated Server",
        ]
        seen_cfg_paths: set[str] = set()
        for lib in libraries:
            common = lib / "steamapps" / "common"
            if not common.exists():
                continue
            candidates: list[Path] = [common / name for name in priority_folders]
            try:
                for entry in sorted(common.iterdir(), key=lambda p: p.name.lower()):
                    if entry.is_dir() and entry not in candidates:
                        candidates.append(entry)
            except OSError:
                pass
            for game_dir in candidates:
                csgo_cfg = game_dir / "csgo" / "cfg"
                if not csgo_cfg.is_dir():
                    continue
                resolved = str(csgo_cfg.resolve()).lower()
                if resolved in seen_cfg_paths:
                    continue
                seen_cfg_paths.add(resolved)
                files = [
                    {
                        "name": f.name,
                        "path": str(f),
                        "size": f.stat().st_size,
                        "mtime": int(f.stat().st_mtime),
                    }
                    for f in sorted(csgo_cfg.glob("*.cfg"))
                ]
                game_cfg_dirs.append({
                    "label": game_dir.name,
                    "path": str(csgo_cfg),
                    "files": files,
                })

    # Always include a workspace scratch/presets folder so user can save locally immediately
    local_workspace_cfg = APP_DATA_DIR / "configs"
    local_workspace_cfg.mkdir(parents=True, exist_ok=True)
    local_files = [
        {
            "name": f.name,
            "path": str(f),
            "size": f.stat().st_size,
            "mtime": int(f.stat().st_mtime),
        }
        for f in sorted(local_workspace_cfg.glob("*.cfg"))
    ]

    return {
        "steam_found": steam_root is not None,
        "steam_path": str(steam_root) if steam_root else "",
        "accounts": accounts,
        "game_cfg_dirs": game_cfg_dirs,
        "local_configs_dir": str(local_workspace_cfg),
        "local_video_txt": str(local_workspace_cfg / "video.txt"),
        "local_files": local_files,
    }


def create_backup(target_path: Path) -> Path | None:
    """Create a timestamped backup copy of target_path before overwriting."""
    if not target_path.exists():
        return None
    BACKUPS_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    safe_parent = re.sub(r"[^A-Za-z0-9_-]", "_", target_path.parent.name or "root")
    backup_name = f"{target_path.stem}__{safe_parent}__{stamp}{target_path.suffix}"
    backup_path = BACKUPS_DIR / backup_name
    shutil.copy2(target_path, backup_path)
    return backup_path


def list_backups(limit: int = 40) -> list[dict[str, Any]]:
    """Return newest backup snapshots stored in ~/.calibre730/backups."""
    if not BACKUPS_DIR.exists():
        return []
    files = sorted(
        (p for p in BACKUPS_DIR.iterdir() if p.is_file() and p.suffix.lower() in (".cfg", ".txt")),
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )[:limit]
    return [
        {
            "name": f.name,
            "path": str(f),
            "kind": "video" if f.suffix.lower() == ".txt" else "cfg",
            "size": f.stat().st_size,
            "mtime": int(f.stat().st_mtime),
            "timestamp_str": datetime.fromtimestamp(f.stat().st_mtime).strftime("%Y-%m-%d %H:%M:%S"),
        }
        for f in files
    ]


def atomic_write_cfg(
    target_path: Path,
    content: str,
    create_backup_file: bool = True,
) -> dict[str, Any]:
    """Write .cfg or .txt atomically (optional backup first, temp file then os.replace)."""
    target_path.parent.mkdir(parents=True, exist_ok=True)
    backup_path = create_backup(target_path) if create_backup_file else None
    tmp_path = target_path.with_suffix(target_path.suffix + ".tmp")
    tmp_path.write_text(content, encoding="utf-8", newline="\n")
    os.replace(tmp_path, target_path)
    return {
        "path": str(target_path),
        "bytes": len(content.encode("utf-8")),
        "backup_path": str(backup_path) if backup_path else None,
        "backup_created": backup_path is not None,
    }
