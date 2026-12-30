"""Recover editable deployment inputs from a gallery already on html-share."""

import argparse
import json
import shutil
import tempfile
from pathlib import Path

from build import DATA, deployment, validate
from publish import digest, embedded, manifests, ssh, transfer


def restore(slug):
    dest = deployment(slug)
    if dest.exists():
        raise FileExistsError(f"Refusing to overwrite {dest}")
    html = ssh(f"cat {slug}.html")
    data = embedded(html, "data")
    validate(data)
    photos = manifests(html, slug, data)["photos"]
    with tempfile.TemporaryDirectory(dir=DATA) as directory:
        tmp = Path(directory)
        inputs = tmp / "inputs"
        inputs.mkdir()
        (inputs / "listings.json").write_text(
            json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        (inputs / "published.sha256").write_text(digest(html) + "\n")
        if photos:
            transfer(set(photos.values()), destination=tmp)
        for key, name in photos.items():
            path = Path(key)
            if (
                path.is_absolute()
                or ".." in path.parts
                or path.suffix.lower() not in {".jpg", ".jpeg", ".webp"}
            ):
                raise ValueError(f"Unsafe photo path {key}")
            source = tmp / name
            if digest(source.read_bytes()) != source.stem:
                raise ValueError(f"Photo hash mismatch for {key}")
            target = inputs / path
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
        inputs.rename(dest)
    print(f"Restored {slug} with {len(photos)} photos")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("slugs", nargs="+")
    for slug in parser.parse_args().slugs:
        restore(slug)
