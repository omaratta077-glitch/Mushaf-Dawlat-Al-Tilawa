"""Use the AL-ATTA Media (Tawasol) mushaf pages in Dawlat Al-Tilawa.

Pages are the same vector SVG pages served by Tawasol at
/knowledge/generated/mushaf/NNN.svg with mushaf/index.json (edition:
Madina mushaf, Hafs; per-page width/height, ayah end markers, surah
headers, SHA-256 of each gzipped asset). Each SVG is verified against
the index hash, rasterised to the app's 800x1294 page canvas, surah
header names are drawn like Tawasol does, and ayah touch zones are
derived from the index markers so they sit over their ayahs.
"""
from pathlib import Path
import gzip, io, json, os, urllib.request, hashlib

root = Path(__file__).resolve().parent
assets = root / 'assets'
BASE = os.environ.get(
    'TAWASOL_MUSHAF_BASE',
    'https://tawasol-alatta.omaratta077-4fd.workers.dev/knowledge/generated/')
LOCAL = os.environ.get('TAWASOL_MUSHAF_DIR', '')
FONT = root / 'q_AmiriQuran-Regular.ttf'


def fetch(rel):
    if LOCAL:
        return (Path(LOCAL) / rel).read_bytes()
    req = urllib.request.Request(BASE + rel, headers={'User-Agent': 'DawlatAlTilawa-build'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def _page(job):
    import cairosvg
    from PIL import Image, ImageDraw, ImageFont
    p, meta, first, nxt = job
    svg = fetch(f'mushaf/{p:03}.svg')
    if hashlib.sha256(gzip.compress(svg, compresslevel=9, mtime=0)).hexdigest() != meta['assetSha256']:
        raise ValueError(f'page {p}: asset hash mismatch with Tawasol index')
    w, h = float(meta['width']), float(meta['height'])
    scale = 800 / w
    ph = round(h * scale)
    png = cairosvg.svg2png(bytestring=svg, output_width=800, output_height=ph,
                           background_color='white')
    canvas = Image.new('RGB', (800, 1294), 'white')
    oy = (1294 - ph) // 2
    canvas.paste(Image.open(io.BytesIO(png)).convert('RGB'), (0, oy))
    draw = ImageDraw.Draw(canvas)
    for header in meta.get('headers') or []:
        if p <= 2:
            continue
        font = ImageFont.truetype(str(FONT), round(800 * 0.045))
        draw.text((400, oy + header['headerPosition'] * scale),
                  header['nameArabic'], font=font, fill='#884300', anchor='mm')
    folder = assets / 'madani'
    folder.mkdir(exist_ok=True)
    canvas.quantize(colors=64, method=Image.MEDIANCUT).save(
        folder / f'page{p:03}.png', optimize=True)

    markers = sorted(meta['markers'])
    ids = [m[0] for m in markers]
    assert ids == list(range(first, nxt)), f'page {p}: markers do not match app page ayahs'
    boxes = []
    left, right = 6.0, w - 6.0
    prev_x, prev_y = right, markers[0][2]
    for gid, mx, my in markers:
        if abs(my - prev_y) < 18:
            segments = [(mx - 12, prev_y, prev_x + 6)]
        else:
            segments = [(left, prev_y, prev_x + 6)]
            y = prev_y + 35.9
            while y < my - 18:
                segments.append((left, y, right))
                y += 35.9
            segments.append((mx - 12, my, right))
        for x0, ly, x1 in segments:
            X = max(0, min(round(x0 * scale), 799))
            Y = max(0, min(round(oy + (ly - 21) * scale), 1293))
            W = max(8, min(round((x1 - x0) * scale), 800 - X))
            H = max(8, min(round(38 * scale), 1294 - Y))
            boxes.append([gid, X, Y, W, H])
        prev_x, prev_y = mx, my
    return p, boxes, len(ids)


def main():
    from multiprocessing import Pool
    index = json.loads(fetch('mushaf/index.json'))
    pages_meta = index['pages']
    assert len(pages_meta) == 605 and pages_meta[1] and pages_meta[604]
    FONT.write_bytes(fetch('fonts/AmiriQuran-Regular.ttf'))
    app_pages = json.loads((assets / 'pages.js').read_text().split(',J=')[0].split('=')[1])
    boxes = [[] for _ in app_pages]
    total = 0
    jobs = [(p, pages_meta[p], app_pages[p], app_pages[p + 1]) for p in range(1, 605)]
    with Pool(4) as pool:
        for p, page_boxes, count in pool.imap_unordered(_page, jobs):
            boxes[p] = page_boxes
            total += count
    assert total == 6236, total
    (assets / 'zones.js').write_text(
        'const zones=' + json.dumps(boxes, separators=(',', ':')) + ';')
    print('604 Tawasol mushaf pages and 6236 ayah zones verified')


if __name__ == '__main__':
    main()
