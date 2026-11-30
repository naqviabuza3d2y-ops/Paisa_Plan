"""Compare the five displayed illustrations with the supplied PNGs and render a review sheet."""
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
source = root / "Illustrations"
optimized = root / "src" / "illustrations"
screens = root / ".qa-artifacts"
checks = [
    ("Wallet logo", "Glossy Green Card Wallet Icon.png", "wallet", "current-original-wallet.png"),
    ("Track spending", "paisa-expense-list.png", "expense-list", "current-original-expense-list.png"),
    ("See your progress", "paisa-financial-growth.png", "financial-growth", "current-original-financial-growth.png"),
    ("Set savings goals", "paisa-savings-target.png", "savings-target", "current-original-savings-target.png"),
    ("Record by voice", "paisa-voice-entry.png", "voice-entry", "current-original-voice-entry.png"),
]
canvas = Image.new("RGB", (960, 724), "#eef4ee")
draw = ImageDraw.Draw(canvas)
for index, (label, filename, asset, screenshot) in enumerate(checks):
    original = Image.open(source / filename).convert("RGBA")
    alpha = original.getchannel("A")
    bounds = alpha.point(lambda value: 255 if value >= 14 else 0).getbbox()
    assert bounds is not None, filename
    left, top, right, bottom = bounds
    prepared = original.crop((max(0, left - 18), max(0, top - 18),
                              min(original.width, right + 18), min(original.height, bottom + 18)))
    prepared.thumbnail((480, 480), Image.Resampling.LANCZOS)
    live_asset = Image.open(optimized / f"{asset}.webp").convert("RGBA")
    assert prepared.size == live_asset.size, filename
    assert all(a == b or (a[3] == 0 and b[3] == 0)
               for a, b in zip(prepared.get_flattened_data(), live_asset.get_flattened_data())), filename
    x = index % 3 * 320
    y = index // 3 * 362
    draw.text((x + 13, y + 9), label, fill="#11331f")
    draw.text((x + 15, y + 45), "Supplied PNG", fill="#11331f")
    draw.text((x + 160, y + 26), "Rendered in app", fill="#11331f")
    draw.rounded_rectangle((x + 11, y + 65, x + 144, y + 214), 9, fill="#151c18")
    thumb = original.crop(bounds)
    thumb.thumbnail((115, 128), Image.Resampling.LANCZOS)
    canvas.paste(thumb, (x + 77 - thumb.width // 2, y + 139 - thumb.height // 2), thumb)
    screen = Image.open(screens / screenshot).convert("RGB")
    screen.thumbnail((151, 315), Image.Resampling.LANCZOS)
    canvas.paste(screen, (x + 156, y + 42))
canvas.save(screens / "onboarding-originals-comparison.png")
print("Verified the visible pixels in all five display assets and saved the side-by-side comparison.")



