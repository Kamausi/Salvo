#!/usr/bin/env python3
"""Read local fab-megascans-mcp slots. Never start the plugin or copy assets."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PureWindowsPath
import re
import sys


def cache_root():
    if os.getenv("FAB_CACHE_DIR", "").strip():
        return Path(os.environ["FAB_CACHE_DIR"])
    if os.getenv("FAB_DATA_DIR", "").strip():
        return Path(os.environ["FAB_DATA_DIR"]) / "cache"
    if sys.platform == "darwin":
        base = Path.home() / "Library/Application Support"
    elif sys.platform == "win32":
        base = Path(os.getenv("LOCALAPPDATA") or Path.home() / "AppData/Local")
    else:
        base = Path(os.getenv("XDG_DATA_HOME") or Path.home() / ".local/share")
    return base / "fab-megascans-mcp/cache"


def child(root, name):
    # Manifest assetDir and archivePath may refer to another machine. The
    # only authority for file access here is the slot supplied by the user.
    if not isinstance(name, str) or not name or PureWindowsPath(name).anchor:
        raise ValueError("expected a relative slot path")
    file = root
    for part in name.replace("\\", "/").split("/"):
        if part in ("", ".", "..") or ":" in part:
            raise ValueError("invalid slot path")
        file /= part
        if file.is_symlink():
            raise ValueError("symlink inside asset slot")
    if not file.is_file():
        raise ValueError("missing asset file")
    return file


MAPS = {
    "albedo": ("albedo", "basecolor", "diffuse"),
    "normal-gl": ("normalgl", "normalopengl", "normalogl"),
    "normal-dx": ("normaldx", "normaldirectx"),
    "normal-unknown": ("normal", "nrm"),
    "roughness": ("roughness", "rough"),
    "metalness": ("metalness", "metallic"),
    "occlusion": ("ao", "ambientocclusion"),
    "height": ("displacement", "height"),
    "packed": ("orm", "arm", "ordp", "occlusionroughnessmetallic"),
}


def file_role(path):
    extension = path.suffix.lower()
    if extension in {".glb", ".gltf", ".obj", ".fbx", ".usd", ".usdz", ".blend"}:
        return "model"
    if extension in {".png", ".jpg", ".jpeg", ".exr", ".tif", ".tiff", ".tga", ".webp", ".bmp"}:
        stem = re.sub(r"[-_. ](?:\d+k|\d{3,5})$", "", path.stem.lower())
        stem = re.sub("[^a-z0-9]", "", stem)
        for role, endings in MAPS.items():
            if stem.endswith(endings):
                return role
        return "other-image"
    return "other"


def inspect_slot(slot, manifest, verify):
    files = manifest["extractedFiles"]
    if not isinstance(files, list) or not files:
        raise ValueError("missing extractedFiles")
    rows = []
    for name in sorted(files):
        path = child(slot, name)
        row = dict(file=path.relative_to(slot).as_posix(), role=file_role(path), bytes=path.stat().st_size)
        if verify:
            with path.open("rb") as stream:
                row["sha256"] = hashlib.file_digest(stream, "sha256").hexdigest()
        rows.append(row)
    # Upstream sha256 refers to the download, never to the extracted files.
    # Most ZIPs are deleted after extraction. A fresh local digest for a
    # texture is useful for tracking changes but cannot authenticate a ZIP.
    archive = manifest.get("archivePath")
    state = "not retained" if not archive else "unchecked"
    if archive and verify:
        path = child(slot, PureWindowsPath(archive).name)
        with path.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != manifest["sha256"]:
                raise ValueError("download SHA-256 mismatch")
        state = "matches manifest"
    result = {k: manifest[k] for k in ("uid", "title", "seller", "normalizedFormat", "tier")}
    if not all(isinstance(v, str) for v in result.values()):
        raise ValueError("invalid listing metadata")
    result.update(download=state, files=rows, license="review listing and acquisition terms before use")
    return result


def inventory(cache, query="", verify=False):
    # Do not follow absolute paths from index.json. Scanning only committed
    # slots also avoids browser profiles, thumbnails and temporary downloads.
    assets = cache / "assets"
    if assets.is_symlink() or not assets.is_dir():
        raise ValueError("no Fab assets directory, pass --cache pointing to a local cache")
    items, errors = [], []
    for listing in sorted(assets.iterdir()):
        if listing.is_symlink() or not listing.is_dir():
            continue
        for slot in sorted(listing.iterdir()):
            if slot.is_symlink() or not slot.is_dir() or ".old-" in slot.name:
                continue
            try:
                manifest = json.loads(child(slot, "asset-manifest.json").read_text(encoding="utf-8"))
                fields = [manifest[k] for k in ("title", "seller", "uid")]
                if query.casefold() not in " ".join(fields).casefold():
                    continue
                items.append(inspect_slot(slot, manifest, verify))
            except (KeyError, ValueError, TypeError, OSError) as exc:
                # Keep machine paths and any unrecognized fields out of reports.
                reason = str(exc) if type(exc) is ValueError else "invalid or unreadable manifest or file"
                errors.append(dict(slot=slot.relative_to(cache).as_posix(), error=reason))
    return dict(items=items, errors=errors)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=cache_root(), help="directory containing assets/")
    parser.add_argument("--query", default="", help="match listing name, ID or seller")
    parser.add_argument("--verify", action="store_true", help="hash local files and check retained downloads")
    args = parser.parse_args()
    try:
        report = inventory(args.cache.expanduser(), args.query, args.verify)
    except (ValueError, OSError) as exc:
        parser.error(str(exc))
    print(json.dumps(report, indent=2))
    return int(bool(report["errors"]))


if __name__ == "__main__":
    sys.exit(main())
