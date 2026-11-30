"""Extract the artwork and physical bezel from the supplied PaisaPlan recording."""
from pathlib import Path
import sys

import cv2
from PIL import Image, ImageDraw

project = Path(__file__).resolve().parent.parent
source = Path(sys.argv[1])
assets = project / "src" / "reference"
assets.mkdir(exist_ok=True)
qa = project / ".qa-artifacts" / "reference"
qa.mkdir(parents=True, exist_ok=True)

video = cv2.VideoCapture(str(source))
fps = video.get(cv2.CAP_PROP_FPS)

def frame(seconds):
    video.set(cv2.CAP_PROP_POS_FRAMES, round(seconds * fps))
    ok, values = video.read()
    if not ok:
        raise RuntimeError(f"Cannot read frame at {seconds} seconds")
    return Image.fromarray(cv2.cvtColor(values, cv2.COLOR_BGR2RGB))

def crop(seconds, rectangle, name):
    frame(seconds).crop(rectangle).save(assets / name)

for title, time in {"onboarding": 2, "setup": 20, "home": 23, "expense": 25.5,
                    "voice": 31, "review": 33.5, "history": 40, "budgets": 50, "budget": 56,
                    "goals": 69.5, "more": 87, "shared": 88, "upcoming": 91,
                    "reports": 99, "settings": 125.5, "accessibility": 105, "help": 118}.items():
    frame(time).save(qa / f"{title}.png")

for name, time in [("receipt", 2), ("growth", 5.7), ("target", 10.5), ("microphone", 17.7)]:
    crop(time, (115, 101, 230, 225), f"{name}.png")
def crop_on_paper(seconds, rectangle, name):
    image = frame(seconds).crop(rectangle).convert("RGBA")
    pixels = image.load()
    for y in range(image.height):
        for x in range(image.width):
            red, green, blue, _ = pixels[x, y]
            distance = max(abs(red - 245), abs(green - 245), abs(blue - 242))
            alpha = max(0, min(255, (distance - 7) * 23))
            pixels[x, y] = red, green, blue, alpha
    image.save(assets / name)

crop_on_paper(23, (38, 44, 58, 65), "mark.png")
crop_on_paper(81, (41, 85, 84, 132), "savings.png")
crop(32.2, (109, 220, 240, 360), "checking.png")

body = frame(2).convert("RGBA")
scale = 4
mask = Image.new("L", (346 * scale, 702 * scale))
draw = ImageDraw.Draw(mask)
def round_mask(box, radius, color):
    draw.rounded_rectangle(tuple(round(x * scale) for x in box), radius=radius * scale, fill=color)

round_mask((3, 3, 342, 699), 55, 255)
round_mask((20, 17, 326, 685), 45, 0)
body.putalpha(mask.resize(body.size, Image.Resampling.LANCZOS))
body.save(assets / "phone-frame.png")
video.release()





