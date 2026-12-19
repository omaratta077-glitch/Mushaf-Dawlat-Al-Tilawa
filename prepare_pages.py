#!/usr/bin/env python3
"""توليد صفحات مصحف المدينة من النسخة الرقمية الرسمية لمجمع الملك فهد.

المصدر الرسمي (رواية حفص، ملفات متجهات AI):
  صفحة المجمع : https://qurancomplex.gov.sa/mushaf-printing
  الملف المباشر: https://qurancomplex.gov.sa/files/downloads/1441-mushaf-hafs-ai.zip
  الحجم المعلن : 423.3 MB
  SHA-256 المعلن من المجمع:
      c2fa8d93a7c4f689b58eb32756e1ae56cd1b7ce4826f63e09723be8b092224fb
  شروط الاستخدام والنسبة: انظر assets/SOURCES.md

ماذا يفعل السكربت؟
  1. ينزّل الملف الرسمي مرة واحدة (بحد أقصى 500MB) ويتحقق من بصمته
     المنشورة قبل أي استخدام؛ أي اختلاف يوقف العمل.
  2. يكتشف ملفات الصفحات داخل الأرشيف (.ai/.pdf لكل صفحة، أو ملف واحد
     متعدد الصفحات) ويشترط 604 صفحات مرقّمة 1..604 دون تكرار أو نقص.
     ملفات AI الحديثة متوافقة مع PDF فتُرسم بـ pdftoppm (poppler)؛
     وإن كانت PostScript قديمة يُستخدم ghostscript أو inkscape إن وُجدا.
  3. يولّد assets/madani/pageNNN.png بعرض 1200 وارتفاع 1941 افتراضيًا
     (مرة ونصف فضاء إحداثيات القارئ 800x1294 الذي يثبّته reader.js؛
     --width 1600 لدقة أعلى مقابل APK أكبر بكثير)، وتُحفظ بلوحة
     256 لونًا لتقليل الحجم دون مساس مرئي بالنص،
     مع إبقاء نسبة الصفحة الرسمية كما هي: تُصغَّر/تُكبَّر لتناسب الإطار
     وتُوسَّط على خلفية بيضاء (letterbox) — بلا قصّ وبلا تشويه للنص.
  4. مناطق لمس الآيات: النسخة الرسمية متجهات رسم بلا معرّفات آيات،
     فتقسيم الآيات يأتي من قاعدة ayahinfo_800 (Quran for Android) كما
     قبل، لكن إحداثياتها لا تُستخدم خامًا: تُعايَر بتحويل أفيني
     (إزاحة + مقياس لكل محور) يُقاس من هندسة الصفحات الرسمية المرسومة
     نفسها — مواضع أسطر الحبر وامتداداتها مقابل أسطر ayahinfo — في
     عيّنة صفحات كاملة (15 سطرًا)، مع فحص بقايا المطابقة ورفض النتيجة
     إن تجاوزت الحدود. التفاصيل والفروق في assets/SOURCES.md.
  5. يتحقق: 604 صور بالأبعاد المطلوبة وغير فارغة، ومجموعات آيات كل
     صفحة تطابق assets/pages.js، والمجموع 6236 آية، ويكتب
     assets/madani/manifest.json بسجل المصدر والمعايرة.

المتطلبات: Python 3 + Pillow + poppler-utils (pdftoppm/pdfinfo).
الاستخدام: python3 prepare_pages.py [--source ملف.zip محلي] [--width 1600]
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import shutil
import sqlite3
import statistics
import struct
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"

SOURCE_PAGE = "https://qurancomplex.gov.sa/mushaf-printing"
SOURCE_URL = "https://qurancomplex.gov.sa/files/downloads/1441-mushaf-hafs-ai.zip"
SOURCE_SHA256 = "c2fa8d93a7c4f689b58eb32756e1ae56cd1b7ce4826f63e09723be8b092224fb"
SOURCE_CACHE = ROOT / "q_1441-mushaf-hafs-ai.zip"  # يطابق q_*.zip في .gitignore
MAX_DOWNLOAD = 500 * 1024 * 1024  # لا تنزيل أكبر من 500MB

# تقسيم الآيات فقط (لا الصور): قاعدة مواضع الكلمات من Quran for Android.
AYAHINFO_URL = "https://files.quran.app/hafs/madani/databases/ayahinfo/ayahinfo_800.zip"
AYAHINFO_SHA256 = "293eca1d4412e226034f12e27cb28339c7603b8c27afcf8a1b6bbfc695e4e77c"
AYAHINFO_CACHE = ROOT / "q_ayahinfo_800.zip"

# فضاء إحداثيات القارئ (reader.js يقسم على 800 و1294) — لا يُغيَّر هنا.
LOGICAL_W, LOGICAL_H = 800, 1294
PAGES = 604
VERSES = 6236


def fail(msg: str) -> "SystemExit":
    return SystemExit(f"خطأ: {msg}")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url: str, cache: Path, sha256: str, allow_download: bool) -> Path:
    """ينزّل إلى cache مع سقف حجم وبصمة إلزامية؛ الكاش الصحيح يُعاد استخدامه."""
    if cache.exists():
        if sha256_file(cache) == sha256:
            print(f"استخدام الكاش المتحقق منه: {cache.name}")
            return cache
        raise fail(f"الكاش {cache.name} بصمته لا تطابق المنشورة؛ احذفه يدويًا "
                   "بعد التحقق ثم أعد التشغيل (لن يُستبدل تلقائيًا).")
    if not allow_download:
        raise fail(f"الملف {cache.name} غير موجود والتنزيل معطّل (--no-download).")
    print(f"تنزيل {url} ...")
    req = urllib.request.Request(url, headers={"User-Agent": "mushaf-dawlat/prepare_pages"})
    part = cache.with_suffix(cache.suffix + ".part")
    total = 0
    try:
        with urllib.request.urlopen(req, timeout=120) as resp, part.open("wb") as out:
            while True:
                chunk = resp.read(1024 * 1024)
                if not chunk:
                    break
                total += len(chunk)
                if total > MAX_DOWNLOAD:
                    raise fail(f"تجاوز التنزيل حد {MAX_DOWNLOAD // (1024*1024)}MB؛ أُوقف.")
                out.write(chunk)
    except BaseException:
        part.unlink(missing_ok=True)
        raise
    got = sha256_file(part)
    if got != sha256:
        part.unlink(missing_ok=True)
        raise fail(f"بصمة الملف المنزّل {got} لا تطابق المنشورة {sha256}؛ حُذف ولم يُستخدم.")
    part.replace(cache)
    print(f"تم التنزيل والتحقق من البصمة ({total / 1e6:.1f} MB): {cache.name}")
    return cache


# ---------------------------------------------------------------- اكتشاف الصفحات
def _page_number(name: str) -> int | None:
    stem = Path(name).stem
    # أسماء المجمع الفعلية: 001___Hafs39__DM.ai — ترقيم الصفحة هو
    # البادئة 001..604، وHafs39 رقم ثابت في كل الملفات لا رقم صفحة.
    m = re.match(r"(\d+)", stem)
    if m and 1 <= int(m.group(1)) <= PAGES:
        return int(m.group(1))
    nums = [int(n) for n in re.findall(r"\d+", stem)]
    cand = [n for n in nums if 1 <= n <= PAGES]
    return cand[-1] if cand else None


def _mapping_by(names: list[str], pick) -> dict[int, str] | None:
    """خريطة صفحات باستراتيجية اختيار رقم، أو None إن لم تكن فريدة كاملة."""
    mapping: dict[int, str] = {}
    for name in names:
        nums = [int(n) for n in re.findall(r"\d+", Path(name).stem)]
        num = pick(nums)
        if num is None or not 1 <= num <= PAGES or num in mapping:
            return None
        mapping[num] = name
    return mapping


def discover_pages(zf: zipfile.ZipFile, allow_partial: bool = False):
    """يعيد (خريطة رقم الصفحة -> اسم المدخل, أرشيف العمل).

    يقبل: 604 ملفات .ai/.pdf مرقّمة، أو ملفًا واحدًا متعدد الصفحات
    (يُعاد عندها {0: الاسم} ويُفحص عدد صفحاته بـ pdfinfo لاحقًا)،
    أو أرشيفًا مضمّنًا واحدًا بداخله الملفات.
    """
    names = [n for n in zf.namelist()
             if not n.endswith("/") and Path(n).suffix.lower() in (".ai", ".pdf", ".eps")]
    if not names:  # أرشيف مضمّن بمستوى واحد
        inner = [n for n in zf.namelist() if n.lower().endswith(".zip")]
        if len(inner) == 1:
            nested = zipfile.ZipFile(io.BytesIO(zf.read(inner[0])))
            return discover_pages(nested, allow_partial)
        raise fail("لا ملفات .ai/.pdf داخل الأرشيف الرسمي؛ المداخل الأولى: "
                   + ", ".join(zf.namelist()[:20]))
    if len(names) == 1:
        return {0: names[0]}, zf
    # جرّب مواضع الأرقام في الاسم حتى يعطي موضعٌ ترقيمًا فريدًا:
    # البادئة أولًا (نمط المجمع)، ثم كل موضع، ثم الأخير.
    max_nums = max((len(re.findall(r"\d+", Path(n).stem)) for n in names),
                   default=0)
    strategies = [lambda nums, i=i: nums[i] if i < len(nums) else None
                  for i in range(max_nums)]
    strategies.append(lambda nums: nums[-1] if nums else None)
    mapping = None
    for pick in strategies:
        mapping = _mapping_by(names, pick)
        if mapping is not None and (allow_partial
                                    or sorted(mapping) == list(range(1, PAGES + 1))):
            break
        mapping = None
    if mapping is None:
        raise fail("تعذّر استخراج ترقيم صفحات فريد 1..%d من أسماء الملفات؛ "
                   "أمثلة: %s" % (PAGES, names[:5]))
    if not allow_partial and sorted(mapping) != list(range(1, PAGES + 1)):
        missing = [p for p in range(1, PAGES + 1) if p not in mapping]
        raise fail(f"عدد ملفات الصفحات {len(mapping)} لا يساوي {PAGES}؛ "
                   f"الناقص أولًا: {missing[:20]}؛ أمثلة أسماء: {names[:5]}")
    return mapping, zf


# ---------------------------------------------------------------- الرسم
def _run(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True)


def pdf_info(path: Path) -> tuple[int, float, float]:
    """(عدد الصفحات, العرض بالنقاط, الارتفاع بالنقاط) عبر pdfinfo."""
    if not shutil.which("pdfinfo"):
        raise fail("pdfinfo غير موجود؛ ثبّت poppler-utils.")
    r = _run(["pdfinfo", str(path)])
    if r.returncode != 0:
        raise fail(f"pdfinfo فشل على {path.name}: {r.stderr.strip()[:300]}")
    pages = int(re.search(r"^Pages:\s+(\d+)", r.stdout, re.M).group(1))
    m = re.search(r"^Page size:\s+([\d.]+) x ([\d.]+) pts", r.stdout, re.M)
    if not m:
        raise fail(f"تعذّرت قراءة مقاس الصفحة من pdfinfo: {path.name}")
    return pages, float(m.group(1)), float(m.group(2))


def render_page(data: bytes, page_in_file: int, target_w: int, target_h: int,
                tmp: Path) -> tuple["object", dict]:
    """يرسم صفحة واحدة ويوسّطها على قماش أبيض target_w x target_h دون تشويه."""
    try:
        from PIL import Image
    except ImportError:
        raise fail("Pillow غير مثبّتة؛ ثبّتها: python3 -m pip install Pillow")
    src = tmp / "page_src.bin"
    src.write_bytes(data)
    out_prefix = tmp / "rendered"
    info: dict = {}
    if data[:4] == b"%PDF":  # AI حديث متوافق مع PDF (الحالة المتوقعة)
        if not shutil.which("pdftoppm"):
            raise fail("pdftoppm غير موجود؛ ثبّت poppler-utils.")
        _, w_pt, h_pt = pdf_info(src)
        scale = min(target_w / w_pt, target_h / h_pt)
        dpi = 72.0 * scale
        r = _run(["pdftoppm", "-png", "-r", f"{dpi:.3f}",
                  "-f", str(page_in_file), "-l", str(page_in_file),
                  "-singlefile", str(src), str(out_prefix)])
        info = {"renderer": "pdftoppm", "page_pt": [w_pt, h_pt], "dpi": round(dpi, 2)}
    elif data[:2] == b"%!":  # AI/EPS بصيغة PostScript قديمة
        if shutil.which("gs"):
            # مقاس تقريبي من BoundingBox إن وُجد، وإلا 200dpi ثم تصغير بـ Pillow
            m = re.search(rb"%%BoundingBox:\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)", data[:8192])
            if m:
                w_pt = float(m.group(3)) - float(m.group(1))
                h_pt = float(m.group(4)) - float(m.group(2))
                dpi = 72.0 * min(target_w / w_pt, target_h / h_pt)
            else:
                w_pt = h_pt = 0.0
                dpi = 200.0
            r = _run(["gs", "-dSAFER", "-dBATCH", "-dNOPAUSE", "-sDEVICE=png16m",
                      f"-r{dpi:.2f}", f"-dFirstPage={page_in_file}",
                      f"-dLastPage={page_in_file}",
                      f"-sOutputFile={out_prefix}.png", str(src)])
            info = {"renderer": "ghostscript", "page_pt": [w_pt, h_pt], "dpi": round(dpi, 2)}
        elif shutil.which("inkscape"):
            r = _run(["inkscape", str(src), "--export-type=png",
                      f"--export-filename={out_prefix}.png",
                      f"--export-width={target_w}", f"--export-height={target_h}"])
            info = {"renderer": "inkscape", "page_pt": None, "dpi": None}
        else:
            raise fail("الملف PostScript قديم ولا ghostscript ولا inkscape متاح؛ "
                       "ثبّت أحدهما أو حوّل الملفات بـ Adobe Illustrator.")
    else:
        raise fail(f"صيغة ملف صفحة غير معروفة (تبدأ بـ {data[:8]!r})؛ "
                   "المتوقع AI متوافق مع PDF أو PostScript.")
    rendered = out_prefix.with_suffix(".png")
    if r.returncode != 0 or not rendered.exists():
        raise fail(f"فشل رسم الصفحة ({info.get('renderer')}): {r.stderr.strip()[:300]}")
    img = Image.open(rendered).convert("RGB")
    if img.width > target_w or img.height > target_h:
        img.thumbnail((target_w, target_h), Image.LANCZOS)
    canvas = Image.new("RGB", (target_w, target_h), "white")
    offset = ((target_w - img.width) // 2, (target_h - img.height) // 2)
    canvas.paste(img, offset)
    info.update({"rendered_px": [img.width, img.height], "offset_px": list(offset)})
    return canvas, info


def png_size(path: Path) -> tuple[int, int]:
    with path.open("rb") as fh:
        head = fh.read(24)
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        raise fail(f"{path.name} ليست PNG صالحة.")
    return struct.unpack(">II", head[16:24])


def ink_ratio(img) -> float:
    gray = img.convert("L")
    gray.thumbnail((400, 647))  # مصغّرة تكفي لكشف صفحة فارغة/سوداء
    hist = gray.histogram()
    dark = sum(hist[:200])
    return dark / (gray.width * gray.height)


# ---------------------------------------------------------------- مناطق الآيات
def load_ayahinfo(zip_path: Path, verify_sha: bool):
    """يعيد (boxes, lines): صناديق لكل صفحة وحدود أسطرها في فضاء 800x1294."""
    if verify_sha and sha256_file(zip_path) != AYAHINFO_SHA256:
        raise fail("بصمة ayahinfo_800.zip لا تطابق المعروفة؛ لن تُستخدم.")
    q = json.loads((ASSETS / "data.js").read_text(encoding="utf-8").split("=", 1)[1][:-1])
    ids = {}
    for s in q:
        for v in s["verses"]:
            ids[(s["id"], v["id"])] = len(ids) + 1
    with zipfile.ZipFile(zip_path) as zf:
        db_name = next((n for n in zf.namelist() if n.endswith(".db")), None)
        if not db_name:
            raise fail("لا ملف .db داخل ayahinfo_800.zip")
        db_bytes = zf.read(db_name)
    boxes: list[list] = [[] for _ in range(PAGES + 1)]
    lines: list[list] = [[] for _ in range(PAGES + 1)]
    with tempfile.TemporaryDirectory() as folder:
        f = Path(folder) / "positions.db"
        f.write_bytes(db_bytes)
        con = sqlite3.connect(f)
        rows = con.execute(
            "select page_number,sura_number,ayah_number,min(min_x),max(max_x),"
            "min(min_y),max(max_y) from glyphs "
            "group by page_number,sura_number,ayah_number,line_number "
            "order by page_number,line_number,sura_number,ayah_number")
        line_map: dict[tuple[int, int], list] = {}
        for p, s, a, x, r, y, b in rows:
            if not (1 <= p <= PAGES and 0 <= x < r <= LOGICAL_W and 0 <= y < b <= LOGICAL_H):
                raise fail(f"إحداثي خارج الفضاء في ayahinfo: صفحة {p} آية {s}:{a}")
            boxes[p].append([ids[s, a], x, y, r - x, b - y])
        for p, ln, x, r, y, b in con.execute(
                "select page_number,line_number,min(min_x),max(max_x),"
                "min(min_y),max(max_y) from glyphs "
                "group by page_number,line_number order by page_number,line_number"):
            line_map.setdefault(p, []).append([x, y, r, b])
        con.close()
    for p, ls in line_map.items():
        if 1 <= p <= PAGES:
            lines[p] = ls
    return boxes, lines


def _bands(img, scale: float):
    """نطاقات أسطر الحبر (y0,y1,x0,x1) بالبكسل في الصورة المولّدة.

    إسقاط أفقي بعتبة 2% من العرض يتجاهل خطوط الإطار العمودية الرفيعة؛
    وامتداد x لكل نطاق بعتبة 5% من ارتفاعه يتجاهل خطوط الإطار الأفقية.
    """
    gray = img.convert("L").point(lambda v: 255 if v < 200 else 0)
    w, h = gray.size
    from PIL import Image as _Im
    row_mean = list(gray.resize((1, h), _Im.BOX).getdata())  # متوسط كل صف
    thr = 0.02 * 255
    bands, start = [], None
    for y, v in enumerate(row_mean):
        if v > thr and start is None:
            start = y
        elif v <= thr and start is not None:
            bands.append([start, y])
            start = None
    if start is not None:
        bands.append([start, h])
    merged: list[list] = []
    gap = max(2, round(3 * scale))
    for b in bands:
        if merged and b[0] - merged[-1][1] <= gap:
            merged[-1][1] = b[1]
        else:
            merged.append(b)
    result = []
    for y0, y1 in merged:
        if y1 - y0 < max(3, round(4 * scale)):  # خطوط إطار أفقية رفيعة
            continue
        col_mean = list(gray.crop((0, y0, w, y1)).resize((w, 1), _Im.BOX).getdata())
        xs = [x for x, v in enumerate(col_mean) if v > 0.05 * 255]
        if not xs:
            continue
        # خط إطار عمودي يظهر كأعمدة معزولة عند الحافة مفصولة بفراغ واسع
        # عن كتلة النص؛ الامتداد الصحيح هو أوسع مجموعة متصلة لا الكل.
        runs, run_start, prev = [], xs[0], xs[0]
        for x in xs[1:]:
            if x - prev > max(8, round(6 * scale)):
                runs.append((run_start, prev + 1))
                run_start = x
            prev = x
        runs.append((run_start, prev + 1))
        x0, x1 = max(runs, key=lambda r: r[1] - r[0])
        result.append((y0, y1, x0, x1))
    return result


def _fit_affine(points: list[tuple[float, float]]) -> tuple[float, float, list[float]]:
    """أقل مربعات y = a*x + b؛ يعيد (a, b, البقايا المطلقة)."""
    n = len(points)
    sx = sum(p[0] for p in points); sy = sum(p[1] for p in points)
    sxx = sum(p[0] ** 2 for p in points); sxy = sum(p[0] * p[1] for p in points)
    denom = n * sxx - sx * sx
    if denom == 0:
        raise fail("تعذّرت معايرة المناطق (نقاط متطابقة).")
    a = (n * sxy - sx * sy) / denom
    b = (sy - a * sx) / n
    return a, b, [abs(a * x + b - y) for x, y in points]


def calibrate(lines, page_images: dict[int, Path], scale: float,
              force: bool = False) -> dict:
    """يقيس تحويل فضاء ayahinfo (800x1294) إلى فضاء الصورة الرسمية.

    عيّنة: صفحات كاملة من 15 سطرًا في ayahinfo (بلا ترويسة سورة غالبًا)،
    موزعة على المصحف. تُطابَق نطاقات الحبر بالأسطر بالترتيب عند تساوي
    العدد فقط؛ غير ذلك تُستبعد الصفحة من العيّنة ولا تُخمَّن.
    """
    from PIL import Image
    candidates = [p for p in range(3, PAGES + 1)
                  if len(lines[p]) == 15 and p in page_images]
    if len(candidates) > 16:  # عيّنة موزعة بانتظام
        step = len(candidates) / 16
        candidates = [candidates[int(i * step)] for i in range(16)]
    # نطاق زائد في الأعلى/الأسفل قد يكون زخرفة إطار أو رقم صفحة، وحذف
    # الأول أو الأخير قد يعطيان 15 معًا؛ فلا يُخمَّن: تُجرَّب تفسيرات
    # كل صفحة فرضياتٍ وتُختار المطابقة الأفضل عبر العيّنة كلها.
    samples = []  # (صفحة, [تفسيرات النطاقات الممكنة])
    for p in candidates:
        with Image.open(page_images[p]) as img:
            bands = _bands(img, scale)
        cands = []
        for cand in (bands, bands[1:], bands[:-1], bands[1:-1]):
            if len(cand) == 15 and cand not in cands:
                cands.append(cand)
        if cands:
            samples.append((p, cands))

    def points(p, bands):
        xp, yp = [], []
        for (lx0, ly0, lx1, ly1), (by0, by1, bx0, bx1) in zip(lines[p], bands):
            yp.append(((ly0 + ly1) / 2, ((by0 + by1) / 2) / scale))
            xp.append((lx0, bx0 / scale)); xp.append((lx1, bx1 / scale))
        return xp, yp

    def median_resid(p, bands, ax, bx, ay, by):
        # أكبر وسيطي المحورين: الوسيط المدمج يخفي إزاحة محور كامل
        # لأن نقاط x ضعف نقاط y عددًا.
        xp, yp = points(p, bands)
        return max(statistics.median([abs(ax * x + bx - y) for x, y in xp]),
                   statistics.median([abs(ay * x + by - y) for x, y in yp]))

    best = None  # (وسيط بقايا العيّنة, ax, bx, ay, by)
    for p, cands in samples[:6]:
        for bands in cands:
            xp, yp = points(p, bands)
            ax, bx, _ = _fit_affine(xp); ay, by, _ = _fit_affine(yp)
            score = statistics.median(
                min(median_resid(q, c, ax, bx, ay, by) for c in qc)
                for q, qc in samples)
            if best is None or score < best[0]:
                best = (score, ax, bx, ay, by)
    x_pts: list[tuple[float, float]] = []
    y_pts: list[tuple[float, float]] = []
    used = []
    if best is not None:
        _, ax, bx, ay, by = best
        for p, cands in samples:
            bands = min(cands, key=lambda c: median_resid(p, c, ax, bx, ay, by))
            if median_resid(p, bands, ax, bx, ay, by) > 8:
                continue  # صفحة شاذة لا تدخل المعايرة
            used.append(p)
            xp, yp = points(p, bands)
            x_pts += xp; y_pts += yp
    if len(used) < 6:
        raise fail(f"معايرة المناطق: {len(used)} صفحات عيّنة صالحة فقط (يلزم 6+)؛ "
                   "قد تختلف هندسة الصفحة الرسمية جذريًا (إطار/هوامش) — "
                   "افحص صفحة مولّدة بصريًا قبل أي تجاوز. "
                   "التجاوز الصريح: --zones-identity أو --force-calibration.")
    ax, bx, rx = _fit_affine(x_pts)
    ay, by, ry = _fit_affine(y_pts)
    # إحصاءات بأكبر المحورين حتى لا يخفي وسيط مدمج إزاحة محور كامل
    def _q(vals, frac):
        s = sorted(vals)
        return s[int(frac * (len(s) - 1))]
    stats = {
        "sample_pages": used, "line_pairs": len(y_pts),
        "x": {"scale": ax, "offset": bx}, "y": {"scale": ay, "offset": by},
        "residual_median_px": max(statistics.median(rx), statistics.median(ry)),
        "residual_p95_px": max(_q(rx, 0.95), _q(ry, 0.95)),
        "residual_max_px": max(rx + ry),
    }
    if not force and (stats["residual_median_px"] > 3 or stats["residual_p95_px"] > 8):
        raise fail("معايرة المناطق غير مطمئنة: وسيط البقايا "
                   f"{stats['residual_median_px']:.1f}px وp95 "
                   f"{stats['residual_p95_px']:.1f}px (بالفضاء المنطقي 800x1294)؛ "
                   "افحص الصفحات بصريًا، والتجاوز الصريح --force-calibration.")
    return stats


def transform_boxes(boxes, calib: dict | None):
    if calib is None:  # --zones-identity
        return boxes
    ax, bx = calib["x"]["scale"], calib["x"]["offset"]
    ay, by = calib["y"]["scale"], calib["y"]["offset"]
    out: list[list] = [[] for _ in range(PAGES + 1)]
    for p in range(1, PAGES + 1):
        for i, x, y, w, h in boxes[p]:
            nx, ny = ax * x + bx, ay * y + by
            nw, nh = ax * w, ay * h
            nx = min(max(nx, 0), LOGICAL_W - 1)
            ny = min(max(ny, 0), LOGICAL_H - 1)
            nw = min(max(round(nw), 1), LOGICAL_W - round(nx))
            nh = min(max(round(nh), 1), LOGICAL_H - round(ny))
            out[p].append([i, round(nx), round(ny), nw, nh])
    return out


# ---------------------------------------------------------------- الرئيسي
def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--source", type=Path, help="أرشيف رسمي محلي بدل التنزيل")
    ap.add_argument("--ayahinfo", type=Path, help="ayahinfo_800.zip محلي بدل التنزيل")
    ap.add_argument("--width", type=int, default=1200,
                    help="عرض الصورة (مضاعف 400؛ الافتراضي 1200 = 1.5× فضاء القارئ)")
    ap.add_argument("--output-dir", type=Path, default=ASSETS / "madani")
    ap.add_argument("--zones-out", type=Path, default=ASSETS / "zones.js")
    ap.add_argument("--no-download", action="store_true")
    ap.add_argument("--zones-identity", action="store_true",
                    help="استخدام إحداثيات ayahinfo خامًا دون معايرة (تجاوز صريح)")
    ap.add_argument("--force-calibration", action="store_true",
                    help="قبول المعايرة رغم بقايا كبيرة (بعد فحص بصري)")
    ap.add_argument("--allow-partial", action="store_true",
                    help="للاختبار فقط: قبول أقل من 604 صفحات وتخطي فحص 6236")
    args = ap.parse_args(argv)

    if args.width % 400 or args.width < 400:
        raise fail("--width يجب أن يكون مضاعف 400 (400/800/1200/1600...) "
                   "ليبقى الارتفاع 1294/800 عددًا صحيحًا.")
    scale = args.width / LOGICAL_W
    target_h = round(LOGICAL_H * scale)

    source = args.source or download(SOURCE_URL, SOURCE_CACHE, SOURCE_SHA256,
                                     not args.no_download)
    if args.source and sha256_file(source) != SOURCE_SHA256:
        print("تحذير: --source المحلي بصمته لا تطابق المنشورة من المجمع؛ "
              "يُستخدم كما هو بطلب صريح.", file=sys.stderr)
    ayahinfo = args.ayahinfo or download(AYAHINFO_URL, AYAHINFO_CACHE,
                                         AYAHINFO_SHA256, not args.no_download)

    args.output_dir.mkdir(parents=True, exist_ok=True)
    page_images: dict[int, Path] = {}
    render_info: dict[str, dict] = {}
    with zipfile.ZipFile(source) as zf:
        mapping, work = discover_pages(zf, args.allow_partial)
        with tempfile.TemporaryDirectory() as tmp_s:
            tmp = Path(tmp_s)
            if list(mapping) == [0]:  # ملف واحد متعدد الصفحات
                data = work.read(mapping[0])
                probe = tmp / "probe.bin"; probe.write_bytes(data)
                if data[:4] == b"%PDF":
                    count, _, _ = pdf_info(probe)
                    if count != PAGES and not args.allow_partial:
                        raise fail(f"الملف الواحد فيه {count} صفحة لا {PAGES}.")
                    page_list = list(range(1, min(count, PAGES) + 1))
                else:
                    raise fail("ملف واحد غير PDF؛ لا يمكن عدّ صفحاته هنا.")
                jobs = ((p, data, p) for p in page_list)
            else:  # قراءة كسولة: لا تُحمَّل 604 ملفات في الذاكرة دفعة واحدة
                jobs = ((p, work.read(name), 1)
                        for p, name in sorted(mapping.items()))
            for p, data, in_file in jobs:
                img, info = render_page(data, in_file, args.width, target_h, tmp)
                ratio = ink_ratio(img)
                if not (0.001 < ratio < 0.6):
                    raise fail(f"صفحة {p}: نسبة الحبر {ratio:.4f} غير معقولة "
                               "(فارغة أو سوداء)؛ توقف قبل الكتابة النهائية.")
                out = args.output_dir / f"page{p:03}.png"
                img.quantize(colors=256).save(out)  # لوحة ألوان لحجم APK؛ بلا optimize لبطئه
                if png_size(out) != (args.width, target_h):
                    raise fail(f"صفحة {p}: أبعاد الناتج {png_size(out)} غير المطلوبة.")
                page_images[p] = out
                render_info[str(p)] = {**info, "ink_ratio": round(ratio, 4)}
                if p % 100 == 0:
                    print(f"  ... {p} صفحة")
    if not args.allow_partial and len(page_images) != PAGES:
        raise fail(f"وُلّدت {len(page_images)} صفحة لا {PAGES}.")

    boxes, lines = load_ayahinfo(ayahinfo, verify_sha=args.ayahinfo is None)
    calib = None
    if args.zones_identity:
        print("تحذير: مناطق الآيات بإحداثيات ayahinfo الخام دون معايرة "
              "(--zones-identity).", file=sys.stderr)
    else:
        calib = calibrate(lines, page_images, scale, args.force_calibration)
        print(f"معايرة المناطق: {len(calib['sample_pages'])} صفحة عيّنة، "
              f"وسيط بقايا {calib['residual_median_px']:.2f}px، "
              f"p95 {calib['residual_p95_px']:.2f}px (فضاء 800x1294).")
    zones = transform_boxes(boxes, calib)

    pages_idx = json.loads((ASSETS / "pages.js").read_text(encoding="utf-8")
                           .split(",J=")[0].split("=", 1)[1])
    seen = set()
    for p in range(1, PAGES + 1):
        ids_on_page = sorted({r[0] for r in zones[p]})
        if not args.allow_partial and ids_on_page != list(range(pages_idx[p], pages_idx[p + 1])):
            raise fail(f"صفحة {p}: آيات المناطق لا تطابق pages.js.")
        seen.update(ids_on_page)
    if not args.allow_partial and len(seen) != VERSES:
        raise fail(f"مجموع الآيات في المناطق {len(seen)} لا {VERSES}.")

    args.zones_out.write_text(
        "const zones=" + json.dumps(zones, separators=(",", ":")) + ";",
        encoding="utf-8")
    manifest = {
        "source_page": SOURCE_PAGE, "source_url": SOURCE_URL,
        "source_sha256_published": SOURCE_SHA256,
        "source_file": str(source), "pages": len(page_images),
        "output_px": [args.width, target_h],
        "logical_space": [LOGICAL_W, LOGICAL_H],
        "zones_source": "ayahinfo_800 (Quran for Android) — تقسيم آيات فقط",
        "zones_calibration": calib or "identity (تجاوز صريح)",
        "render_sample": {k: render_info[k] for k in list(render_info)[:3]},
    }
    (args.output_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"تم: {len(page_images)} صفحة {args.width}x{target_h} + مناطق "
          f"{len(seen)} آية. افحص بصريًا الصفحات 1 و2 و50 و604 قبل النشر.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
