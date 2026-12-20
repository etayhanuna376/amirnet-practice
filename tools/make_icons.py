"""Generate PWA icons (run once): python tools/make_icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "icons"
OUT.mkdir(exist_ok=True)
FONT = "C:/Windows/Fonts/arialbd.ttf"


def icon(size, maskable=False, radius_ratio=0.22):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    bg = (67, 56, 202, 255)
    if maskable:
        d.rectangle([0, 0, size, size], fill=bg)
        scale = 0.62
    else:
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * radius_ratio), fill=bg)
        scale = 0.78
    font = ImageFont.truetype(FONT, int(size * 0.52 * scale))
    text = "A+"
    box = d.textbbox((0, 0), text, font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    d.text(((size - w) / 2 - box[0], (size - h) / 2 - box[1] - size * 0.03), text, font=font, fill="white")
    # small underline accent
    bw = int(size * 0.34 * scale / 0.78)
    y = int(size * (0.5 + 0.25 * scale))
    d.rounded_rectangle([(size - bw) // 2, y, (size + bw) // 2, y + max(2, size // 40)], radius=size // 80, fill=(250, 204, 21, 255))
    return img


icon(192).save(OUT / "icon-192.png")
icon(512).save(OUT / "icon-512.png")
icon(512, maskable=True).save(OUT / "icon-maskable-512.png")
# apple-touch-icon: opaque square, iOS rounds it itself
icon(180, maskable=True).save(OUT / "apple-touch-icon.png")
print("icons written to", OUT)
