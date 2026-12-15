"""Create the one-page Classic distribution with the project's credits and notices."""
import argparse
from pathlib import Path
import re
from urllib.parse import urljoin
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from bundle import build

ROOT = Path(__file__).resolve().parents[1]


def notices(root):
    for parent in ("licenses", "src/assets/environment", "src/assets/props"):
        files = (root / parent).rglob("*" if parent == "licenses" else "CREDITS.txt")
        for source in sorted(files):
            if not source.is_file():
                continue
            name = source.relative_to(root).as_posix()
            if parent != "licenses":
                name = "licenses/" + name.removeprefix("src/assets/").replace("/CREDITS.txt", ".txt")
            yield name, source.read_bytes()
    yield "licenses/Pier-THREE.txt", (root / "modes/pier-07/vendor/THREE-LICENSE").read_bytes()
    credits = (root / "docs/credits.md").read_text("utf-8")
    # Retain local links to the notices. Other references point to source.
    def target(match):
        path = match[1]
        if path.startswith("#"):
            return match[0]
        dest = urljoin("https://github.com/Kamausi/Salvo/blob/main/docs/", path)
        if path.startswith("../licenses/"):
            dest = path[3:]
        elif path.startswith("../src/assets/") and path.endswith("/CREDITS.txt"):
            dest = "licenses/" + path[len("../src/assets/"):-len("/CREDITS.txt")] + ".txt"
        return "](" + dest + ")"
    yield "CREDITS.md", re.sub(r"\]\(([^)\s]+)\)", target, credits).encode()


def archive(root, out, name, page):
    entries = dict(notices(root))
    entries[name] = page
    if out.suffix.lower() != ".zip":
        raise ValueError("Choose a .zip output file")
    out.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(out, "w") as result:
        for path, data in sorted(entries.items()):
            info = ZipInfo(path)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            result.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(out) as result:
        if [path for path in result.namelist() if path.endswith(".html")] != [name]:
            raise ValueError("Expected one game page")
        for path, data in entries.items():
            if result.read(path) != data:
                raise ValueError(f"Archive mismatch for {path}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "dist/SALVO-Classic.zip")
    args = parser.parse_args()
    page = build(str(ROOT / "src"))
    if page != (ROOT / "index.html").read_bytes():
        raise SystemExit("Stale index.html. Run python3 tools/bundle.py first.")
    archive(ROOT, args.out, "index.html", page)
    print(f"{args.out} ({args.out.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
