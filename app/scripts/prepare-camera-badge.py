from PIL import Image
from pathlib import Path

src = Path(
    r"C:\Users\Dell\.cursor\projects\c-Users-Dell-FitZen-AI\assets\edit-profile-camera-badge.jpg"
)
out_dir = Path(__file__).resolve().parents[1] / "assets" / "images" / "profile"
out_dir.mkdir(parents=True, exist_ok=True)

img = Image.open(src).convert("RGBA")
pixels = img.load()
w, h = img.size

# Make near-black background transparent so only the lime badge remains.
for y in range(h):
    for x in range(w):
        r, g, b, a = pixels[x, y]
        if r < 35 and g < 35 and b < 35:
            pixels[x, y] = (0, 0, 0, 0)

# Crop to content bounds with a little padding.
bbox = img.getbbox()
if bbox:
    pad = 8
    left = max(0, bbox[0] - pad)
    top = max(0, bbox[1] - pad)
    right = min(w, bbox[2] + pad)
    bottom = min(h, bbox[3] + pad)
    img = img.crop((left, top, right, bottom))

img = img.resize((128, 128), Image.Resampling.LANCZOS)
img.save(out_dir / "camera-badge.png", optimize=True)
print("saved camera-badge.png")
