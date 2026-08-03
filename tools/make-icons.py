"""產生 PWA 圖示。執行：python tools/make-icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BG = (26, 26, 26)
FG = (255, 255, 255)
TEXT = "記"
SIZES = [180, 192, 512]
FONT_CANDIDATES = [
    r"C:\Windows\Fonts\msjh.ttc",
    r"C:\Windows\Fonts\msjhbd.ttc",
    r"C:\Windows\Fonts\simhei.ttf",
]

out_dir = Path(__file__).resolve().parent.parent / "icons"
out_dir.mkdir(exist_ok=True)


def load_font(size):
    for path in FONT_CANDIDATES:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    raise SystemExit("找不到可用的中文字型，請調整 FONT_CANDIDATES")


for size in SIZES:
    img = Image.new("RGB", (size, size), BG)
    draw = ImageDraw.Draw(img)
    font = load_font(int(size * 0.56))
    box = draw.textbbox((0, 0), TEXT, font=font)
    x = (size - (box[2] - box[0])) / 2 - box[0]
    y = (size - (box[3] - box[1])) / 2 - box[1]
    draw.text((x, y), TEXT, font=font, fill=FG)
    path = out_dir / f"icon-{size}.png"
    img.save(path, "PNG")
    print(f"寫入 {path}")
