#!/usr/bin/env python3
"""Build the PlainPage demo video from real screenshots of the app + narration.

Each segment is one screenshot (or a generated title/outro card) slowly pushed in while
the narration for that segment plays. Screenshots were taken of the local app
(tools/shots.py); the live copy is https://kim006z.github.io/plainpage/.

    python3 tools/build_video.py
"""
from __future__ import annotations

import pathlib
import subprocess

from PIL import Image, ImageDraw, ImageFont

W, H = 1920, 1080
FPS = 30

PAPER = (243, 238, 225)
INK = (24, 34, 46)
MUTED = (85, 96, 110)
GREEN = (14, 107, 92)
GREEN_LIGHT = (162, 226, 197)
CARD_BG = (12, 30, 27)
CREAM = (240, 247, 242)

ROOT = pathlib.Path(__file__).resolve().parents[1]
SHOTS = ROOT / "screenshots"
MEDIA = ROOT / "media"
OUT = MEDIA / "clips"

SANS_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
SANS = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"

CAPTION_H = 96


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def title_card() -> Image.Image:
    img = Image.new("RGB", (W, H), CARD_BG)
    d = ImageDraw.Draw(img)
    for i in range(60):
        a = 10 - i // 8
        d.rounded_rectangle([150 - i * 3, 170 - i * 3, 600 + i * 3, 620 + i * 3], radius=70 + i * 4,
                            outline=(18 + a, 62 + a, 52 + a), width=2)
    # brand mark: a page with a check badge
    d.rounded_rectangle([150, 196, 262, 324], radius=18, fill=CREAM)
    d.rounded_rectangle([172, 232, 236, 246], radius=6, fill=GREEN)
    d.rounded_rectangle([172, 266, 236, 273], radius=3, fill=(185, 174, 148))
    d.rounded_rectangle([172, 290, 216, 297], radius=3, fill=(185, 174, 148))
    d.ellipse([232, 272, 298, 338], fill=GREEN_LIGHT)
    d.line([(250, 306), (263, 319), (285, 291)], fill=CARD_BG, width=9, joint="curve")

    d.text((150, 430), "PlainPage", font=font(SANS_BOLD, 150), fill=CREAM)
    d.text((156, 616), "Paste a handout. Get a page everyone can read.", font=font(SANS_BOLD, 46), fill=GREEN_LIGHT)
    d.text((156, 700), "One HTML file · no account · no server · no network", font=font(SANS, 36), fill=(168, 196, 182))
    d.text((156, H - 110), "AccessED Hacks 2026  ·  kim006z.github.io/plainpage", font=font(SANS, 28), fill=(128, 160, 146))
    return img


def outro_card() -> Image.Image:
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 18, H], fill=GREEN)
    d.text((130, 150), "Try it now", font=font(SANS_BOLD, 44), fill=GREEN)
    d.text((130, 226), "kim006z.github.io/plainpage", font=font(SANS_BOLD, 82), fill=INK)
    d.text((130, 356), "github.com/kim006z/plainpage", font=font(SANS_BOLD, 52), fill=INK)
    d.text((130, 480), "79 tests · 479 assertions · GitHub Actions CI green", font=font(SANS, 40), fill=MUTED)
    d.text((130, 546), "Exported file: 1 network request — itself. No fonts, images or trackers.", font=font(SANS, 36), fill=MUTED)
    d.text((130, 612), "No server, no build step, no language model at runtime. MIT licence.", font=font(SANS, 34), fill=MUTED)
    d.text((130, 760), "Paste a handout. Get a page everyone can read.", font=font(SANS_BOLD, 56), fill=INK)
    return img


def shot_frame(path: pathlib.Path, caption: str) -> Image.Image:
    shot = Image.open(path).convert("RGB")
    shot = shot.crop((0, 0, shot.width, shot.height - 16))
    target_h = H - CAPTION_H
    scale = max(W / shot.width, target_h / shot.height)
    shot = shot.resize((round(shot.width * scale), round(shot.height * scale)), Image.LANCZOS)
    left = max(0, (shot.width - W) // 2)
    shot = shot.crop((left, 0, left + W, target_h))

    canvas = Image.new("RGB", (W, H), CARD_BG)
    canvas.paste(shot, (0, 0))
    d = ImageDraw.Draw(canvas)
    d.rectangle([0, target_h, W, H], fill=CARD_BG)
    d.rectangle([0, target_h, W, target_h + 4], fill=GREEN_LIGHT)
    d.text((54, target_h + 26), caption, font=font(SANS_BOLD, 34), fill=CREAM)
    return canvas


def audio_seconds(path: pathlib.Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        capture_output=True, text=True, check=True,
    )
    return float(out.stdout.strip())


def render_segment(index: int, image: Image.Image, audio: pathlib.Path, pad: float) -> pathlib.Path:
    OUT.mkdir(parents=True, exist_ok=True)
    still = OUT / f"segment-{index}.png"
    image.save(still)
    duration = audio_seconds(audio) + pad
    clip = OUT / f"segment-{index}.mp4"
    subprocess.run(
        [
            "ffmpeg", "-y", "-loop", "1", "-i", str(still), "-i", str(audio),
            "-t", f"{duration:.2f}",
            "-vf", "scale=2112:1188,zoompan=z='min(1+0.00014*on,1.05)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080:fps=30",
            "-af", f"adelay=280|280,apad=pad_dur={pad:.2f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "160k", "-shortest", str(clip),
        ],
        check=True, capture_output=True,
    )
    print(f"segment {index}: {duration:.1f}s  {audio.name}")
    return clip


def main() -> None:
    clips = []
    clips.append(render_segment(1, title_card(), MEDIA / "vo1.mp3", 1.4))
    clips.append(render_segment(2, shot_frame(SHOTS / "01-photosynthesis.png",
          "Before: a Grade 8 handout — reading grade 12.0, 7 sentences over 20 words, 0 headings"),
          MEDIA / "vo2.mp3", 0.8))
    clips.append(render_segment(3, shot_frame(SHOTS / "04-changes.png",
          "Barrier report and rebuild: 27 edits — every swap and split is listed so the teacher can check it"),
          MEDIA / "vo3.mp3", 0.8))
    clips.append(render_segment(4, shot_frame(SHOTS / "05-reading-controls.png",
          "The reading copy: one 9 KB file — text size, spacing, high contrast, read-aloud, offline"),
          MEDIA / "vo4.mp3", 0.8))
    clips.append(render_segment(5, shot_frame(SHOTS / "03-burns.png",
          "Another handout: reading grade 13.2 → 5.2, and the four bullets stay a list"),
          MEDIA / "vo5.mp3", 0.8))
    clips.append(render_segment(6, outro_card(), MEDIA / "vo6.mp3", 2.2))

    listing = OUT / "clips.txt"
    listing.write_text("".join(f"file '{clip.name}'\n" for clip in clips))
    final = MEDIA / "plainpage-demo.mp4"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(listing), "-c", "copy", str(final)],
        check=True, capture_output=True,
    )
    print("wrote", final, f"{audio_seconds(final):.1f}s")


if __name__ == "__main__":
    main()
