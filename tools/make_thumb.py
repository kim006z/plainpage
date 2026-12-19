#!/usr/bin/env python3
"""1350x900 (3:2) Devpost thumbnail for PlainPage, drawn from the live screenshot."""
from __future__ import annotations

import pathlib

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
SHOTS = ROOT / "screenshots"
OUT = ROOT / "docs" / "thumbnail.png"
W, H = 1350, 900

PAPER = (243, 238, 225)
CARD = (255, 253, 247)
INK = (24, 34, 46)
GREEN = (14, 107, 92)
GREEN_DARK = (10, 79, 68)
GREEN_SOFT = (220, 239, 233)
MUTED = (85, 96, 110)
LINE = (216, 208, 189)

SANS_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
SANS = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def main() -> None:
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    # brand mark: a page with a check badge
    d.rounded_rectangle([64, 54, 112, 112], radius=10, fill=CARD, outline=INK, width=3)
    d.rounded_rectangle([72, 68, 100, 73], radius=2, fill=GREEN)
    d.rounded_rectangle([72, 81, 100, 84], radius=1, fill=LINE)
    d.rounded_rectangle([72, 91, 90, 94], radius=1, fill=LINE)
    d.ellipse([92, 86, 124, 118], fill=GREEN)
    d.line([(100, 102), (106, 108), (117, 95)], fill=(255, 255, 255), width=4, joint="curve")

    d.text((134, 62), "PlainPage", font=font(SANS_BOLD, 52), fill=INK)
    d.text((136, 122), "handout → accessible lesson", font=font(SANS, 22), fill=MUTED)

    d.text((64, 190), "Paste a handout.", font=font(SANS_BOLD, 62), fill=INK)
    d.text((64, 262), "Get a page everyone", font=font(SANS_BOLD, 62), fill=INK)
    d.text((64, 334), "can read.", font=font(SANS_BOLD, 62), fill=GREEN)

    stats = [
        ("12.0 → 8.3", "reading grade, Grade 8 photosynthesis handout"),
        ("7 → 0", "sentences over 20 words"),
        ("0 → 4", "headings a screen reader can jump to"),
        ("9", "words explained in the glossary"),
    ]
    y = 442
    for big, label in stats:
        d.rounded_rectangle([64, y + 4, 71, y + 62], radius=3, fill=GREEN)
        d.text((88, y), big, font=font(SANS_BOLD, 40), fill=GREEN_DARK)
        d.text((88, y + 46), label, font=font(SANS, 21), fill=MUTED)
        y += 100

    d.text((64, H - 58), "one HTML file · 0 network requests · text size · contrast · read-aloud · offline",
           font=font(SANS, 20), fill=MUTED)

    # reading-copy screenshot on the right
    shot = Image.open(SHOTS / "01-photosynthesis.png").convert("RGB")
    crop = shot.crop((727, 88, 1414, 905))          # the preview column of the live app
    cw = 596
    ch = int(crop.height * cw / crop.width)
    crop = crop.resize((cw, ch), Image.LANCZOS)
    sx, sy = 694, 62
    d.rounded_rectangle([sx - 14, sy - 14, sx + cw + 14, sy + ch + 14], radius=22, fill=(24, 34, 46))
    img.paste(crop, (sx, sy))
    d.rectangle([0, H - 18, W, H], fill=GREEN)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT)
    print("wrote", OUT, img.size)


if __name__ == "__main__":
    main()
