"""Generate crisp architectural reticle icon (.ico and .png) for CALIBRE // 730."""

from pathlib import Path
from PIL import Image, ImageDraw


def generate_icons(assets_dir: Path) -> Path:
    """Render CALIBRE reticle icon at high resolution and export multi-size .ico + .png."""
    assets_dir.mkdir(parents=True, exist_ok=True)
    size = 256
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Rounded dark gunmetal chassis tile
    margin = 10
    radius = 46
    draw.rounded_rectangle(
        [margin, margin, size - margin, size - margin],
        radius=radius,
        fill=(20, 21, 23, 255),
        outline=(54, 58, 66, 255),
        width=4,
    )

    # Subtle inner recessed bezel
    bezel = 26
    draw.rounded_rectangle(
        [bezel, bezel, size - bezel, size - bezel],
        radius=32,
        fill=(14, 15, 17, 255),
        outline=(38, 41, 47, 255),
        width=2,
    )

    cx, cy = size // 2, size // 2

    # Subtle optical crosshair ring (cobalt slate)
    r_ring = 66
    draw.ellipse(
        [cx - r_ring, cy - r_ring, cx + r_ring, cy + r_ring],
        outline=(76, 163, 255, 170),
        width=4,
    )

    # Precision reticle ticks (crisp alabaster + amber accent top/bottom)
    gap = 22
    arm = 38
    thick = 9
    half_t = thick // 2

    # Left & Right (cool steel white)
    draw.rectangle([cx - gap - arm, cy - half_t, cx - gap, cy + half_t], fill=(236, 238, 240, 255))
    draw.rectangle([cx + gap, cy - half_t, cx + gap + arm, cy + half_t], fill=(236, 238, 240, 255))

    # Top & Bottom (Signal Amber)
    draw.rectangle([cx - half_t, cy - gap - arm, cx + half_t, cy - gap], fill=(255, 140, 42, 255))
    draw.rectangle([cx - half_t, cy + gap, cx + half_t, cy + gap + arm], fill=(255, 140, 42, 255))

    # Center Phosphor Mint precision dot
    dot_r = 7
    draw.ellipse([cx - dot_r, cy - dot_r, cx + dot_r, cy + dot_r], fill=(44, 229, 155, 255))

    png_path = assets_dir / "calibre.png"
    ico_path = assets_dir / "calibre.ico"
    img.save(png_path, format="PNG")
    img.save(
        ico_path,
        format="ICO",
        sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)],
    )
    return ico_path


if __name__ == "__main__":
    out = generate_icons(Path(__file__).resolve().parent.parent / "assets")
    print(f"Generated icons at {out}")
