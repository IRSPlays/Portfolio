"""Turn art-source/ into web-ready assets in public/art.

Run:  python -I scripts/optimize_assets.py
- cuts the white background out of the full-body ref and chibi sticker (flood fill from the edges)
- resizes + converts everything to WebP
- converts the heavy GIFs to animated WebP (pixel art kept crisp)
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageSequence

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art-source"
OUT = ROOT / "public" / "art"
OUT.mkdir(parents=True, exist_ok=True)


def fit(im: Image.Image, max_side: int) -> Image.Image:
    im = im.copy()
    im.thumbnail((max_side, max_side), Image.LANCZOS)
    return im


def save(im: Image.Image, name: str, q: int = 82):
    p = OUT / f"{name}.webp"
    im.save(p, "WEBP", quality=q, method=6)
    print(f"{p.name:34s} {im.size}  {p.stat().st_size // 1024} KB")


def cutout_white(path: Path, thresh: int = 32, seeds=()) -> Image.Image:
    """Flood fill the near-white background from every border pixel; return RGBA."""
    im = Image.open(path).convert("RGB")
    w, h = im.size
    work = im.copy()
    marker = (255, 0, 255)
    draw_pts = [(x, 0) for x in range(0, w, 16)] + [(x, h - 1) for x in range(0, w, 16)]
    draw_pts += [(0, y) for y in range(0, h, 16)] + [(w - 1, y) for y in range(0, h, 16)]
    for pt in draw_pts:
        px = work.getpixel(pt)
        if px != marker and min(px) > 225:
            ImageDraw.floodfill(work, pt, marker, thresh=thresh)
    for pt in seeds:
        if work.getpixel(pt) != marker:
            ImageDraw.floodfill(work, pt, marker, thresh=thresh)
    # enclosed white pockets (e.g. between leg and tail): clear any large near-white region
    min_area = int(w * h * 0.004)
    tmp = (0, 255, 1)
    for y in range(0, h, 24):
        for x in range(0, w, 24):
            px = work.getpixel((x, y))
            if px in (marker, tmp) or min(px) <= 235:
                continue
            ImageDraw.floodfill(work, (x, y), tmp, thresh=thresh)
            area = dict((c, n) for n, c in work.getcolors(w * h)).get(tmp, 0)
            ImageDraw.floodfill(work, (x, y), marker if area >= min_area else (254, 254, 253), thresh=0)
    # mask = everything not marker
    r, g, b = work.split()
    mask = Image.eval(Image.merge("RGB", (r, g, b)).convert("L"), lambda v: 255)
    px = work.load()
    m = mask.load()
    for y in range(h):
        for x in range(w):
            if px[x, y] == marker:
                m[x, y] = 0
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = im.convert("RGBA")
    out.putalpha(mask)
    return out


def anim(path: Path, name: str, max_side: int | None = None, pixel=True):
    im = Image.open(path)
    frames, durs = [], []
    for fr in ImageSequence.Iterator(im):
        f = fr.convert("RGBA")
        if max_side and max(f.size) > max_side:
            f.thumbnail((max_side, max_side), Image.NEAREST if pixel else Image.LANCZOS)
        frames.append(f)
        durs.append(fr.info.get("duration", 80))
    p = OUT / f"{name}.webp"
    frames[0].save(p, "WEBP", save_all=True, append_images=frames[1:], duration=durs, loop=0,
                   lossless=pixel, quality=80, method=4)
    print(f"{p.name:34s} anim {len(frames)}f  {p.stat().st_size // 1024} KB")


# --- big illustrations -------------------------------------------------------
save(fit(Image.open(SRC / "Cypher Wallpaper.jpg"), 2400), "wallpaper", 80)
save(fit(Image.open(SRC / "Cypher Wallpaper.jpg"), 900), "wallpaper-sm", 70)
save(fit(cutout_white(SRC / "cypher-fullbody.jpg", seeds=[(1125, 1910), (1112, 1830)]), 1800), "cypher-fullbody", 86)
save(fit(cutout_white(SRC / "Chibi_sticker_looking_upward_2K_20261016181827.jpg", 20), 900), "chibi", 86)
save(fit(Image.open(SRC / "haziq-portrait.png"), 900), "haziq", 84)
save(fit(Image.open(SRC / "cypher" / "pfp.jpg"), 512), "pfp", 84)

# --- expression heads (already transparent) ----------------------------------
for f in sorted((SRC / "cypher").glob("*.png")):
    im = Image.open(f).convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    save(fit(im, 520), f"head-{f.stem}", 84)

# --- GitHub photos / screenshots --------------------------------------------
gh = SRC / "gh"
for f in sorted(gh.glob("*.jpg")) + sorted(gh.glob("*.png")):
    im = Image.open(f)
    im = im.convert("RGBA") if im.mode in ("RGBA", "P") else im.convert("RGB")
    save(fit(im, 1600), f.stem, 82)

for f in sorted(gh.glob("*.gif")):
    pixel = f.stem.startswith("cypher") or f.stem == "cyph-face"
    anim(f, f.stem, None if pixel else 800, pixel=pixel)

# --- real project media (repo files + live-site screenshots) ----------------
REAL = OUT / "real"
REAL.mkdir(exist_ok=True)
for folder in ("repos", "sites"):
    for f in sorted((SRC / folder).glob("*.*")):
        im = Image.open(f)
        im = im.convert("RGBA") if im.mode in ("RGBA", "P", "LA") else im.convert("RGB")
        im = fit(im, 1600)
        p = REAL / f"{f.stem}.webp"
        im.save(p, "WEBP", quality=80, method=6)
        print(f"real/{p.name:30s} {im.size}  {p.stat().st_size // 1024} KB")
