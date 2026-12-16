from pathlib import Path

from PIL import Image
from rembg import remove

src_dir = Path(r"C:\Users\Dell\.cursor\projects\c-Users-Dell-FitZen-AI\assets")
out_dir = Path(__file__).resolve().parents[1] / "assets" / "images" / "activity"
out_dir.mkdir(parents=True, exist_ok=True)

TARGET = (300, 380)
# Keep character smaller than canvas so card slot never clips edges
PAD = 0.16

JOBS = [
    ("fit-strength-1.jpg", "plan-1-character.png"),
    ("fit-strength-1b.jpg", "plan-1-stack-a.png"),
    ("fit-strength-1.jpg", "plan-1-stack-b.png"),
    ("fit-light-2.jpg", "plan-2-character.png"),
    ("fit-light-2b.jpg", "plan-2-stack-a.png"),
    ("fit-light-2.jpg", "plan-2-stack-b.png"),
    ("fit-strength-3.jpg", "plan-3-character.png"),
    ("fit-strength-1b.jpg", "plan-3-stack-a.png"),
    ("fit-strength-3.jpg", "plan-3-stack-b.png"),
]

cache: dict[str, Image.Image] = {}


def fit(cut: Image.Image, zoom: float = 1.0) -> Image.Image:
    bbox = cut.getbbox()
    if bbox:
        cut = cut.crop(bbox)
    tw, th = TARGET
    max_w = int(tw * (1 - PAD * 2) / zoom)
    max_h = int(th * (1 - PAD * 2) / zoom)
    scale = min(max_w / cut.width, max_h / cut.height)
    nw = max(1, int(cut.width * scale))
    nh = max(1, int(cut.height * scale))
    resized = cut.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", TARGET, (0, 0, 0, 0))
    x = (tw - nw) // 2
    y = (th - nh) // 2
    canvas.paste(resized, (x, y), resized)
    return canvas


for src_name, out_name in JOBS:
    if src_name not in cache:
        img = Image.open(src_dir / src_name).convert("RGBA")
        cache[src_name] = remove(img)
        print("cutout", src_name)

    zoom = 1.08 if out_name.endswith("stack-b.png") else 1.0
    canvas = fit(cache[src_name].copy(), zoom=zoom)
    out = out_dir / out_name
    canvas.save(out, "PNG")
    bbox = canvas.getbbox()
    print(
        f"wrote {out_name} size={canvas.size} content_bbox={bbox} "
        f"margins LRTB="
        f"{bbox[0]},{TARGET[0]-bbox[2]},{bbox[1]},{TARGET[1]-bbox[3]}"
    )

print("done")
