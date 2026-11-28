#!/usr/bin/env python3
"""
Copy the committed app icons into the generated Android / iOS projects and
verify them.

`tauri android init` and `tauri ios init` create their projects from Tauri's
template, which ships Tauri's default icon. Our icons live in
src-tauri/icons/{android,ios} (regenerate with
`npx tauri icon assets/icon-manifest.json`), so CI copies them in after init.
The build fails if any launcher icon is missing or differs from ours.

Usage: python3 scripts/apply-mobile-icons.py android|ios [repo_root]
"""
import filecmp
import json
import shutil
import sys
from pathlib import Path


def fail(msg: str) -> None:
    print(f"::error::{msg}")
    sys.exit(1)


def android(root: Path) -> None:
    src = root / "src-tauri/icons/android"
    res = root / "src-tauri/gen/android/app/src/main/res"
    if not res.is_dir():
        fail(f"{res} not found; run `tauri android init` first")
    copied = []
    for f in sorted(src.rglob("*")):
        if f.is_file():
            dest = res / f.relative_to(src)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(f, dest)
            copied.append(dest)
    # Verify: every density has our launcher icons, and the adaptive icon uses our layers.
    for density in ("mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"):
        for name in ("ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"):
            ours, built = src / f"mipmap-{density}" / name, res / f"mipmap-{density}" / name
            if not built.exists() or not filecmp.cmp(ours, built, shallow=False):
                fail(f"Android icon {built} is missing or not ours")
    adaptive = (res / "mipmap-anydpi-v26/ic_launcher.xml").read_text()
    for layer in ("@mipmap/ic_launcher_foreground", "@mipmap/ic_launcher_background", "@mipmap/ic_launcher_monochrome"):
        if layer not in adaptive:
            fail(f"Adaptive icon does not reference {layer}")
    print(f"Android: copied {len(copied)} icon files into {res}")


def ios(root: Path) -> None:
    src = root / "src-tauri/icons/ios"
    sets = list((root / "src-tauri/gen/apple").glob("**/AppIcon.appiconset"))
    if not sets:
        fail("AppIcon.appiconset not found; run `tauri ios init` first")
    dest = sets[0]
    ours = {f.name for f in src.glob("*.png")}
    referenced = {img["filename"] for img in json.loads((dest / "Contents.json").read_text())["images"] if img.get("filename")}
    missing = referenced - ours
    if missing:
        fail(f"Xcode asset catalog expects icons we don't have: {sorted(missing)}")
    for name in sorted(ours):
        shutil.copyfile(src / name, dest / name)
    for name in referenced:
        if not filecmp.cmp(src / name, dest / name, shallow=False):
            fail(f"iOS icon {name} is not ours")
    print(f"iOS: copied {len(ours)} icon files into {dest} ({len(referenced)} referenced by Contents.json)")


if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] not in ("android", "ios"):
        fail("usage: apply-mobile-icons.py android|ios [repo_root]")
    repo = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent
    {"android": android, "ios": ios}[sys.argv[1]](repo)
