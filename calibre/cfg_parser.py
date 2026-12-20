"""Source Engine (.cfg) parser, round-trip patcher, organized serializer, diff & linter."""

from __future__ import annotations

import difflib
from dataclasses import dataclass, field
from typing import Any

from .cvar_catalog import CVAR_BY_NAME, SECTION_ORDER, SECTION_LABELS


def _split_cfg_statements(line: str) -> tuple[list[str], str]:
    """Split a Source .cfg line into command strings and trailing comment, respecting quotes."""
    in_quotes = False
    comment = ""
    code_part = line
    i = 0
    n = len(line)
    while i < n:
        ch = line[i]
        if ch == '"':
            in_quotes = not in_quotes
        elif not in_quotes and ch == "/" and i + 1 < n and line[i + 1] == "/":
            code_part = line[:i]
            comment = line[i:].rstrip()
            break
        i += 1

    statements: list[str] = []
    cur: list[str] = []
    in_quotes = False
    for ch in code_part:
        if ch == '"':
            in_quotes = not in_quotes
            cur.append(ch)
        elif ch == ";" and not in_quotes:
            stmt = "".join(cur).strip()
            if stmt:
                statements.append(stmt)
            cur = []
        else:
            cur.append(ch)
    tail = "".join(cur).strip()
    if tail:
        statements.append(tail)
    return statements, comment


def _tokenize_command(stmt: str) -> list[str]:
    """Tokenize a single Source command preserving quoted payloads without inner strips."""
    tokens: list[str] = []
    cur: list[str] = []
    in_quotes = False
    had_token = False

    for ch in stmt:
        if ch == '"':
            in_quotes = not in_quotes
            had_token = True
        elif ch.isspace() and not in_quotes:
            if had_token or cur:
                tokens.append("".join(cur))
                cur = []
                had_token = False
        else:
            cur.append(ch)
            had_token = True

    if had_token or cur:
        tokens.append("".join(cur))
    return tokens


def normalize_key(key: str) -> str:
    """Normalize CS:GO bind key names consistently while keeping Source identifiers."""
    k = key.strip()
    lower = k.lower()
    specials = {
        "space": "SPACE",
        "shift": "SHIFT",
        "rshift": "RSHIFT",
        "ctrl": "CTRL",
        "rctrl": "RCTRL",
        "alt": "ALT",
        "ralt": "RALT",
        "tab": "TAB",
        "capslock": "CAPSLOCK",
        "enter": "ENTER",
        "escape": "ESCAPE",
        "backspace": "BACKSPACE",
        "ins": "INS",
        "del": "DEL",
        "home": "HOME",
        "end": "END",
        "pgup": "PGUP",
        "pgdn": "PGDN",
        "uparrow": "UPARROW",
        "downarrow": "DOWNARROW",
        "leftarrow": "LEFTARROW",
        "rightarrow": "RIGHTARROW",
        "mouse1": "MOUSE1",
        "mouse2": "MOUSE2",
        "mouse3": "MOUSE3",
        "mouse4": "MOUSE4",
        "mouse5": "MOUSE5",
        "mwheelup": "MWHEELUP",
        "mwheeldown": "MWHEELDOWN",
    }
    if lower in specials:
        return specials[lower]
    if lower.startswith("f") and lower[1:].isdigit():
        return lower.upper()
    if lower.startswith("kp_"):
        return lower
    return lower


def _format_value(val: Any) -> str:
    s = str(val)
    if s == "" or any(ch.isspace() or ch in ';/"' for ch in s):
        escaped = s.replace('"', "")
        return f'"{escaped}"'
    return f'"{s}"'


@dataclass
class ParsedConfig:
    """Structured representation of a CS:GO .cfg file."""

    cvars: dict[str, str] = field(default_factory=dict)
    binds: dict[str, str] = field(default_factory=dict)
    aliases: dict[str, str] = field(default_factory=dict)
    custom_lines: list[str] = field(default_factory=list)
    has_host_writeconfig: bool = False
    raw_text: str = ""

    def to_dict(self) -> dict[str, Any]:
        return {
            "cvars": dict(self.cvars),
            "binds": dict(self.binds),
            "aliases": dict(self.aliases),
            "custom_lines": list(self.custom_lines),
            "has_host_writeconfig": self.has_host_writeconfig,
            "diagnostics": analyze_config(self),
        }


def parse_cfg(text: str) -> ParsedConfig:
    """Parse raw .cfg text into structured CVars, binds, aliases, and preserved custom commands."""
    parsed = ParsedConfig(raw_text=text)
    seen_custom: set[str] = set()

    for raw_line in text.splitlines():
        stripped = raw_line.strip()
        if not stripped:
            continue
        stmts, _comment = _split_cfg_statements(stripped)
        if not stmts:
            continue

        for stmt in stmts:
            tokens = _tokenize_command(stmt)
            if not tokens:
                continue
            head = tokens[0].lower()

            if head in ("bind", "bind_osx") and len(tokens) >= 3:
                key = normalize_key(tokens[1])
                cmd = " ".join(tokens[2:]).strip() if len(tokens) > 3 else tokens[2]
                parsed.binds[key] = cmd
            elif head == "unbind" and len(tokens) >= 2:
                key = normalize_key(tokens[1])
                parsed.binds.pop(key, None)
            elif head == "unbindall":
                parsed.binds.clear()
                if stmt not in seen_custom:
                    parsed.custom_lines.append(stmt)
                    seen_custom.add(stmt)
            elif head == "alias" and len(tokens) >= 2:
                name = tokens[1]
                cmd = " ".join(tokens[2:]).strip() if len(tokens) > 3 else (tokens[2] if len(tokens) == 3 else "")
                parsed.aliases[name] = cmd
            elif head == "host_writeconfig":
                parsed.has_host_writeconfig = True
            elif len(tokens) == 2 and (head in CVAR_BY_NAME or _looks_like_cvar(head)):
                parsed.cvars[head] = tokens[1]
            else:
                if stmt not in seen_custom:
                    parsed.custom_lines.append(stmt)
                    seen_custom.add(stmt)

    return parsed


def _looks_like_cvar(name: str) -> bool:
    prefixes = (
        "cl_",
        "m_",
        "sv_",
        "mp_",
        "snd_",
        "mat_",
        "r_",
        "hud_",
        "fps_",
        "net_",
        "viewmodel_",
        "sensitivity",
        "zoom_",
        "volume",
        "voice_",
        "rate",
        "con_",
        "developer",
        "mm_",
        "ui_",
        "lobby_",
        "spec_",
        "crosshair",
        "option_",
        "safezone",
        "xbox_",
        "joystick",
        "sc_",
        "adsp_",
        "dsp_",
        "budget_",
        "closecaption",
        "cc_",
        "func_",
        "g15_",
        "gameinstructor_",
        "name",
        "password",
        "tv_",
        "vprof_",
        "weapon_",
        "windows_",
    )
    return name.startswith(prefixes) and name.replace("_", "").isalnum()


def serialize_cfg(
    data: dict[str, Any],
    mode: str = "organized",
    original_text: str = "",
    ensure_host_writeconfig: bool = True,
) -> str:
    """Serialize config state back into clean CS:GO .cfg text."""
    cvars: dict[str, Any] = data.get("cvars", {}) or {}
    binds: dict[str, str] = data.get("binds", {}) or {}
    aliases: dict[str, str] = data.get("aliases", {}) or {}
    custom_lines: list[str] = data.get("custom_lines", []) or []
    preserve_host_writeconfig = bool(data.get("has_host_writeconfig", ensure_host_writeconfig))

    if mode == "patch" and original_text.strip():
        return _patch_existing_cfg(
            original_text=original_text,
            cvars=cvars,
            binds=binds,
            aliases=aliases,
            custom_lines=custom_lines,
            ensure_host_writeconfig=preserve_host_writeconfig,
        )

    lines: list[str] = [
        "// ================================================",
        "// CALIBRE // 730 — CS:GO Precision Config",
        "// Custom commands and comments preserved safely",
        "// ================================================",
        "",
    ]

    grouped: dict[str, list[tuple[str, Any]]] = {sec: [] for sec in SECTION_ORDER}
    unknown_cvars: list[tuple[str, Any]] = []

    for k, v in cvars.items():
        if v is None or v == "":
            continue
        meta = CVAR_BY_NAME.get(k)
        if meta and meta["section"] in grouped:
            grouped[meta["section"]].append((k, v))
        else:
            unknown_cvars.append((k, v))

    for sec in SECTION_ORDER:
        items = grouped[sec]
        if not items:
            continue
        lines.append(f"// [{sec.upper()}] {SECTION_LABELS.get(sec, sec)}")
        catalog_order = {name: idx for idx, name in enumerate(CVAR_BY_NAME.keys())}
        items.sort(key=lambda pair: catalog_order.get(pair[0], 9999))
        for k, v in items:
            lines.append(f"{k} {_format_value(v)}")
        lines.append("")

    if unknown_cvars:
        lines.append("// [EXTRA CVARS] Additional Engine Variables")
        for k, v in sorted(unknown_cvars):
            lines.append(f"{k} {_format_value(v)}")
        lines.append("")

    if aliases:
        lines.append("// [ALIASES] Custom Macros & Toggles")
        for name, cmd in aliases.items():
            lines.append(f'alias "{name}" "{cmd}"')
        lines.append("")

    if binds:
        lines.append("// [KEYMATRIX] Key & Mouse Bindings")
        for key, cmd in binds.items():
            if not cmd:
                continue
            lines.append(f'bind "{key}" "{cmd}"')
        lines.append("")

    filtered_custom = [c.strip() for c in custom_lines if c.strip() and not c.strip().lower().startswith("host_writeconfig")]
    if filtered_custom:
        lines.append("// [CUSTOM] Preserved Commands & Scripts")
        lines.extend(filtered_custom)
        lines.append("")

    if preserve_host_writeconfig or ensure_host_writeconfig:
        lines.append("// Persist settings into config.cfg on game launch")
        lines.append("host_writeconfig")

    return "\n".join(lines).rstrip() + "\n"


def _patch_existing_cfg(
    original_text: str,
    cvars: dict[str, Any],
    binds: dict[str, str],
    aliases: dict[str, str],
    custom_lines: list[str],
    ensure_host_writeconfig: bool,
) -> str:
    """Update existing lines in-place while preserving comments, spacing, and user structure."""
    written_cvars: set[str] = set()
    written_binds: set[str] = set()
    written_aliases: set[str] = set()
    saw_host_writeconfig = False
    out_lines: list[str] = []

    for raw_line in original_text.splitlines():
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("//"):
            out_lines.append(raw_line)
            continue

        stmts, comment = _split_cfg_statements(stripped)
        if len(stmts) != 1:
            out_lines.append(raw_line)
            continue

        tokens = _tokenize_command(stmts[0])
        if not tokens:
            out_lines.append(raw_line)
            continue

        head = tokens[0].lower()
        suffix = f" {comment}" if comment else ""

        if head in ("bind", "bind_osx") and len(tokens) >= 3:
            key = normalize_key(tokens[1])
            if key in binds and binds[key]:
                out_lines.append(f'bind "{key}" "{binds[key]}"{suffix}')
                written_binds.add(key)
            else:
                # Key was unbound in editor
                continue
        elif head == "alias" and len(tokens) >= 2:
            name = tokens[1]
            if name in aliases:
                out_lines.append(f'alias "{name}" "{aliases[name]}"{suffix}')
                written_aliases.add(name)
            else:
                continue
        elif head == "host_writeconfig":
            saw_host_writeconfig = True
            out_lines.append(raw_line)
        elif len(tokens) == 2 and (head in cvars or head in CVAR_BY_NAME or _looks_like_cvar(head)):
            if head in cvars and cvars[head] not in (None, ""):
                out_lines.append(f"{head} {_format_value(cvars[head])}{suffix}")
                written_cvars.add(head)
            else:
                out_lines.append(raw_line)
        else:
            out_lines.append(raw_line)

    # Append newly added items cleanly
    new_cvars = [(k, v) for k, v in cvars.items() if k not in written_cvars and v not in (None, "")]
    new_aliases = [(k, v) for k, v in aliases.items() if k not in written_aliases and v]
    new_binds = [(k, v) for k, v in binds.items() if k not in written_binds and v]

    if new_cvars or new_aliases or new_binds:
        if out_lines and out_lines[-1].strip():
            out_lines.append("")
        out_lines.append("// [CALIBRE // 730] Added Settings")
        for k, v in new_cvars:
            out_lines.append(f"{k} {_format_value(v)}")
        for k, v in new_aliases:
            out_lines.append(f'alias "{k}" "{v}"')
        for k, v in new_binds:
            out_lines.append(f'bind "{k}" "{v}"')

    existing_raw_set = {ln.strip() for ln in out_lines if ln.strip()}
    new_custom = [
        c.strip()
        for c in custom_lines
        if c.strip()
        and c.strip() not in existing_raw_set
        and not c.strip().lower().startswith("host_writeconfig")
    ]
    if new_custom:
        if out_lines and out_lines[-1].strip():
            out_lines.append("")
        out_lines.append("// [CALIBRE // 730] Added Custom Commands")
        out_lines.extend(new_custom)

    if ensure_host_writeconfig and not saw_host_writeconfig:
        out_lines.append("host_writeconfig")

    return "\n".join(out_lines).rstrip() + "\n"


def compute_diff(original_text: str, new_text: str, filename: str = "autoexec.cfg") -> dict[str, Any]:
    """Compute line-by-line unified diff stats and hunks for the live diff inspector."""
    orig_lines = original_text.splitlines()
    new_lines = new_text.splitlines()
    diff_lines = list(
        difflib.unified_diff(
            orig_lines,
            new_lines,
            fromfile=f"disk/{filename}",
            tofile=f"buffer/{filename}",
            lineterm="",
            n=2,
        )
    )
    added = sum(1 for ln in diff_lines if ln.startswith("+") and not ln.startswith("+++"))
    removed = sum(1 for ln in diff_lines if ln.startswith("-") and not ln.startswith("---"))
    return {
        "changed": orig_lines != new_lines,
        "added": added,
        "removed": removed,
        "lines": diff_lines,
    }


def _norm_cfg_val(v: str | None) -> str:
    if v is None:
        return ""
    s = str(v).strip()
    try:
        fv = float(s)
        if abs(fv - round(fv)) < 1e-6:
            return str(int(round(fv)))
        return f"{fv:.4f}".rstrip("0").rstrip(".")
    except ValueError:
        return s


def compare_configs(left_text: str, right_text: str) -> dict[str, Any]:
    """Structured section-by-section semantic diff between two CS:GO .cfg texts."""
    left = parse_cfg(left_text)
    right = parse_cfg(right_text)

    section_order = [
        "crosshair",
        "viewmodel",
        "hud",
        "mouse",
        "network",
        "audio",
        "video",
        "binds",
        "aliases",
        "other",
    ]
    sections: dict[str, list[dict[str, str]]] = {s: [] for s in section_order}

    all_cvars = sorted(set(left.cvars.keys()) | set(right.cvars.keys()))
    for k in all_cvars:
        lv = left.cvars.get(k)
        rv = right.cvars.get(k)
        if lv is not None and rv is not None and _norm_cfg_val(lv) == _norm_cfg_val(rv):
            continue
        meta = CVAR_BY_NAME.get(k)
        sec = meta["section"] if meta and meta.get("section") in sections else "other"
        if lv is None:
            status = "added"
        elif rv is None:
            status = "removed"
        else:
            status = "changed"
        sections[sec].append({
            "key": k,
            "kind": "cvar",
            "status": status,
            "left": "" if lv is None else str(lv),
            "right": "" if rv is None else str(rv),
        })

    for key in sorted(set(left.binds.keys()) | set(right.binds.keys())):
        lv = left.binds.get(key)
        rv = right.binds.get(key)
        if lv is not None and rv is not None and lv.strip() == rv.strip():
            continue
        status = "added" if lv is None else ("removed" if rv is None else "changed")
        sections["binds"].append({
            "key": key,
            "kind": "bind",
            "status": status,
            "left": "" if lv is None else str(lv),
            "right": "" if rv is None else str(rv),
        })

    for name in sorted(set(left.aliases.keys()) | set(right.aliases.keys())):
        lv = left.aliases.get(name)
        rv = right.aliases.get(name)
        if lv is not None and rv is not None and lv.strip() == rv.strip():
            continue
        status = "added" if lv is None else ("removed" if rv is None else "changed")
        sections["aliases"].append({
            "key": name,
            "kind": "alias",
            "status": status,
            "left": "" if lv is None else str(lv),
            "right": "" if rv is None else str(rv),
        })

    out_sections = []
    total_added = total_removed = total_changed = 0
    for sec in section_order:
        rows = sections[sec]
        if not rows:
            continue
        added = sum(1 for r in rows if r["status"] == "added")
        removed = sum(1 for r in rows if r["status"] == "removed")
        changed = sum(1 for r in rows if r["status"] == "changed")
        total_added += added
        total_removed += removed
        total_changed += changed
        out_sections.append({
            "id": sec,
            "added": added,
            "removed": removed,
            "changed": changed,
            "rows": rows,
        })

    return {
        "total_added": total_added,
        "total_removed": total_removed,
        "total_changed": total_changed,
        "total": total_added + total_removed + total_changed,
        "sections": out_sections,
        "right_parsed": right.to_dict(),
    }


def analyze_config(parsed: ParsedConfig) -> list[dict[str, str]]:
    """Detect conflicts, missing esports best practices, and risky settings."""
    issues: list[dict[str, str]] = []
    cvars = parsed.cvars
    binds = parsed.binds

    # 1. Duplicate non-standard commands bound to multiple keys or missing core binds
    cmd_to_keys: dict[str, list[str]] = {}
    for key, cmd in binds.items():
        norm_cmd = cmd.strip().lower()
        cmd_to_keys.setdefault(norm_cmd, []).append(key)

    # Check if mwheel is still invprev/invnext (common casual trap)
    for wheel in ("MWHEELDOWN", "MWHEELUP"):
        if binds.get(wheel, "").lower() in ("invnext", "invprev"):
            issues.append({
                "severity": "tip",
                "code": "WHEEL_SCROLL_WEAPON",
                "key": wheel,
                "message_ru": f"{wheel} привязан к смене оружия ({binds[wheel]}). Киберспортсмены часто биндят туда +jump для идеального распрыга.",
                "message_en": f"{wheel} is bound to weapon cycling ({binds[wheel]}). Competitive players commonly bind +jump for consistent timing.",
            })

    # 2. Check mouse rawinput
    if cvars.get("m_rawinput") == "0":
        issues.append({
            "severity": "warn",
            "code": "RAWINPUT_OFF",
            "cvar": "m_rawinput",
            "message_ru": "m_rawinput 0 — Windows-ускорение и драйвер могут искажать ввод мыши. Рекомендуется 1.",
            "message_en": "m_rawinput is 0 — OS pointer scaling/acceleration may alter aim. Recommended: 1.",
        })

    if cvars.get("m_customaccel") not in (None, "0", "0.0"):
        issues.append({
            "severity": "warn",
            "code": "MOUSE_ACCEL_ON",
            "cvar": "m_customaccel",
            "message_ru": f"Включена акселерация мыши (m_customaccel {cvars['m_customaccel']}). Для стабильной мышечной памяти обычно ставят 0.",
            "message_en": f"Mouse acceleration enabled (m_customaccel {cvars['m_customaccel']}). Usually set to 0 for consistent muscle memory.",
        })

    # 3. Check network rate / interp
    try:
        rate_val = int(float(cvars.get("rate", "786432")))
        if rate_val < 196608:
            issues.append({
                "severity": "warn",
                "code": "LOW_RATE",
                "cvar": "rate",
                "message_ru": f"Низкий rate ({rate_val}). Возможны потери пакетов в дымах/перестрелках; оптимум — 786432.",
                "message_en": f"Low network rate ({rate_val}). May choke packets in intense fights; optimal is 786432.",
            })
    except ValueError:
        pass

    # 4. Check alias references in binds
    for key, cmd in binds.items():
        first = cmd.strip().split(";")[0].strip().split(" ")[0]
        if first.startswith("+") and first not in (
            "+forward", "+back", "+moveleft", "+moveright", "+jump", "+duck",
            "+speed", "+attack", "+attack2", "+reload", "+use", "+lookatweapon",
            "+voicerecord", "+showscores", "+spray_menu", "+left", "+right",
        ):
            if first not in parsed.aliases:
                issues.append({
                    "severity": "error",
                    "code": "MISSING_ALIAS",
                    "key": key,
                    "message_ru": f"Клавиша {key} вызывает alias '{first}', но определение alias не найдено в этом файле.",
                    "message_en": f"Key {key} triggers '{first}', but that alias is not defined in this file.",
                })

    # 5. Check viewmodel_presetpos lock (Valve resets offsets unless 0)
    has_custom_vm = any(k in cvars for k in ("viewmodel_offset_x", "viewmodel_offset_y", "viewmodel_offset_z"))
    if has_custom_vm and cvars.get("viewmodel_presetpos") not in (None, "0"):
        issues.append({
            "severity": "warn",
            "code": "VIEWMODEL_PRESETPOS_LOCKED",
            "cvar": "viewmodel_presetpos",
            "message_ru": f"viewmodel_presetpos {cvars['viewmodel_presetpos']} — игра сбросит ваши смещения X/Y/Z при перезапуске. Поставьте 0.",
            "message_en": f"viewmodel_presetpos is {cvars['viewmodel_presetpos']} — CS:GO resets custom X/Y/Z offsets on restart unless set to 0.",
        })

    # 6. Check host_writeconfig missing
    if not parsed.has_host_writeconfig and len(cvars) >= 5:
        issues.append({
            "severity": "tip",
            "code": "NO_HOST_WRITECONFIG",
            "message_ru": "В конце нет host_writeconfig — некоторые параметры autoexec.cfg могут перезаписываться config.cfg.",
            "message_en": "Missing host_writeconfig at the end — autoexec.cfg settings may be overwritten by config.cfg.",
        })

    return issues
