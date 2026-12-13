"""Exact Valve CS:GO / CS2 Crosshair Share Code (CSGO-XXXXX-...) encoder & decoder."""

from __future__ import annotations

import re
from typing import Any

DICTIONARY = "ABCDEFGHJKLMNOPQRSTUVWXYZabcdefhijkmnopqrstuvwxyz23456789"
BASE = len(DICTIONARY)  # 57
CODE_PATTERN = re.compile(
    rf"^CSGO-(?:[{DICTIONARY}]{{5}}-){{4}}[{DICTIONARY}]{{5}}$"
)


def _to_signed_byte(val: int) -> int:
    return val - 256 if val > 127 else val


def _from_signed_byte(val: int) -> int:
    return val & 0xFF


def _clamp(val: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, val))


def decode_sharecode(code: str) -> dict[str, Any]:
    """Decode a CSGO-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX crosshair share code into CVars."""
    cleaned = code.strip()
    if not CODE_PATTERN.match(cleaned):
        raise ValueError("Invalid crosshair share code format (expected CSGO-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX)")

    payload = cleaned[5:].replace("-", "")
    big_num = 0
    for ch in reversed(payload):
        big_num = big_num * BASE + DICTIONARY.index(ch)

    try:
        raw = big_num.to_bytes(18, "big")
    except OverflowError as exc:
        raise ValueError("Crosshair share code overflows 18-byte structure") from exc

    checksum = sum(raw[1:]) & 0xFF
    if checksum != raw[0]:
        raise ValueError(f"Checksum mismatch in share code (expected {checksum}, got {raw[0]})")

    style = (raw[13] & 0x0F) >> 1
    color = raw[10] & 0x07

    return {
        "cl_crosshairgap": round(_to_signed_byte(raw[2]) / 10.0, 1),
        "cl_crosshair_outlinethickness": round(raw[3] / 2.0, 1),
        "cl_crosshaircolor_r": int(raw[4]),
        "cl_crosshaircolor_g": int(raw[5]),
        "cl_crosshaircolor_b": int(raw[6]),
        "cl_crosshairalpha": int(raw[7]),
        "cl_crosshair_dynamic_splitdist": int(raw[8]),
        "cl_fixedcrosshairgap": round(_to_signed_byte(raw[9]) / 10.0, 1),
        "cl_crosshaircolor": int(color),
        "cl_crosshair_drawoutline": 1 if (raw[10] & 8) else 0,
        "cl_crosshair_dynamic_splitalpha_innermod": round((raw[10] >> 4) / 10.0, 1),
        "cl_crosshair_dynamic_splitalpha_outermod": round((raw[11] & 0x0F) / 10.0, 1),
        "cl_crosshair_dynamic_maxdist_splitratio": round((raw[11] >> 4) / 10.0, 1),
        "cl_crosshairthickness": round(raw[12] / 10.0, 1),
        "cl_crosshairgap_useweaponvalue": 1 if (raw[13] & 1) else 0,
        "cl_crosshairstyle": int(style),
        "cl_crosshairdot": 1 if ((raw[13] >> 4) & 1) else 0,
        "cl_crosshair_recoil": 1 if ((raw[13] >> 4) & 2) else 0,
        "cl_crosshairusealpha": 1 if ((raw[13] >> 4) & 4) else 0,
        "cl_crosshair_t": 1 if ((raw[13] >> 4) & 8) else 0,
        "cl_crosshairsize": round(raw[14] / 10.0, 1),
    }


def encode_sharecode(cvars: dict[str, Any]) -> str:
    """Encode crosshair CVars into a valid CSGO-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX share code."""
    def f(key: str, default: float) -> float:
        try:
            return float(cvars.get(key, default))
        except (TypeError, ValueError):
            return default

    def i(key: str, default: int) -> int:
        try:
            return int(round(float(cvars.get(key, default))))
        except (TypeError, ValueError):
            return default

    gap = int(round(_clamp(f("cl_crosshairgap", -2.0), -12.8, 12.7) * 10))
    outline_thick = int(round(_clamp(f("cl_crosshair_outlinethickness", 1.0), 0.0, 3.0) * 2))
    r = int(_clamp(i("cl_crosshaircolor_r", 50), 0, 255))
    g = int(_clamp(i("cl_crosshaircolor_g", 250), 0, 255))
    b = int(_clamp(i("cl_crosshaircolor_b", 50), 0, 255))
    alpha = int(_clamp(i("cl_crosshairalpha", 255), 0, 255))
    splitdist = int(_clamp(i("cl_crosshair_dynamic_splitdist", 7), 0, 255))
    fixed_gap = int(round(_clamp(f("cl_fixedcrosshairgap", 3.0), -12.8, 12.7) * 10))

    color = int(_clamp(i("cl_crosshaircolor", 1), 0, 5))
    drawoutline = 1 if i("cl_crosshair_drawoutline", 0) else 0
    inner_mod = int(_clamp(round(f("cl_crosshair_dynamic_splitalpha_innermod", 1.0) * 10), 0, 10))
    outer_mod = int(_clamp(round(f("cl_crosshair_dynamic_splitalpha_outermod", 0.5) * 10), 0, 10))
    split_ratio = int(_clamp(round(f("cl_crosshair_dynamic_maxdist_splitratio", 0.3) * 10), 0, 10))
    thickness = int(_clamp(round(f("cl_crosshairthickness", 0.5) * 10), 0, 255))

    gap_weapon = 1 if i("cl_crosshairgap_useweaponvalue", 0) else 0
    style = int(_clamp(i("cl_crosshairstyle", 4), 0, 5))
    dot = 1 if i("cl_crosshairdot", 0) else 0
    recoil = 1 if i("cl_crosshair_recoil", 0) else 0
    use_alpha = 1 if i("cl_crosshairusealpha", 1) else 0
    t_style = 1 if i("cl_crosshair_t", 0) else 0
    size = int(_clamp(round(f("cl_crosshairsize", 2.5) * 10), 0, 255))

    raw = bytearray(18)
    raw[1] = 1
    raw[2] = _from_signed_byte(gap)
    raw[3] = outline_thick & 0xFF
    raw[4] = r
    raw[5] = g
    raw[6] = b
    raw[7] = alpha
    raw[8] = splitdist
    raw[9] = _from_signed_byte(fixed_gap)
    raw[10] = (color & 0x07) | (drawoutline << 3) | ((inner_mod & 0x0F) << 4)
    raw[11] = (outer_mod & 0x0F) | ((split_ratio & 0x0F) << 4)
    raw[12] = thickness
    raw[13] = (
        (gap_weapon & 1)
        | ((style & 0x07) << 1)
        | (dot << 4)
        | (recoil << 5)
        | (use_alpha << 6)
        | (t_style << 7)
    )
    raw[14] = size
    raw[15] = 0
    raw[16] = 0
    raw[17] = 0
    raw[0] = sum(raw[1:]) & 0xFF

    big_num = int.from_bytes(raw, "big")
    chars: list[str] = []
    for _ in range(25):
        big_num, rem = divmod(big_num, BASE)
        chars.append(DICTIONARY[rem])

    joined = "".join(chars)
    groups = [joined[idx : idx + 5] for idx in range(0, 25, 5)]
    return "CSGO-" + "-".join(groups)
