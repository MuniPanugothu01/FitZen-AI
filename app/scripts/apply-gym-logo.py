from PIL import Image
from pathlib import Path

src_icon = Path(
    r"C:\Users\Dell\.cursor\projects\c-Users-Dell-FitZen-AI\assets\fitzen-gym-logo.jpg"
)
src_splash = Path(
    r"C:\Users\Dell\.cursor\projects\c-Users-Dell-FitZen-AI\assets\fitzen-gym-splash.jpg"
)
root = Path(__file__).resolve().parents[1] / "assets"
brand = root / "brand"
brand.mkdir(exist_ok=True)

icon = Image.open(src_icon).convert("RGBA")
splash = Image.open(src_splash).convert("RGBA")

icon_1024 = icon.resize((1024, 1024), Image.Resampling.LANCZOS)
icon_1024.save(root / "icon.png", optimize=True)
icon_1024.save(root / "android-icon-foreground.png", optimize=True)
icon_1024.save(brand / "logo-icon.png", optimize=True)
icon_1024.save(brand / "android-foreground.png", optimize=True)

icon_48 = icon.resize((48, 48), Image.Resampling.LANCZOS)
icon_48.save(root / "favicon.png", optimize=True)

splash_1024 = splash.resize((1024, 1024), Image.Resampling.LANCZOS)
splash_1024.save(root / "splash-icon.png", optimize=True)
splash_1024.save(brand / "splash-logo.png", optimize=True)

bg = Image.new("RGBA", (1024, 1024), (0, 0, 0, 255))
bg.save(root / "android-icon-background.png", optimize=True)

mono = icon_1024.copy()
pixels = mono.load()
for y in range(mono.height):
    for x in range(mono.width):
        r, g, b, a = pixels[x, y]
        lum = (r + g + b) / 3
        if lum < 40:
            pixels[x, y] = (0, 0, 0, 255)
        else:
            pixels[x, y] = (255, 255, 255, 255)
mono.save(root / "android-icon-monochrome.png", optimize=True)

print("updated icons + splash")
