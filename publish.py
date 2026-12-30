"""Publish a previously built and tested gallery via html-share."""

import argparse
import hashlib
import json
import re
import subprocess
import uuid
from pathlib import Path

from build import DATA, DIST, deployment, render, validate


def host_settings():
    settings = json.loads((DATA / "host.json").read_text())
    host, root, origin = (settings[k] for k in ("ssh", "root", "origin"))
    if not (
        re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9_.@-]*", host)
        and re.fullmatch(r"/[a-zA-Z0-9_/-]+", root)
        and root.strip("/")
        and re.fullmatch(r"https://[a-zA-Z0-9.-]+(:[0-9]+)?", origin)
    ):
        raise ValueError(
            "Check SSH destination, absolute remote directory and HTTPS origin"
        )
    return host, root, origin + "/"


def ssh(command, stdin=None):
    host, root, _ = host_settings()
    return subprocess.check_output(
        ["ssh", "-o", "BatchMode=yes", host, f"cd {root} && {command}"], input=stdin
    )


def embedded(html, key):
    tag = f'<script id="{key}" type="application/json">'.encode()
    return json.loads(html.split(tag, 1)[1].split(b"</script>", 1)[0])


def digest(content):
    return hashlib.sha256(content).hexdigest()


def manifests(html, slug, data):
    files = {p["file"] for o in data["offers"] for p in o["photos"]}
    result = {}
    for kind in ("photos", "thumbnails"):
        manifest = embedded(html, kind)
        if files != manifest.keys():
            raise ValueError(f"Incomplete {kind} manifest")
        for name in manifest.values():
            if not re.fullmatch(slug + r"-images/[a-f0-9]{64}\.(webp|jpg)", name):
                raise ValueError(name)
        result[kind] = manifest
    return result


def transfer(names, *, destination=None):
    host, root, _ = host_settings()
    remote = f"{host}:{root}/"
    paths = (
        [str(DIST) + "/", remote]
        if destination is None
        else [remote, str(destination) + "/"]
    )
    subprocess.run(
        [
            "rsync",
            "-r",
            "--checksum",
            "--files-from=-",
            "-e",
            "ssh -o BatchMode=yes",
            *paths,
        ],
        check=True,
        input=("\n".join(sorted(names)) + "\n").encode(),
    )


def verify_http(path, expected, mime):
    url = host_settings()[2] + path
    result = subprocess.check_output(
        [
            "curl",
            "-fsS",
            "--max-time",
            "45",
            "--retry",
            "2",
            "-w",
            "%{http_code} %{content_type}",
            url,
        ]
    )
    content, headers = result[: len(expected)], result[len(expected) :]
    if content != expected or not headers.startswith(("200 " + mime).encode()):
        raise RuntimeError(f"Unexpected HTTP response for {url}: {headers[:120]!r}")
    print(path, len(content), headers.decode(), flush=True)


def publish(slug, assets_only=False):
    source = deployment(slug)
    page = DIST / (slug + ".html")
    directory = slug + "-images"
    host, remote, _ = host_settings()
    html = page.read_bytes()
    data = json.loads((source / "listings.json").read_text())
    validate(data)
    media = manifests(html, slug, data)
    if html != render(slug, data, **media).encode():
        raise ValueError("Data or code changed since build. Rebuild and retest.")
    images, probes = set(), {}
    for kind, manifest in media.items():
        for key, name in manifest.items():
            image = DIST / name
            if digest(image.read_bytes()) != image.stem or (
                kind == "photos" and digest((source / key).read_bytes()) != image.stem
            ):
                raise ValueError(f"Changed image. Rebuild before publishing {key}")
            images.add(name)
            probes.setdefault((kind, image.suffix), name)

    previous = source / "published.sha256"
    before = previous.read_text().strip() if previous.exists() else None
    after = digest(html)
    live = (
        ssh(
            f"if test -e {page.name}; then sha256sum {page.name}; else echo missing; fi"
        )
        .decode()
        .split()[0]
    )
    if live == "missing":
        live = None
    if live != after and live != before:
        raise RuntimeError(
            "Remote page changed. Restore it in a separate checkout and reconcile before publishing."
        )
    if images:
        ssh(f"mkdir -p {directory} && chmod 755 {directory}")
        transfer(images)
        ssh(
            "sha256sum --quiet -c -",
            "".join(f"{Path(n).stem}  {n}\n" for n in images).encode(),
        )
        print(f"Checked {len(images)} remote image hashes", flush=True)
        for (_, suffix), name in probes.items():
            verify_http(
                name,
                (DIST / name).read_bytes(),
                "image/jpeg" if suffix == ".jpg" else "image/webp",
            )
    if assets_only:
        return
    if live != after:
        stage = f".{page.name}.{uuid.uuid4().hex}.upload"
        subprocess.run(
            ["scp", "-q", "-o", "BatchMode=yes", str(page), f"{host}:{remote}/{stage}"],
            check=True,
        )
        guard = "true" if live else f"test ! -e {page.name}"
        checks = (f"{live}  {page.name}\n" if live else "") + f"{after}  {stage}\n"
        ssh(
            f"{guard} && sha256sum --quiet -c - && chmod 644 {stage} && mv {stage} {page.name}",
            checks.encode(),
        )
    verify_http(slug, html, "text/html")
    previous.write_text(after + "\n")
    print(host_settings()[2] + slug, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets-only", action="store_true")
    parser.add_argument("slugs", nargs="+")
    args = parser.parse_args()
    for slug in args.slugs:
        publish(slug, args.assets_only)
