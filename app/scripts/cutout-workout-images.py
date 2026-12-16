"""Make near-background studio grey transparent so athletes sit as cutouts on cards."""

from pathlib import Path
from PIL import Image

SRC_DIR = Path(__file__).resolve().parents[1] / "assets" / "images" / "workout"
FILES = [
    "day1-biceps.jpg",
    "day2-recovery.jpg",
    "day3-biceps.jpg",
    "day4-legs.jpg",
    "day5-shoulders.jpg",
    "day6-cardio.jpg",
]


def cutout(path: Path) -> Path:
    img = Image.open(path).convert("RGBA")
    pixels = img.load()
    w, h = img.size

    # Sample corners to estimate studio background color.
    samples = [
        pixels[2, 2],
        pixels[w - 3, 2],
        pixels[2, h - 3],
        pixels[w - 3, h - 3],
        pixels[w // 2, 2],
    ]
    br = sum(p[0] for p in samples) / len(samples)
    bg = sum(p[1] for p in samples) / len(samples)
    bb = sum(p[2] for p in samples) / len(samples)

    for y in range(h):
        for x in range(w):
            r, g, b, a = pixels[x, y]
            dist = abs(r - br) + abs(g - bg) + abs(b - bb)
            # Soften edges: farther from bg stays opaque.
            if dist < 48:
                pixels[x, y] = (r, g, b, 0)
            elif dist < 78:
                alpha = int(255 * (dist - 48) / 30)
                pixels[x, y] = (r, g, b, alpha)

    out = path.with_suffix(".png")
    # Trim empty edges a bit, keep subject tight.
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    img.save(out, optimize=True)
    print(f"wrote {out.name}")
    return out


def main() -> None:
    for name in FILES:
        path = SRC_DIR / name
        if path.exists():
            cutout(path)
        else:
            print(f"missing {name}")


if __name__ == "__main__":
    main()
