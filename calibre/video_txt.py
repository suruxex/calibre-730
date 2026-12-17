"""CS:GO video.txt (Valve VideoConfig VDF) parser, surgical patcher, catalog & presets."""

from __future__ import annotations

import re
from typing import Any


VIDEO_CATALOG: list[dict[str, Any]] = [
    {
        "key": "setting.defaultres",
        "type": "enum",
        "default": "1280",
        "options": [
            {"value": "2560", "label_ru": "2560 px (QHD 16:9)", "label_en": "2560 px (QHD 16:9)"},
            {"value": "1920", "label_ru": "1920 px (Full HD)", "label_en": "1920 px (Full HD)"},
            {"value": "1680", "label_ru": "1680 px (16:10)", "label_en": "1680 px (16:10)"},
            {"value": "1440", "label_ru": "1440 px (4:3 HD)", "label_en": "1440 px (4:3 HD)"},
            {"value": "1350", "label_ru": "1350 px (5:4 Stretch)", "label_en": "1350 px (5:4 Stretch)"},
            {"value": "1280", "label_ru": "1280 px (Pro 4:3)", "label_en": "1280 px (Pro 4:3)"},
            {"value": "1152", "label_ru": "1152 px (4:3)", "label_en": "1152 px (4:3)"},
            {"value": "1024", "label_ru": "1024 px (Classic 4:3)", "label_en": "1024 px (Classic 4:3)"},
        ],
        "label_ru": "Ширина экрана (X)",
        "label_en": "Horizontal Resolution",
        "desc_ru": "Ширина рендера в пикселях (напр. 1280 для 1280x960 4:3 Stretch).",
        "desc_en": "Render width in pixels (e.g. 1280 for pro-standard 1280x960 4:3 Stretch).",
    },
    {
        "key": "setting.defaultresheight",
        "type": "enum",
        "default": "960",
        "options": [
            {"value": "1440", "label_ru": "1440 px (QHD)", "label_en": "1440 px (QHD)"},
            {"value": "1080", "label_ru": "1080 px (16:9 / 4:3 HD)", "label_en": "1080 px (16:9 / 4:3 HD)"},
            {"value": "1050", "label_ru": "1050 px (16:10)", "label_en": "1050 px (16:10)"},
            {"value": "1024", "label_ru": "1024 px (1280x1024)", "label_en": "1024 px (1280x1024)"},
            {"value": "960", "label_ru": "960 px (Pro 4:3)", "label_en": "960 px (Pro 4:3)"},
            {"value": "864", "label_ru": "864 px (1152x864)", "label_en": "864 px (1152x864)"},
            {"value": "768", "label_ru": "768 px (Classic 4:3)", "label_en": "768 px (Classic 4:3)"},
        ],
        "label_ru": "Высота экрана (Y)",
        "label_en": "Vertical Resolution",
        "desc_ru": "Высота рендера в пикселях.",
        "desc_en": "Render height in pixels.",
    },
    {
        "key": "setting.aspectratiomode",
        "type": "enum",
        "default": "0",
        "options": [
            {"value": "0", "label_ru": "0 · Normal 4:3", "label_en": "0 · Normal 4:3"},
            {"value": "1", "label_ru": "1 · Widescreen 16:9", "label_en": "1 · Widescreen 16:9"},
            {"value": "2", "label_ru": "2 · Widescreen 16:10", "label_en": "2 · Widescreen 16:10"},
        ],
        "label_ru": "Формат сторон (Aspect)",
        "label_en": "Aspect Ratio Mode",
        "desc_ru": "0 (4:3) при масштабировании GPU Full Panel даёт про-стандартный Stretch.",
        "desc_en": "0 (4:3) with GPU Full Panel scaling produces tournament 4:3 Stretched.",
    },
    {
        "key": "setting.fullscreen",
        "type": "bool",
        "default": "1",
        "label_ru": "Полноэкранный режим",
        "label_en": "Fullscreen Exclusive",
        "desc_ru": "1 — минимальный инпут-лаг (Desktop Window Manager обходится).",
        "desc_en": "1 bypasses DWM compositor for lowest display latency.",
    },
    {
        "key": "setting.nowindowborder",
        "type": "bool",
        "default": "0",
        "label_ru": "Окно без рамок",
        "label_en": "Borderless Windowed",
        "desc_ru": "0 для киберспорта; 1 ускоряет Alt-Tab ценой доп. задержки кадра.",
        "desc_en": "0 for competitive play; 1 speeds up Alt-Tab with ~1 frame latency.",
    },
    {
        "key": "setting.mat_monitorgamma",
        "type": "float",
        "default": "1.6",
        "min": 1.6,
        "max": 2.6,
        "step": 0.05,
        "label_ru": "Яркость (Gamma)",
        "label_en": "Monitor Gamma",
        "desc_ru": "1.6 — самая светлая картинка (лучше видны модели в тёмных углах Mirage/Inferno).",
        "desc_en": "1.6 is brightest — lifts shadow contrast on dark spots cleanly.",
    },
    {
        "key": "setting.csm_quality_level",
        "type": "enum",
        "default": "3",
        "options": [
            {"value": "0", "label_ru": "0 · Very Low", "label_en": "0 · Very Low"},
            {"value": "1", "label_ru": "1 · Low", "label_en": "1 · Low"},
            {"value": "2", "label_ru": "2 · Medium", "label_en": "2 · Medium"},
            {"value": "3", "label_ru": "3 · High (Чёткие тени)", "label_en": "3 · High (Clear Shadows)"},
        ],
        "label_ru": "Качество глобальных теней",
        "label_en": "Global Shadow Quality",
        "desc_ru": "На High тени игроков видны с большей дистанции (преимущество на Mirage A / Nuke).",
        "desc_en": "High extends real-time player shadow draw distance for early peek warning.",
    },
    {
        "key": "setting.r_player_visibility_mode",
        "type": "bool",
        "default": "1",
        "label_ru": "Повышенный контраст игроков",
        "label_en": "Boost Player Contrast",
        "desc_ru": "1 — выделяет контур моделей на пёстром фоне почти без потери FPS.",
        "desc_en": "1 increases character contrast against noisy map backgrounds.",
    },
    {
        "key": "setting.gpu_mem_level",
        "type": "enum",
        "default": "0",
        "options": [
            {"value": "0", "label_ru": "0 · Low", "label_en": "0 · Low"},
            {"value": "1", "label_ru": "1 · Medium", "label_en": "1 · Medium"},
            {"value": "2", "label_ru": "2 · High", "label_en": "2 · High"},
        ],
        "label_ru": "Детализация моделей и текстур",
        "label_en": "Model / Texture Detail",
        "desc_ru": "Low/Medium ускоряет загрузку и держит стабильный frametime.",
        "desc_en": "Low saves VRAM and keeps frame times predictable.",
    },
    {
        "key": "setting.cpu_level",
        "type": "enum",
        "default": "0",
        "options": [
            {"value": "0", "label_ru": "0 · Low", "label_en": "0 · Low"},
            {"value": "1", "label_ru": "1 · Medium", "label_en": "1 · Medium"},
            {"value": "2", "label_ru": "2 · High", "label_en": "2 · High"},
        ],
        "label_ru": "Детализация эффектов",
        "label_en": "Effect Detail",
        "desc_ru": "На High дым молотова может чуть прозрачнее прорисовываться вблизи, на Low выше FPS.",
        "desc_en": "Low boosts FPS in utility spam; High slightly clears distant molotov smoke.",
    },
    {
        "key": "setting.gpu_level",
        "type": "enum",
        "default": "0",
        "options": [
            {"value": "0", "label_ru": "0 · Low", "label_en": "0 · Low"},
            {"value": "1", "label_ru": "1 · Medium", "label_en": "1 · Medium"},
            {"value": "2", "label_ru": "2 · High", "label_en": "2 · High"},
            {"value": "3", "label_ru": "3 · Very High", "label_en": "3 · Very High"},
        ],
        "label_ru": "Детализация шейдеров",
        "label_en": "Shader Detail",
        "desc_ru": "Low снижает нагрузку на GPU и убирает лишний блик на металле/оружии.",
        "desc_en": "Low eliminates distracting metallic glare and maximizes FPS.",
    },
    {
        "key": "setting.mat_antialias",
        "type": "enum",
        "default": "4",
        "options": [
            {"value": "0", "label_ru": "0 · Выкл (Off)", "label_en": "0 · None"},
            {"value": "2", "label_ru": "2 · 2x MSAA", "label_en": "2 · 2x MSAA"},
            {"value": "4", "label_ru": "4 · 4x MSAA (Pro)", "label_en": "4 · 4x MSAA (Pro)"},
            {"value": "8", "label_ru": "8 · 8x MSAA", "label_en": "8 · 8x MSAA"},
        ],
        "label_ru": "Сглаживание (MSAA)",
        "label_en": "Multisampling AA",
        "desc_ru": "4x MSAA убирает лестницы пикселей на 1280x960 без мыла FXAA.",
        "desc_en": "4x MSAA eliminates stair-stepping on 1280x960 without blurry post-AA.",
    },
    {
        "key": "setting.mat_forceaniso",
        "type": "enum",
        "default": "4",
        "options": [
            {"value": "1", "label_ru": "1 · Bilinear", "label_en": "1 · Bilinear"},
            {"value": "2", "label_ru": "2 · Trilinear", "label_en": "2 · Trilinear"},
            {"value": "4", "label_ru": "4 · Anisotropic 4x", "label_en": "4 · Anisotropic 4x"},
            {"value": "8", "label_ru": "8 · Anisotropic 8x", "label_en": "8 · Anisotropic 8x"},
            {"value": "16", "label_ru": "16 · Anisotropic 16x", "label_en": "16 · Anisotropic 16x"},
        ],
        "label_ru": "Фильтрация текстур",
        "label_en": "Texture Filtering",
        "desc_ru": "4x–8x делает разметку и поверхности под углом чёткими почти бесплатно.",
        "desc_en": "4x–8x keeps angled surfaces sharp with near-zero GPU cost.",
    },
    {
        "key": "setting.mat_queue_mode",
        "type": "enum",
        "default": "2",
        "options": [
            {"value": "-1", "label_ru": "-1 · Auto", "label_en": "-1 · Auto"},
            {"value": "2", "label_ru": "2 · Многоядерный (Multicore)", "label_en": "2 · Multicore Threading"},
        ],
        "label_ru": "Многоядерная обработка",
        "label_en": "Multicore Rendering",
        "desc_ru": "2 — критично для FPS; распределяет рендер по потокам CPU.",
        "desc_en": "2 is mandatory for high FPS — enables multicore worker rendering.",
    },
    {
        "key": "setting.mat_vsync",
        "type": "bool",
        "default": "0",
        "label_ru": "Вертикальная синхронизация",
        "label_en": "Wait for Vertical Sync",
        "desc_ru": "Строго 0 — V-Sync добавляет 20–40 мс задержки мыши.",
        "desc_en": "Strictly 0 — V-Sync adds severe input lag.",
    },
    {
        "key": "setting.mat_motion_blur_enabled",
        "type": "bool",
        "default": "0",
        "label_ru": "Размытие в движении",
        "label_en": "Motion Blur",
        "desc_ru": "Строго 0 — смазывает картинку при фликах.",
        "desc_en": "Strictly 0 — preserves flick clarity.",
    },
]


VIDEO_PRESETS: dict[str, dict[str, Any]] = {
    "pro_comp": {
        "name_ru": "Pro 4:3 Stretch (Tier-1)",
        "name_en": "Pro 4:3 Stretch (Tier-1)",
        "values": {
            "setting.defaultres": "1280",
            "setting.defaultresheight": "960",
            "setting.aspectratiomode": "0",
            "setting.fullscreen": "1",
            "setting.nowindowborder": "0",
            "setting.mat_monitorgamma": "1.6",
            "setting.csm_quality_level": "3",
            "setting.r_player_visibility_mode": "1",
            "setting.gpu_mem_level": "0",
            "setting.cpu_level": "0",
            "setting.gpu_level": "0",
            "setting.mat_antialias": "4",
            "setting.mat_forceaniso": "4",
            "setting.mat_queue_mode": "2",
            "setting.mat_vsync": "0",
            "setting.mat_motion_blur_enabled": "0",
        },
    },
    "max_fps": {
        "name_ru": "Максимум FPS (Potato/Low)",
        "name_en": "Maximum FPS (Low Latency)",
        "values": {
            "setting.defaultres": "1024",
            "setting.defaultresheight": "768",
            "setting.aspectratiomode": "0",
            "setting.fullscreen": "1",
            "setting.nowindowborder": "0",
            "setting.mat_monitorgamma": "1.6",
            "setting.csm_quality_level": "1",
            "setting.r_player_visibility_mode": "1",
            "setting.gpu_mem_level": "0",
            "setting.cpu_level": "0",
            "setting.gpu_level": "0",
            "setting.mat_antialias": "0",
            "setting.mat_forceaniso": "1",
            "setting.mat_queue_mode": "2",
            "setting.mat_vsync": "0",
            "setting.mat_motion_blur_enabled": "0",
        },
    },
    "native_1080": {
        "name_ru": "16:9 1080p Чёткий (Ropz-style)",
        "name_en": "16:9 1080p Crisp (Ropz-style)",
        "values": {
            "setting.defaultres": "1920",
            "setting.defaultresheight": "1080",
            "setting.aspectratiomode": "1",
            "setting.fullscreen": "1",
            "setting.nowindowborder": "0",
            "setting.mat_monitorgamma": "1.7",
            "setting.csm_quality_level": "3",
            "setting.r_player_visibility_mode": "1",
            "setting.gpu_mem_level": "1",
            "setting.cpu_level": "0",
            "setting.gpu_level": "0",
            "setting.mat_antialias": "4",
            "setting.mat_forceaniso": "8",
            "setting.mat_queue_mode": "2",
            "setting.mat_vsync": "0",
            "setting.mat_motion_blur_enabled": "0",
        },
    },
}


_KV_RE = re.compile(r'^\s*"([^"]+)"\s+"([^"]*)"\s*(?://.*)?$')


def default_video_values() -> dict[str, str]:
    """Return baseline VideoConfig dictionary."""
    out = {item["key"]: str(item["default"]) for item in VIDEO_CATALOG}
    out["VendorID"] = "4318"
    out["DeviceID"] = "0"
    out["setting.mem_level"] = "2"
    return out


def parse_video_txt(raw_text: str) -> dict[str, str]:
    """Parse Valve VideoConfig VDF into an ordered key -> value map."""
    values: dict[str, str] = {}
    for line in raw_text.splitlines():
        m = _KV_RE.match(line)
        if m:
            values[m.group(1)] = m.group(2)
    return values


def serialize_video_txt(
    values: dict[str, str],
    original_raw: str = "",
) -> str:
    """Patch existing video.txt in place (keeping hardware keys & comments) or emit clean VDF."""
    clean_vals = {str(k): str(v) for k, v in values.items()}
    if original_raw.strip():
        seen: set[str] = set()
        out_lines: list[str] = []
        close_idx = -1
        for idx, line in enumerate(original_raw.splitlines()):
            m = _KV_RE.match(line)
            if m:
                k = m.group(1)
                seen.add(k)
                if k in clean_vals:
                    out_lines.append(f'\t"{k}"\t\t"{clean_vals[k]}"')
                else:
                    out_lines.append(line)
            else:
                if line.strip() == "}":
                    close_idx = len(out_lines)
                out_lines.append(line)

        missing = [f'\t"{k}"\t\t"{v}"' for k, v in clean_vals.items() if k not in seen]
        if missing:
            if close_idx >= 0:
                out_lines[close_idx:close_idx] = missing
            else:
                out_lines.extend(missing)
        return "\n".join(out_lines) + "\n"

    merged = default_video_values()
    merged.update(clean_vals)
    lines = ['"VideoConfig"', "{"]
    for k, v in merged.items():
        lines.append(f'\t"{k}"\t\t"{v}"')
    lines.append("}")
    return "\n".join(lines) + "\n"


def diff_video_txt(old_vals: dict[str, str], new_vals: dict[str, str]) -> dict[str, Any]:
    """Compute human-readable diff summary between two video.txt key maps."""
    added: list[dict[str, str]] = []
    changed: list[dict[str, str]] = []
    for k, nv in new_vals.items():
        if k not in old_vals:
            added.append({"key": k, "new": nv})
        elif str(old_vals[k]) != str(nv):
            changed.append({"key": k, "old": str(old_vals[k]), "new": str(nv)})
    return {
        "changed_count": len(added) + len(changed),
        "added": added,
        "changed": changed,
    }
