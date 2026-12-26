from pathlib import Path
from PIL import Image, ImageOps
import os

ROOT = Path(__file__).resolve().parents[1]
EXTS = {".png", ".jpg", ".jpeg"}
TEXT_EXTS = {".html", ".css", ".js", ".json", ".webmanifest", ".xml"}
mapping = {}
stats = []

def limit_for(path):
    p = path.as_posix().lower()
    if "/skins/" in p or p.startswith("skins/") or path.name.lower().startswith("kapsel"):
        return 512
    if "/campaign/tracks/" in p or p.startswith("campaign/tracks/") or "stage" in path.stem.lower():
        return 1920
    if "/assets/menu/" in p or p.startswith("assets/menu/"):
        if any(x in path.stem.lower() for x in ("bg", "menu", "start", "deska", "gracze")):
            return 1920
        return 1440
    return 1920

for path in list(ROOT.rglob("*")):
    if not path.is_file() or path.suffix.lower() not in EXTS:
        continue
    rel = path.relative_to(ROOT)
    if any(part in {".git", ".github", "node_modules"} for part in rel.parts):
        continue
    try:
        with Image.open(path) as source:
            if getattr(source, "is_animated", False):
                continue
            image = ImageOps.exif_transpose(source)
            has_alpha = "A" in image.getbands() or "transparency" in image.info
            max_side = limit_for(rel)
            if max(image.size) > max_side:
                scale = max_side / max(image.size)
                size = (max(1, round(image.width * scale)), max(1, round(image.height * scale)))
                image = image.resize(size, Image.Resampling.LANCZOS)
            image = image.convert("RGBA" if has_alpha else "RGB")
            target = path.with_suffix(".webp")
            if target.exists():
                target = path.with_name(path.stem + "-optimized.webp")
            image.save(target, "WEBP", quality=90 if has_alpha else 84,
                       method=6, alpha_quality=100, exact=False)
        old_size, new_size = path.stat().st_size, target.stat().st_size
        if new_size < old_size:
            mapping[rel.as_posix()] = target.relative_to(ROOT).as_posix()
            stats.append((rel.as_posix(), old_size, new_size, image.size))
            path.unlink()
        else:
            target.unlink(missing_ok=True)
    except Exception as exc:
        print(f"SKIP {rel}: {exc}")

# Update every local asset reference in the app's source/config files.
for file in ROOT.rglob("*"):
    if not file.is_file() or file.suffix.lower() not in TEXT_EXTS:
        continue
    if any(part in {".git", ".github", "node_modules"} for part in file.relative_to(ROOT).parts):
        continue
    try:
        content = file.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue
    updated = content
    for old, new in mapping.items():
        updated = updated.replace(old, new)
        # Also catch references that use a root-relative path without a leading slash.
        updated = updated.replace("/" + old, "/" + new)
    if updated != content:
        file.write_text(updated, encoding="utf-8")

before = sum(old for _, old, _, _ in stats)
after = sum(new for _, _, new, _ in stats)
print(f"Optimized {len(stats)} images: {before:,} -> {after:,} bytes ({(1-after/before)*100:.1f}% smaller)" if before else "No images needed optimization.")
for name, old, new, size in stats:
    print(f"{name}: {old:,} -> {new:,} bytes; {size[0]}x{size[1]}")
