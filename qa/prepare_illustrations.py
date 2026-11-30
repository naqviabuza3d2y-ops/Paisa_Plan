"""Prepare compact transparent WebP derivatives; leave the supplied PNGs intact."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
original = root / 'Illustrations'
output = root / 'src' / 'illustrations'
output.mkdir(exist_ok=True)
names = {
    'wallet': 'Glossy Green Card Wallet Icon.png',
    **{name: f'paisa-{name}.png' for name in (
        'calendar-reminder', 'empty-history', 'expense-list', 'expense-recording',
        'financial-growth', 'financial-report', 'notification-bell', 'receipt-attachment',
        'savings-pot', 'savings-target', 'shared-expenses', 'success', 'voice-entry', 'warning'
    )},
}
identity_art = {'wallet', 'expense-list', 'financial-growth', 'savings-target', 'voice-entry'}
for name, filename in names.items():
    with Image.open(original / filename) as source:
        art = source.convert('RGBA')
        alpha = art.getchannel('A')
        bounds = alpha.point(lambda value: 255 if value >= 14 else 0).getbbox() or art.getbbox()
        if bounds:
            left, top, right, bottom = bounds
            pad = 18
            art = art.crop((max(0, left - pad), max(0, top - pad),
                            min(art.width, right + pad), min(art.height, bottom + pad)))
        art.thumbnail((480, 480), Image.Resampling.LANCZOS)
        art.save(output / f'{name}.webp', 'WEBP', lossless=name in identity_art, quality=90, method=6)



