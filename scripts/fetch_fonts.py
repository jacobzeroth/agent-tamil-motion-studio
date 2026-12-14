"""Download the local font set used by the studio and Remotion renders.

Fonts are vendored so previews and renders are deterministic and work offline.
- Inter (Latin UI + English technical terms)
- Noto Sans Tamil (Tamil narration, headings, subtitles)
- JetBrains Mono (timecode, frame labels, code)
"""
from pathlib import Path
import re
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
FONT_DIR = ROOT / "public" / "fonts"
FONT_DIR.mkdir(parents=True, exist_ok=True)

CSS_URL = (
    "https://fonts.googleapis.com/css2"
    "?family=Inter:wght@100..900"
    "&family=JetBrains+Mono:wght@400..700"
    "&family=Noto+Sans+Tamil:wght@100..900"
    "&display=swap"
)
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

TARGETS = {
    "Inter": ("inter", "latin"),
    "Noto Sans Tamil": ("noto-sans-tamil", "tamil"),
    "JetBrains Mono": ("jetbrains-mono", "latin"),
}


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=45) as response:
        return response.read()


def main() -> None:
    css = fetch(CSS_URL).decode("utf-8")
    blocks = re.split(r"/\*\s*([a-z0-9-]+)\s*\*/", css)
    # blocks: [pre, subset, body, subset, body, ...]
    found: dict[tuple[str, str], str] = {}
    for i in range(1, len(blocks) - 1, 2):
        subset, body = blocks[i], blocks[i + 1]
        family = re.search(r"font-family:\s*'([^']+)'", body)
        url = re.search(r"url\((https://[^)]+\.woff2)\)", body)
        if family and url:
            found[(family.group(1), subset)] = url.group(1)

    for family, (slug, subset) in TARGETS.items():
        url = found.get((family, subset))
        if not url:
            raise SystemExit(f"Could not find {family} / {subset} in Google Fonts CSS")
        dest = FONT_DIR / f"{slug}.woff2"
        dest.write_bytes(fetch(url))
        print(f"{dest.relative_to(ROOT)}  {dest.stat().st_size / 1024:.0f} KB")

    css_out = """/* Vendored Google Fonts. See scripts/fetch_fonts.py */
@font-face{font-family:'Inter';font-style:normal;font-weight:100 900;font-display:block;src:url('/fonts/inter.woff2') format('woff2')}
@font-face{font-family:'Noto Sans Tamil';font-style:normal;font-weight:100 900;font-display:block;src:url('/fonts/noto-sans-tamil.woff2') format('woff2')}
@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400 700;font-display:block;src:url('/fonts/jetbrains-mono.woff2') format('woff2')}
"""
    (ROOT / "src" / "fonts.css").parent.mkdir(parents=True, exist_ok=True)
    (ROOT / "src" / "fonts.css").write_text(css_out, encoding="utf-8")
    print("wrote src/fonts.css")


if __name__ == "__main__":
    main()
