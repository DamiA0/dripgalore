# Creates DripGalore's app icons in public/icons. Run once: py scripts/make_icons.py
import os
from PIL import Image, ImageDraw

OUT = "public/icons"
os.makedirs(OUT, exist_ok=True)
INK, LIME = (17, 17, 17), (198, 255, 61)

def drop(draw, cx, cy, r, colour):
    # A water drop: a circle with a triangle on top
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=colour)
    draw.polygon([(cx, cy - r * 2.1), (cx - r * 0.93, cy - r * 0.37), (cx + r * 0.93, cy - r * 0.37)], fill=colour)

def make(size, name, scale=1.0, rounded=False):
    big = size * 4  # draw large, then shrink for smooth edges
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0) if rounded else INK + (255,))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * 0.22), fill=INK)
    r = big * 0.22 * scale
    cx, cy = big / 2, big * 0.5 + r * 0.55
    drop(d, cx, cy, r, LIME)
    # small shine line inside the drop
    w = max(2, int(big * 0.025 * scale))
    d.arc([cx - r * 0.6, cy - r * 0.6, cx + r * 0.6, cy + r * 0.6], start=100, end=170, fill=INK, width=w)
    img.resize((size, size), Image.LANCZOS).save(f"{OUT}/{name}")
    print("made", name)

make(192, "icon-192.png", rounded=True)
make(512, "icon-512.png", rounded=True)
make(512, "maskable-512.png", scale=0.8)   # extra padding so phones can crop it safely
make(180, "apple-touch-icon.png")