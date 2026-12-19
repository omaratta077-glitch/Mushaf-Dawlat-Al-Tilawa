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
     وتُوسَّط على خلفية بيضاء (letterbox) — بلا تشويه للنص. وبعد
     المعايرة تُقصّ الهوامش البيضاء حول محتوى كل صفحة (الإطار/اللوحة
     المزخرفة) وتُعاد كتابتها بعرض كامل وارتفاع متناسب، وتُحوَّل
     مناطق الآيات بنفس القصّ حتى تملأ الصفحة عرض الشاشة بلا هوامش.
  4. مناطق لمس الآيات: النسخة الرسمية متجهات رسم بلا معرّفات آيات،
     فتقسيم الآيات يأتي من قاعدة ayahinfo_800 (Quran for Android) كما
     قبل، لكن إحداثياتها لا تُستخدم خامًا: تُعايَر بتحويل أفيني
     (إزاحة + مقياس لكل محور) يُقاس من هندسة الصفحات الرسمية المرسومة
     نفسها في عيّنة صفحات كاملة (15 سطرًا): يُمحى الإطار المستمر
     وتُعزل كتلة النص، ثم مطابقة نطاقات أسطر الحبر أو مقارنة صندوق
     حبر الكتلة بصندوق الأسطر، ولا يُقبل تحويل إلا إن غطّت صناديق
     الأسطر المحوّلة 80%+ من حبر الكتلة. التفاصيل في assets/SOURCES.md.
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


def _ink_mask(img):
    """قناع حبر ثنائي: 255 للحبر و0 لغيره."""
    return img.convert("L").point(lambda v: 255 if v < 200 else 0)


def _col_frac(mask) -> list[float]:
    from PIL import Image as _Im
    w, h = mask.size
    return [v / 255 for v in mask.resize((w, 1), _Im.BOX).getdata()]


def _row_frac(mask) -> list[float]:
    from PIL import Image as _Im
    w, h = mask.size
    return [v / 255 for v in mask.resize((1, h), _Im.BOX).getdata()]


def _runs(flags: list[bool], max_gap: int) -> list[tuple[int, int]]:
    """مجموعات متصلة من True مع دمج فجوات لا تتجاوز max_gap."""
    runs: list[list[int]] = []
    for i, flag in enumerate(flags):
        if not flag:
            continue
        if runs and i - runs[-1][1] <= max_gap:
            runs[-1][1] = i + 1
        else:
            runs.append([i, i + 1])
    return [(s, e) for s, e in runs]


def _main_run(frac: list[float], thr: float, max_gap: int):
    """المجموعة الأكبر كتلة حبر فوق العتبة، أو None."""
    runs = _runs([v > thr for v in frac], max_gap)
    if not runs:
        return None
    return max(runs, key=lambda r: sum(frac[r[0]:r[1]]))


def _frame_removed(mask, scale: float):
    """يمحو خطوط الإطار المستمرة: أعمدة حبرها >55% من الارتفاع
    (خطوط/زخارف جانبية متصلة من أعلى الصفحة لأسفلها، بينما عمود نص
    لا يتجاوز عادة ربع الارتفاع لفراغات ما بين الأسطر) وصفوف حبرها
    >80% من العرض (خطوط إطار أفقية، بينما صف نص لا يمتلئ هكذا).
    بلا هذا المحو يضيف الإطار حبرًا في كل صف فتندمج أسطر النص في
    نطاق واحد وتفشل المعايرة كلها رغم سلامة الصفحات."""
    from PIL import ImageDraw
    w, h = mask.size
    bad_cols = [x for x, v in enumerate(_col_frac(mask)) if v > 0.55]
    bad_rows = [y for y, v in enumerate(_row_frac(mask)) if v > 0.80]
    stats = {"frame_cols_frac": round(len(bad_cols) / w, 4),
             "frame_rows_frac": round(len(bad_rows) / h, 4)}
    if len(bad_cols) > 0.35 * w:
        bad_cols = []  # ليس إطارًا بل صورة شاذة؛ لا نمحو ثلث الصفحة
    if len(bad_rows) > 0.35 * h:
        bad_rows = []
    if not bad_cols and not bad_rows:
        return mask, stats
    cleaned = mask.copy()
    draw = ImageDraw.Draw(cleaned)
    pad = max(1, round(1.5 * scale))
    bad_col_set = set(bad_cols)
    for s, e in _runs([x in bad_col_set for x in range(w)], 0):
        draw.rectangle([max(0, s - pad), 0, min(w - 1, e - 1 + pad), h - 1], fill=0)
    bad_row_set = set(bad_rows)
    for s, e in _runs([y in bad_row_set for y in range(h)], 0):
        draw.rectangle([0, max(0, s - pad), w - 1, min(h - 1, e - 1 + pad)], fill=0)
    return cleaned, stats


def _text_block(mask, scale: float):
    """صندوق كتلة النص (x0,y0,x1,y1) بالبكسل بعد محو الإطار، أو None.

    العزل بملامح الإسقاط: أعمدة النص حبرها مستدام عبر الأسطر فتكوّن
    أوسع مجموعة كتلةً في الشريط الأوسط من الصفحة (بعيدًا عن إطاري
    الأعلى والأسفل)، والإطار الجانبي والميداليات مجموعات منفصلة
    بفراغات. ثم أسطر الحبر داخل ذلك النطاق الأفقي تتجمع في عنقود
    واحد (فجوات الأسطر صغيرة) منفصل عن الترويسة ورقم الصفحة
    بفجوات أكبر، فيُختار العنقود الأكبر كتلة. أخيرًا تُقاس حدود
    الحبر الفعلية داخل العنقود لا حدود المجموعات التقريبية."""
    w, h = mask.size
    mid = mask.crop((0, round(0.15 * h), w, round(0.85 * h)))
    x_run = _main_run(_col_frac(mid), 0.04, max(4, round(0.015 * w)))
    if x_run is None or x_run[1] - x_run[0] < 0.35 * w:
        return None
    rows = _row_frac(mask.crop((x_run[0], 0, x_run[1], h)))
    bands = [(s, e) for s, e in _runs([v > 0.02 for v in rows],
                                      max(2, round(0.008 * h)))
             if e - s >= max(3, round(4 * scale))]
    if not bands:
        return None
    # عناقيد الأسطر: فجوة أكبر من 3% من الارتفاع تفصل الترويسة/الرقم
    clusters: list[list[tuple[int, int]]] = [[bands[0]]]
    for band in bands[1:]:
        if band[0] - clusters[-1][-1][1] > 0.03 * h:
            clusters.append([band])
        else:
            clusters[-1].append(band)
    cluster = max(clusters,
                  key=lambda c: sum(sum(rows[s:e]) for s, e in c))
    y0, y1 = cluster[0][0], cluster[-1][1]
    if y1 - y0 < 0.35 * h:
        return None
    # إعادة قياس النطاق الأفقي داخل عنقود الأسطر وحده
    cols = _col_frac(mask.crop((0, y0, w, y1)))
    x_run = _main_run(cols, 0.03, max(4, round(0.008 * w))) or x_run
    if x_run[1] - x_run[0] < 0.35 * w:
        return None
    crop = mask.crop((x_run[0], y0, x_run[1], y1))
    xs = [x for x, v in enumerate(_col_frac(crop)) if v > 0.003]
    ys = [y for y, v in enumerate(_row_frac(crop)) if v > 0.003]
    if not xs or not ys:
        return None
    return (x_run[0] + xs[0], y0 + ys[0],
            x_run[0] + xs[-1] + 1, y0 + ys[-1] + 1)


def _bands_from_mask(mask, scale: float, block) -> list[tuple[int, int, int, int]]:
    """نطاقات أسطر الحبر (y0,y1,x0,x1) بالبكسل داخل كتلة النص فقط؛
    الإطار خارج الكتلة لا يدمج الأسطر ولا يدخل امتداداتها."""
    x_lo, _, x_hi, _ = block
    h = mask.size[1]
    rows = _row_frac(mask.crop((x_lo, 0, x_hi, h)))
    bands = [(s, e) for s, e in _runs([v > 0.02 for v in rows],
                                      max(2, round(3 * scale)))
             if e - s >= max(3, round(4 * scale))]
    result = []
    for y0, y1 in bands:
        cols = _col_frac(mask.crop((x_lo, y0, x_hi, y1)))
        xs = [x for x, v in enumerate(cols) if v > 0.05]
        if not xs:
            continue
        # امتداد السطر من أول حبر لآخره داخل الكتلة؛ فراغات الكلمات
        # داخل السطر لا تقسّمه (الكتلة عُزلت عن الإطار أصلًا)
        result.append((y0, y1, x_lo + xs[0], x_lo + xs[-1] + 1))
    return result


def _bands(img, scale: float):
    """نطاقات أسطر الحبر بعد محو الإطار وعزل كتلة النص."""
    mask, _ = _frame_removed(_ink_mask(img), scale)
    block = _text_block(mask, scale)
    if block is None:
        return []
    return _bands_from_mask(mask, scale, block)


def _coverage(mask, block, line_boxes, tf, scale: float):
    """(نسبة حبر كتلة النص داخل صناديق الأسطر المحوّلة، أسطر فيها حبر).

    هذا هو التحقق المستقل من أي تحويل: صناديق الأسطر الصحيحة تغطي
    حبر الحروف وعلاماتها كلها تقريبًا، وتحويل خاطئ الإزاحة/المقياس
    يترك حبرًا كثيرًا في فجوات الأسطر وخارج الصناديق."""
    from PIL import Image, ImageChops, ImageDraw
    ax, bx, ay, by = tf
    crop = mask.crop(block)
    total = crop.histogram()[255]
    if total == 0:
        return 0.0, 0
    boxes_img = Image.new("L", crop.size, 0)
    draw = ImageDraw.Draw(boxes_img)
    lines_with_ink = 0
    for lx0, ly0, lx1, ly1 in line_boxes:
        x0 = round((ax * lx0 + bx) * scale) - block[0]
        x1 = round((ax * lx1 + bx) * scale) - block[0]
        y0 = round((ay * ly0 + by) * scale) - block[1]
        y1 = round((ay * ly1 + by) * scale) - block[1]
        draw.rectangle([x0, y0, max(x0, x1 - 1), max(y0, y1 - 1)], fill=255)
        line_crop = mask.crop((max(0, x0 + block[0]), max(0, y0 + block[1]),
                               min(mask.size[0], x1 + block[0]),
                               min(mask.size[1], y1 + block[1])))
        if line_crop.size[0] and line_crop.size[1]:
            ink = line_crop.histogram()[255]
            if ink > 0.01 * line_crop.size[0] * line_crop.size[1]:
                lines_with_ink += 1
    inside = ImageChops.multiply(crop, boxes_img).histogram()[255]
    return inside / total, lines_with_ink


def _bbox_transform(line_boxes, block, scale: float):
    """تحويل من مقارنة صندوق حبر كتلة النص بصندوق أسطر ayahinfo.

    حدود الصندوقين هي حدود حروف فعلية (أقصى حرف يمينًا/يسارًا في
    أسطر مضبوطة، وأعلى/أسفل حرف في أول/آخر سطر) فيعطي مقياسًا
    وإزاحة لكل محور حتى لو اندمجت نطاقات الأسطر بزخرفة."""
    lx0 = min(b[0] for b in line_boxes); lx1 = max(b[2] for b in line_boxes)
    ly0 = min(b[1] for b in line_boxes); ly1 = max(b[3] for b in line_boxes)
    ix0, iy0, ix1, iy1 = [v / scale for v in block]
    if lx1 <= lx0 or ly1 <= ly0:
        return None
    ax = (ix1 - ix0) / (lx1 - lx0); ay = (iy1 - iy0) / (ly1 - ly0)
    if not (0.5 < ax < 1.6 and 0.5 < ay < 1.6 and 0.75 < ax / ay < 1.33):
        return None
    return ax, ix0 - ax * lx0, ay, iy0 - ay * ly0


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

    عيّنة: صفحات كاملة من 15 سطرًا في ayahinfo، موزعة على المصحف.
    لكل صفحة يُمحى الإطار المستمر وتُعزل كتلة النص أولًا، ثم مساران:
    (1) مطابقة نطاقات أسطر الحبر بالأسطر عند تساوي العدد، وهي الأدق؛
    (2) مقارنة صندوق حبر الكتلة بصندوق الأسطر، وتنجح حتى لو اندمجت
    النطاقات بزخرفة. لا يُقبل أي مسار إلا بتحقق تغطية مستقل: صناديق
    الأسطر المحوّلة يجب أن تغطي 80%+ من حبر الكتلة وسيطًا عبر
    العيّنة، وإلا رُفضت المعايرة برسالة تشخيصية لا بتخمين."""
    from PIL import Image
    candidates = [p for p in range(3, PAGES + 1)
                  if len(lines[p]) == 15 and p in page_images]
    if len(candidates) > 16:  # عيّنة موزعة بانتظام
        step = len(candidates) / 16
        candidates = [candidates[int(i * step)] for i in range(16)]
    data: dict[int, dict] = {}
    for p in candidates:
        with Image.open(page_images[p]) as img:
            mask, frame = _frame_removed(_ink_mask(img), scale)
        block = _text_block(mask, scale)
        if block is None:
            continue
        data[p] = {"mask": mask, "block": block, "frame": frame,
                   "bands": _bands_from_mask(mask, scale, block),
                   "bbox_tf": _bbox_transform(lines[p], block, scale)}

    def coverage_of(pages, tf):
        covs, ink_lines = [], []
        for p in pages:
            cov, n = _coverage(data[p]["mask"], data[p]["block"],
                               lines[p], tf, scale)
            covs.append(cov); ink_lines.append(n)
        return covs, ink_lines

    def _q(vals, frac):
        s = sorted(vals)
        return s[int(frac * (len(s) - 1))]

    def stats_for(method, pages, tf, resid_x, resid_y, line_pairs):
        covs, ink_lines = coverage_of(pages, tf)
        return {
            "method": method, "sample_pages": pages,
            "line_pairs": line_pairs,
            "x": {"scale": tf[0], "offset": tf[1]},
            "y": {"scale": tf[2], "offset": tf[3]},
            # أكبر المحورين حتى لا يخفي وسيط مدمج إزاحة محور كامل
            "residual_median_px": max(statistics.median(resid_x),
                                      statistics.median(resid_y)),
            "residual_p95_px": max(_q(resid_x, 0.95), _q(resid_y, 0.95)),
            "residual_max_px": max(resid_x + resid_y),
            "coverage_median": round(statistics.median(covs), 4),
            "coverage_min": round(min(covs), 4),
            "lines_with_ink_median": statistics.median(ink_lines),
            "frame_cols_frac_median": statistics.median(
                [data[p]["frame"]["frame_cols_frac"] for p in pages]),
            "frame_rows_frac_median": statistics.median(
                [data[p]["frame"]["frame_rows_frac"] for p in pages]),
        }

    # ---- المسار الأول: نطاقات الأسطر داخل كتلة النص
    # نطاقات زائدة فوق الأسطر وتحتها (زخرفة إطار، ترويسة، رقم صفحة)
    # لا تُخمَّن إزالتها: كل نافذة 15 نطاقًا متتاليًا فرضية، وتُختار
    # المطابقة الأفضل عبر العيّنة كلها ببقايا التحويل وتغطية الحبر.
    samples = []
    for p in candidates:
        if p not in data:
            continue
        bands = data[p]["bands"]
        cands = [bands[i:i + 15] for i in range(len(bands) - 14)]
        if cands:
            samples.append((p, cands))

    def points(p, bands):
        xp, yp = [], []
        for (lx0, ly0, lx1, ly1), (by0, by1, bx0, bx1) in zip(lines[p], bands):
            yp.append(((ly0 + ly1) / 2, ((by0 + by1) / 2) / scale))
            xp.append((lx0, bx0 / scale)); xp.append((lx1, bx1 / scale))
        return xp, yp

    def median_resid(p, bands, ax, bx, ay, by):
        xp, yp = points(p, bands)
        return max(statistics.median([abs(ax * x + bx - y) for x, y in xp]),
                   statistics.median([abs(ay * x + by - y) for x, y in yp]))

    band_stats = None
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
    if best is not None:
        _, ax, bx, ay, by = best
        x_pts: list[tuple[float, float]] = []
        y_pts: list[tuple[float, float]] = []
        used = []
        for p, cands in samples:
            bands = min(cands, key=lambda c: median_resid(p, c, ax, bx, ay, by))
            if median_resid(p, bands, ax, bx, ay, by) > 8:
                continue  # صفحة شاذة لا تدخل المعايرة
            used.append(p)
            xp, yp = points(p, bands)
            x_pts += xp; y_pts += yp
        if len(used) >= 6:
            ax, bx, rx = _fit_affine(x_pts)
            ay, by, ry = _fit_affine(y_pts)
            band_stats = stats_for("line-bands", used, (ax, bx, ay, by),
                                   rx, ry, len(y_pts))

    # ---- المسار الثاني: صندوق حبر كتلة النص مقابل صندوق الأسطر
    bbox_stats = None
    per_page = {p: data[p]["bbox_tf"] for p in data
                if data[p]["bbox_tf"] is not None}
    if len(per_page) >= 6:
        med = tuple(statistics.median([tf[i] for tf in per_page.values()])
                    for i in range(4))
        inliers = [p for p, tf in per_page.items()
                   if abs(tf[0] - med[0]) <= 0.02 and abs(tf[2] - med[2]) <= 0.02
                   and abs(tf[1] - med[1]) <= 10 and abs(tf[3] - med[3]) <= 10]
        if len(inliers) >= 6:
            med = tuple(statistics.median([per_page[p][i] for p in inliers])
                        for i in range(4))
            # بقايا الصندوق: انحراف تحويل كل صفحة عن الوسيط عند زوايا
            # صندوق الأسطر، لكل محور على حدة
            resid_x, resid_y = [], []
            for p in inliers:
                tf = per_page[p]
                lx0 = min(b[0] for b in lines[p]); lx1 = max(b[2] for b in lines[p])
                ly0 = min(b[1] for b in lines[p]); ly1 = max(b[3] for b in lines[p])
                resid_x += [abs((tf[0] - med[0]) * lx + tf[1] - med[1])
                            for lx in (lx0, lx1)]
                resid_y += [abs((tf[2] - med[2]) * ly + tf[3] - med[3])
                            for ly in (ly0, ly1)]
            bbox_stats = stats_for("text-block-bbox", inliers, med,
                                   resid_x, resid_y, 15 * len(inliers))

    def acceptable(st, resid_limit):
        return (st is not None
                and st["residual_median_px"] <= resid_limit
                and st["residual_p95_px"] <= 8
                and st["coverage_median"] >= 0.80
                and st["coverage_min"] >= 0.65
                and st["lines_with_ink_median"] >= 13)

    if acceptable(band_stats, 3):
        return band_stats
    if acceptable(bbox_stats, 6):
        return bbox_stats
    if force and (band_stats is not None or bbox_stats is not None):
        # تجاوز صريح بعد فحص بصري: الأفضل تغطيةً بين المسارين
        chosen = max((s for s in (band_stats, bbox_stats) if s is not None),
                     key=lambda s: s["coverage_median"])
        chosen["forced"] = True
        return chosen

    def describe(st):
        if st is None:
            return "لا تقدير"
        return (f"{len(st['sample_pages'])} صفحة، وسيط بقايا "
                f"{st['residual_median_px']:.1f}px، تغطية حبر وسيطها "
                f"{st['coverage_median']:.0%} وأدناها {st['coverage_min']:.0%}")
    raise fail(
        f"معايرة المناطق مرفوضة: عُزلت كتلة النص في {len(data)} من "
        f"{len(candidates)} صفحة عيّنة؛ مسار نطاقات الأسطر: "
        f"{describe(band_stats)}؛ مسار صندوق الكتلة: {describe(bbox_stats)} "
        "(يلزم 6+ صفحات ووسيط تغطية حبر 80%+ وبقايا صغيرة). "
        "هندسة الصفحة الرسمية لا تطابق ayahinfo بهذا التحويل — افحص "
        "صفحة مولّدة بصريًا، والتجاوز الصريح بعد الفحص --force-calibration.")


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



# ---------------------------------------------------------------- قصّ الهوامش

def remove_green(img):
    """يحوّل الأخضر الفاتح (إطار الصفحة ولوحتا الفاتحة/أول البقرة
    وعلامات الآيات) إلى أبيض، بطلب عمر: بلا خلفية خضراء.

    القناع: قناة الأخضر تتجاوز أكبر الأحمر/الأزرق بأكثر من 18، وهو
    ما يميّز الأخضر الفاتح عن النص الأسود والزخرفة الذهبية (أحمرها
    أعلى من أخضرها فتبقى) وعن الأبيض. النص والآيات لا تُمسّ."""
    from PIL import Image, ImageChops
    r, g, b = img.convert("RGB").split()
    excess = ImageChops.subtract(g, ImageChops.lighter(r, b))
    mask = excess.point(lambda v: 255 if v > 18 else 0)
    return Image.composite(Image.new("RGB", img.size, "white"),
                           img.convert("RGB"), mask)


def content_bbox(img, pad_frac: float = 0.004):
    """صندوق محتوى الصفحة (x0,y0,x1,y1) بالبكسل: كل ما ليس أبيض تقريبًا.

    الصفحات الرسمية فيها هوامش بيضاء واسعة حول الإطار، وصفحتا الفاتحة
    وأول البقرة لوحة خضراء أضيق بكثير من القماش، فتظهر الصفحة صغيرة
    وسط الشاشة. القناع: فرق أي قناة عن الأبيض > 12 (الأخضر الفاتح
    للوحة يلتقطه، والأبيض/الكريمي الفاتح جدًا لا). الإسقاط بعتبة
    صغيرة يتجاهل بقعًا معزولة، وحشوة صغيرة تحفظ حافة الإطار."""
    from PIL import ImageChops
    diff = ImageChops.difference(img.convert("RGB"),
                                 img.convert("RGB").point(lambda v: 255))
    mask = diff.convert("L").point(lambda v: 255 if v > 12 else 0)
    w, h = mask.size
    cols = _col_frac(mask); rows = _row_frac(mask)
    xs = [x for x, v in enumerate(cols) if v > 0.001]
    ys = [y for y, v in enumerate(rows) if v > 0.001]
    if not xs or not ys:
        return (0, 0, w, h)
    pad_x = max(2, round(pad_frac * w)); pad_y = max(2, round(pad_frac * h))
    return (max(0, xs[0] - pad_x), max(0, ys[0] - pad_y),
            min(w, xs[-1] + 1 + pad_x), min(h, ys[-1] + 1 + pad_y))


def crop_pages(page_images: dict[int, Path], zones, scale: float,
               target_w: int) -> dict:
    """يقصّ هوامش كل صفحة ويعيد كتابتها بعرض target_w وارتفاع متناسب،
    ويحوّل مناطق آياتها إلى فضاء الصورة المقصوصة (800x1294 منطقيًا:
    القارئ يستخدم النسب المئوية، فتبقى المناطق فوق آياتها بالضبط).

    يُستدعى بعد المعايرة على الصفحات الكاملة، فلا تتأثر دقة المعايرة.
    قصّ لا يقلّ عن 32% من العرض و30% من الارتفاع (بعد إزالة الأخضر يبقى النص وحده، ولوحتا الفاتحة/أول البقرة أضيق) وإلا أُبقيت الصفحة
    كما هي (حماية من كشف خاطئ يبتلع نصًا)."""
    from PIL import Image
    stats = {"cropped": 0, "kept": 0, "width_frac_median": None,
             "height_frac_median": None, "sample": {}}
    w_fracs, h_fracs = [], []
    for p in sorted(page_images):
        path = page_images[p]
        with Image.open(path) as im:
            img = remove_green(im.convert("RGB"))
        x0, y0, x1, y1 = content_bbox(img)
        cw, ch = x1 - x0, y1 - y0
        if cw < 0.32 * img.width or ch < 0.30 * img.height:
            img.quantize(colors=256).save(path)  # الأخضر يُزال على أي حال
            stats["kept"] += 1
            continue
        cropped = img.crop((x0, y0, x1, y1))
        new_h = max(1, round(target_w * ch / cw))
        cropped = cropped.resize((target_w, new_h), Image.LANCZOS)
        cropped.quantize(colors=256).save(path)
        # مناطق الآيات: من فضاء القماش الكامل (منطقي) إلى المقصوص
        for r in zones[p]:
            i, x, y, w, h = r
            nx = (x * scale - x0) / cw * LOGICAL_W
            ny = (y * scale - y0) / ch * LOGICAL_H
            nw = w * scale / cw * LOGICAL_W
            nh = h * scale / ch * LOGICAL_H
            nx = min(max(nx, 0), LOGICAL_W - 1)
            ny = min(max(ny, 0), LOGICAL_H - 1)
            r[1], r[2] = round(nx), round(ny)
            r[3] = min(max(round(nw), 1), LOGICAL_W - r[1])
            r[4] = min(max(round(nh), 1), LOGICAL_H - r[2])
        stats["cropped"] += 1
        w_fracs.append(cw / img.width); h_fracs.append(ch / img.height)
        if p in (1, 2, 3, 50, 604):
            stats["sample"][str(p)] = {"crop_px": [x0, y0, x1, y1],
                                       "out_px": [target_w, new_h]}
    if w_fracs:
        stats["width_frac_median"] = round(statistics.median(w_fracs), 4)
        stats["height_frac_median"] = round(statistics.median(h_fracs), 4)
    return stats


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
        print(f"معايرة المناطق ({calib['method']}): "
              f"{len(calib['sample_pages'])} صفحة عيّنة، "
              f"وسيط بقايا {calib['residual_median_px']:.2f}px، "
              f"p95 {calib['residual_p95_px']:.2f}px (فضاء 800x1294)، "
              f"تغطية حبر وسيطها {calib['coverage_median']:.0%} "
              f"وأدناها {calib['coverage_min']:.0%}.")
    zones = transform_boxes(boxes, calib)
    crop_stats = crop_pages(page_images, zones, scale, args.width)
    print(f"قصّ الهوامش: {crop_stats['cropped']} صفحة قُصّت و"
          f"{crop_stats['kept']} أُبقيت؛ وسيط عرض المحتوى "
          f"{crop_stats['width_frac_median']} من القماش.")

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
        "margin_crop": crop_stats,
        "render_sample": {k: render_info[k] for k in list(render_info)[:3]},
    }
    (args.output_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"تم: {len(page_images)} صفحة بعرض {args.width} (ارتفاع متناسب بعد القصّ) + مناطق "
          f"{len(seen)} آية. افحص بصريًا الصفحات 1 و2 و50 و604 قبل النشر.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
