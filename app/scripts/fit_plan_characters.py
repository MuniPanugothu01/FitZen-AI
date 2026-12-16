from pathlib import Path

from PIL import Image
from rembg import remove

src_dir = Path(r"C:\Users\Dell\.cursor\projects\c-Users-Dell-FitZen-AI\assets")
out_dir = Path(__file__).resolve().parents[1] / "assets" / "images" / "activity"
out_dir.mkdir(parents=True, exist_ok=True)

TARGET = (280, 340)


def process(src_name: str, out_name: str, crop_bias: str = "bottom") -> Image.Image:
    src = src_dir / src_name
    img = Image.open(src).convert("RGBA")
    cut = remove(img)
    bbox = cut.getbbox()
    if bbox:
        cut = cut.crop(bbox)

    tw, th = TARGET
    scale = min(tw / cut.width, th / cut.height) * 1.08
    nw, nh = max(1, int(cut.width * scale)), max(1, int(cut.height * scale))
    resized = cut.resize((nw, nh), Image.Resampling.LANCZOS)

    if nw > tw or nh > th:
        left = max(0, (nw - tw) // 2)
        top = max(0, nh - th) if crop_bias == "bottom" else max(0, (nh - th) // 2)
        canvas = resized.crop((left, top, left + tw, top + th))
    else:
        canvas = Image.new("RGBA", TARGET, (0, 0, 0, 0))
        x = (tw - nw) // 2
        y = th - nh if crop_bias == "bottom" else (th - nh) // 2
        canvas.paste(resized, (x, max(0, y)), resized)

    out = out_dir / out_name
    canvas.save(out, "PNG")
    print(f"wrote {out} size={canvas.size} bbox={canvas.getbbox()}")
    return canvas


p1 = process("plan-1-character-new.jpg", "plan-1-character.png", "bottom")
process("plan-2-character-new.jpg", "plan-2-character.png", "bottom")
process("plan-3-character-new.jpg", "plan-3-character.png", "bottom")

# stack-a: same as plan 1
p1.save(out_dir / "plan-1-stack-a.png", "PNG")

# stack-b: tighter zoom crop
src = Image.open(src_dir / "plan-1-character-new.jpg").convert("RGBA")
cut = remove(src)
bbox = cut.getbbox()
if bbox:
    cut = cut.crop(bbox)
tw, th = TARGET
scale = min(tw / cut.width, th / cut.height) * 1.18
nw, nh = int(cut.width * scale), int(cut.height * scale)
resized = cut.resize((nw, nh), Image.Resampling.LANCZOS)
left = max(0, (nw - tw) // 2 + 12)
top = max(0, nh - th)
stack_b = resized.crop((left, top, left + tw, top + th))
stack_b.save(out_dir / "plan-1-stack-b.png", "PNG")
print("stack variants done")

for f in sorted(out_dir.glob("plan-*-*.png")):
    im = Image.open(f)
    print(f.name, im.size, im.mode)
