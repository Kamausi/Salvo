#!/usr/bin/env python3
"""Build an optional offline Classic walk. Never change the match or its HTML.

    python3 tools/build_old_town_walk.py --out dist/Old-Town.html
    python3 tools/build_old_town_walk.py --out dist/SALVO-Old-Town-Walk.zip
"""
import argparse
from pathlib import Path
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


HERE = Path(__file__).resolve().parent


def once(text, token, replacement):
    if text.count(token) != 1:
        raise ValueError(f"Classic integration point changed: {token[:60]!r}")
    return text.replace(token, replacement, 1)


def build_walk(root):
    sys.path.insert(0, str(root / "tools"))
    from bundle import build

    page = build(str(root / "src")).decode("utf-8")
    # Retain the Classic DOM and initialization dependencies. Replace just
    # the regular boot. The trailing cloud scripts are deliberately omitted.
    boot = "\n(async () => {\n  applyQuality();\n  if(BOOT_FAILED)"
    if page.count(boot) != 1:
        raise ValueError("Classic boot changed")
    page = page.partition(boot)[0]
    page = once(page, '<html lang="en">', '<html lang="en" data-old-town-walk>')
    page = once(page, '<title>Salvo</title>', """<title>Old Town · Vellara — Salvo</title>
<meta http-equiv="Content-Security-Policy" content="connect-src data: blob:; font-src data:; img-src data: blob:; media-src data: blob:; worker-src blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">""")
    canvas = '<canvas id="view"></canvas>'
    page = once(page, canvas, canvas + "\n" + (HERE / "old-town-walk.html").read_text("utf-8"))

    # No account, preferences, progression, lobby or companion requests,
    # including when the standalone file is served from an existing origin.
    page = page.replace('localStorage.', 'walkMemory.')
    page = once(page, 'window.__lobby = 1; renderLobby(); partyRefresh(); setTimeout(() => rankedRefresh(true), 0);', '')
    companion = "  if(document.documentElement.hasAttribute('data-pier-package'))"
    settings = "  $('frontSettings').onclick="
    if page.count(companion) != 1 or page.count(settings) != 1:
        raise ValueError("Classic companion discovery changed")
    page = page[:page.index(companion)] + page[page.index(settings):]

    # Reuse the map's acoustic scene and material-based local footsteps.
    page = once(page, 'if(STATE!=="play"&&STATE!=="theater"||document.hidden||!combatAudioFocused',
                'if(STATE!=="walk"||document.hidden||!combatAudioFocused')
    page = once(page, 'const own=i===0&&STATE==="play"&&F[p+7]>0;',
                'const own=i===0&&STATE==="walk"&&F[p+7]>0;')
    page += (HERE / "walk-feet.js").read_text("utf-8") + "\n"
    return page + (HERE / "old-town-walk.js").read_text("utf-8") + "\n</script>\n</body>\n</html>\n"


def archive_walk(root, out, page):
    """Keep the offline page, original notices and scan credits together."""
    with ZipFile(out, "w") as archive:
        def add(name, data):
            # ZipInfo's fixed epoch plus sorted entries keep local rebuilds
            # independent of checkout times, permissions and file order.
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)

        add("SALVO-Old-Town-Walk.html", page)
        for source in sorted((root / "licenses").rglob("*")):
            if source.is_file():
                add(source.relative_to(root).as_posix(), source.read_bytes())
        for source in sorted((root / "src/assets/environment").glob("*/CREDITS.txt")):
            add(f"licenses/environment/{source.parent.name}.txt", source.read_bytes())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=HERE.parent)
    parser.add_argument("--out", type=Path, default=Path("dist/Old-Town.html"))
    args = parser.parse_args()
    root, out = args.root.resolve(), args.out.resolve()
    if out == root / "index.html" or root / "src" in out.parents:
        parser.error("Select an output separate from Classic and its sources")
    page = build_walk(root).encode("utf-8")
    out.parent.mkdir(parents=True, exist_ok=True)
    if out.suffix.lower() == ".zip":
        archive_walk(root, out, page)
    else:
        out.write_bytes(page)
    print(f"{out} ({out.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
