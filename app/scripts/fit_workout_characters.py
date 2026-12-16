from pathlib import Path

from PIL import Image
from rembg import remove

src_dir = Path(r"C:\Users\Dell\.cursor\projects\c-Users-Dell-FitZen-AI\assets")
out_dir = Path(__file__).resolve().parents[1] / "assets" / "images" / "activity"
out_dir.mkdir(parents=True, exist_ok=True)

TARGET = (280, 340)

JOBS = [
    ("strength-plan-1.jpg", "plan-1-character.png"),
    ("strength-plan-1b.jpg", "plan-1-stack-a.png"),
    ("strength-plan-1.jpg", "plan-1-stack-b.png"),  # zoomed crop below
    ("light-plan-2.jpg", "plan-2-character.png"),
    ("light-plan-2b.jpg", "plan-2-stack-a.png"),
    ("light-plan-2.jpg", "plan-2-stack-b.png"),
    ("strength-plan-3.jpg", "plan-3-character.png"),
    ("strength-plan-1b.jpg", "plan-3-stack-a.png"),
    ("strength-plan-3.jpg", "plan-3-stack-b.png"),
]


def fit(cut: Image.Image, zoom: float = 1.08) -> Image.Image:
    bbox = cut.getbbox()
    if bbox:
        cut = cut.crop(bbox)
    tw, th = TARGET
    scale = min(tw / cut.width, th / cut.height) * zoom
    nw, nh = max(1, int(cut.width * scale)), max(1, int(cut.height * scale))
    resized = cut.resize((nw, nh), Image.Resampling.LANCZOS)
    if nw > tw or nh > th:
        left = max(0, (nw - tw) // 2)
        top = max(0, nh - th)
        return resized.crop((left, top, left + tw, top + th))
    canvas = Image.new("RGBA", TARGET, (0, 0, 0, 0))
    x = (tw - nw) // 2
    y = th - nh
    canvas.paste(resized, (x, max(0, y)), resized)
    return canvas


cache: dict[str, Image.Image] = {}

for src_name, out_name in JOBS:
    if src_name not in cache:
        img = Image.open(src_dir / src_name).convert("RGBA")
        cache[src_name] = remove(img)
        print(f"cutout {src_name}")

    zoom = 1.16 if out_name.endswith("stack-b.png") else 1.08
    # plan-1-stack-b gets a tighter alternate crop
    if out_name == "plan-1-stack-b.png":
        zoom = 1.2
    canvas = fit(cache[src_name].copy(), zoom=zoom)
    out = out_dir / out_name
    canvas.save(out, "PNG")
    print(f"wrote {out.name} {canvas.size} alpha={canvas.split()[-1].getextrema()}")

print("done")
