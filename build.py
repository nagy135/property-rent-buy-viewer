"""Build a standalone HTML gallery and its content-addressed image directory."""

import argparse
import base64
import hashlib
import io
import json
import re
import tempfile
from datetime import date
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
DATA = ROOT / "data"
DIST = ROOT / "dist"


def deployment(slug):
    if not re.fullmatch("[a-z][a-z0-9-]*", slug):
        raise ValueError(f"Invalid deployment slug {slug!r}")
    return DATA / slug


def validate(data):
    if not __debug__:
        raise RuntimeError("Validation requires Python without -O")
    viewer = data["viewer"]
    assert viewer["mode"] in ("rent", "buy")
    assert all(viewer[k].strip() for k in ("brand", "region", "storage"))
    assert data["route"] and "new" in data["groups"]
    assert all(re.fullmatch("[a-z][a-z0-9-]*", key) for key in data["groups"])
    buying = viewer["mode"] == "buy"

    def check_url(url):
        parsed = urlsplit(url)
        assert parsed.scheme == "https" and parsed.hostname, "Expected HTTPS source"

    for key in ("tileUrl", "copyright"):
        check_url(data["map"][key])
    for station in data.get("stations", {}).values():
        check_url(station["source"])
    if data.get("railNotice"):
        check_url(data["railNotice"]["source"])
    for town in set(data["towns"]) | {o["town"] for o in data["offers"]}:
        record = data.get("townPopulations", {}).get(town, {})
        try:
            count = record["population"]
            code = record["municipalityCode"]
            source = urlsplit(record["source"])
            valid = (
                type(count) is int
                and count > 0
                and len(code) == 8
                and code.isdigit()
                and source.scheme == "https"
                and source.hostname
                and date.fromisoformat(record["asOf"]).isoformat() == record["asOf"]
            )
        except (KeyError, TypeError, ValueError):
            valid = False
        if not valid:
            raise ValueError(
                f"Look up the official population of {town} online and complete townPopulations in listings.json. See README.md."
            )
    latest = data.get("roundStartVersion", data["version"])
    assert 0 < latest <= data["version"]
    assert all((o.get("addedVersion") or 0) <= latest for o in data["offers"]), (
        "Start a new badge batch by setting roundStartVersion to this release"
    )
    assert all(0 < v <= latest for v in data.get("newsVersions", [latest]))
    rated = "worthMethod" in data
    if rated:
        assert isinstance(data["worthMethod"], str) and data["worthMethod"].strip()
    for o in data["offers"]:
        assert ("worth" in o) == rated, f"Incomplete Worth ratings for {o['id']}"
        if rated:
            worth = o["worth"]
            assert isinstance(worth, dict) and worth.keys() == {"score", "reason"}
            score = worth["score"]
            assert type(score) in (int, float) and 0 <= score <= 10
            assert round(score, 1) == score
            assert isinstance(worth["reason"], str) and worth["reason"].strip()
        if o["group"] != "archive":
            assert (
                o["town"] in data["corridorTowns"]
                and o["locationType"] != "Outlying village"
            )
        assert o["group"] in data["groups"]
        assert o["town"] in data["towns"]
        if o.get("nearby") or o["group"] == "archive":
            assert o["group"] == "archive" or not o["onRoute"]
        elif o["locationType"] == "Outlying village":
            assert (
                not o["onRoute"]
                and o["group"] != "new"
                and o["review"]["verdict"] == "breach"
            )
        else:
            assert o["onRoute"] == (o["town"] in data["mainTowns"])
            assert o["onRoute"] or o["town"] in data["busTowns"]
        if o["group"] == "check":
            assert o["flag"] and o["priceNote"]
        if "review" in o:
            review = o["review"]
            assert o["group"] == "archive" or review["asOf"] == data["checked"], (
                f"Refresh the review for {o['id']}"
            )
            assert review["verdict"] in ("breach", "check", "pass")
            issues = review["issues"]
            assert all(
                i["kind"] in ("breach", "risk", "preference")
                and i["label"].strip()
                and i["evidence"].strip()
                for i in issues
            )
            assert all(
                not i.get("source") or urlsplit(i["source"]).scheme == "https"
                for i in issues
            )
            assert (review["verdict"] == "breach") == any(
                i["kind"] == "breach" for i in issues
            )
            if review["verdict"] == "check":
                assert any(i["kind"] == "risk" for i in issues)

        def marked(rule, offer=o):
            return any(
                i.get("rule") == rule and i["kind"] == "breach"
                for i in offer.get("review", {}).get("issues", [])
            )

        if o["rooms"] < data["minimumRooms"] or (
            o["rooms"] < 3 and o["sqm"] < data["minimumSqmForTwoRooms"]
        ):
            assert marked("size"), o["id"]
        assert re.fullmatch(r"[A-Za-z0-9_-]+", o["id"])
        if buying:
            amount = o["price"]
        else:
            if o["warm"] is None:
                assert (
                    o["group"] in ("check", "archive") and o["costCheck"] == "charges"
                )
                amount = o["listedPrice"]
            else:
                amount = o["warm"]
            assert o["cold"] is None or 0 < o["cold"] <= amount
        assert amount > 0 and o["extra"] >= 0 and o["sqm"] > 0
        assert o["station"] and o["region"] in ("core", "west")
        within = (
            amount + o["extra"] <= data["budget"]
            if buying
            else amount + o["extra"] < data["limitBelow"]
        )
        assert within or marked("budget"), o["id"]
        check_url(o["url"])
        for key in ("additionalSource", "secondaryUrl"):
            if o.get(key):
                check_url(o[key])
        assert o["photos"] or (o.get("noPhotos") and not o.get("layout"))
        kitchen = o["kitchen"]
        assert kitchen["status"] in (
            "included",
            "fitted",
            "monthly",
            "buyout",
            "takeover",
            "none",
            "unknown",
        )
        if kitchen["status"] == "monthly":
            assert kitchen["price"] > 0 and isinstance(kitchen["inMonthlyTotal"], bool)
        if kitchen["status"] == "buyout":
            assert kitchen["price"] is None or kitchen["price"] > 0
        assert ("Kitchen" in o["features"]) == (
            kitchen["status"] in ("included", "fitted")
            or kitchen.get("inMonthlyTotal", False)
        )
        loc = o["location"]
        assert -90 <= loc["lat"] <= 90 and -180 <= loc["lng"] <= 180
        assert (
            loc["precision"] in ("address", "street", "district", "town")
            and loc["label"]
            and loc["source"]
        )
        assert loc["precision"] != "address" or o["street"]
        layout = o.get("layout")
        if layout:
            assert 0 < layout["confidence"] <= 100
            assert set(
                "".join(row for level in layout["levels"] for row in level)
            ) - set(".") == set(layout["rooms"])
            assert all(len(row) == 12 for level in layout["levels"] for row in level)
            assert all(
                1 <= n <= len(o["photos"])
                for room in layout["rooms"].values()
                for n in room["photos"]
            )
            assert all(
                1 <= n <= len(o["photos"]) and "camera" not in o["photos"][n - 1]
                for n in layout.get("planPhotos", [])
            )
            assert not layout["planPhoto"] or 1 <= layout["planPhoto"] <= len(
                o["photos"]
            )
        for n, p in enumerate(o["photos"], 1):
            path = Path(p["file"])
            if (
                path.is_absolute()
                or ".." in path.parts
                or path.suffix.lower() not in {".jpg", ".jpeg", ".webp"}
            ):
                raise ValueError(f"Unsafe photo path {path}")
            camera = p.get("camera")
            if camera is not None:
                assert layout and n != layout["planPhoto"]
                assert any(n in room["photos"] for room in layout["rooms"].values())
                level = camera["level"]
                assert type(level) is int and 1 <= level <= len(layout["levels"])
                grid = layout["levels"][level - 1]
                x, y = camera["x"], camera["y"]
                assert (
                    0 <= x < 12 and 0 <= y < len(grid) and grid[int(y)][int(x)] != "."
                )
                assert 0 <= camera["direction"] < 360 and camera["confidence"] in (
                    "low",
                    "moderate",
                    "high",
                )
    assert len({o["id"] for o in data["offers"]}) == len(data["offers"])


def store_image(assets, content, suffix):
    dest = assets / (hashlib.sha256(content).hexdigest() + suffix)
    if not dest.exists() or dest.read_bytes() != content:
        dest.write_bytes(content)
    return dest.relative_to(assets.parent).as_posix()


def photo_assets(root, assets, name):
    path = (root / name).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise ValueError(f"Missing or invalid listing photo: {name}")
    content = path.read_bytes()
    with Image.open(io.BytesIO(content)) as image:
        suffix = {"JPEG": ".jpg", "WEBP": ".webp"}.get(image.format)
        if not suffix:
            raise ValueError(f"Expected a JPEG or WebP listing photo: {name}")
        thumb = ImageOps.exif_transpose(image)
        thumb.thumbnail((200, 200))
        output = io.BytesIO()
        thumb.save(output, "WEBP", quality=76)
    return store_image(assets, content, suffix), store_image(
        assets, output.getvalue(), ".webp"
    )


def embed(obj):
    return json.dumps(
        obj, ensure_ascii=False, allow_nan=False, separators=(",", ":")
    ).replace("<", r"\u003c")


def fill(path, **values):
    # Only expand markers in the source. Never interpret a listing as a template.
    return re.sub(
        r"/\*([A-Z_]+)\*/",
        lambda m: values[m[1]],
        (WEB / path).read_text(encoding="utf-8"),
    )


def render(slug, data, photos, thumbnails, *, mortgage_defaults=None):
    viewer = data["viewer"]
    mode = viewer["mode"]
    buying = mode == "buy"
    brand = escape(viewer["brand"])
    label = "Flats for sale" if buying else "Flats to rent"

    def read(name):
        return (WEB / name).read_text(encoding="utf-8")

    styles = [
        "vendor/leaflet.css",
        "gallery.css",
        "plan.css",
        "viewer.css",
        "map.css",
        "criteria.css",
    ]
    if buying:
        styles.extend(["mode/buy.css", "mode/metro.css"])
    styles.append("theme.css")
    fonts = []
    for family, weights in (
        ("dm-sans", (400, 600, 700)),
        ("bricolage-grotesque", (700,)),
    ):
        fonts.append("/*" + read(f"vendor/{family}.license") + "*/")
        for weight in weights:
            path = WEB / "vendor" / f"{family}-{weight}.woff2"
            encoded = base64.b64encode(path.read_bytes()).decode("ascii")
            fonts.append(
                f"@font-face{{font-family:{family};font-weight:{weight};font-display:swap;"
                f"src:url(data:font/woff2;base64,{encoded}) format('woff2')}}"
            )
    leaflet = (
        "/*"
        + read("vendor/LICENSE")
        + "*/\n"
        + read("vendor/leaflet.js").split("//# sourceMappingURL=")[0]
        + "\n"
    )
    app = fill(
        "app.js",
        CRITERIA_JS=read("criteria.js"),
        MODE=read(f"mode/{mode}.js")
        + (read("mode/metro.js") + read("mode/mortgage.js") if buying else ""),
        IMAGES_JS=read("images.js"),
        MAP_JS=read("map.js"),
        PLAN_JS=read("plan.js"),
        VIEWER_JS=read("viewer.js"),
    )
    help_text = fill(
        f"mode/{mode}.html",
        BUDGET=f"€{data.get('budget', 0):,}",
        FIRST_TOWN=escape(data["route"][0]),
    )
    return fill(
        "template.html",
        SLUG=slug,
        TITLE=brand + " · " + label + " · " + escape(" to ".join(data["route"])),
        STYLES="\n".join([*fonts, *map(read, styles)]),
        MORTGAGE=fill("mode/mortgage.html", DEFAULTS=embed(mortgage_defaults or {}))
        if buying
        else "",
        BRAND=brand,
        MINIMUM=str(int(data["nextSearchMinimum"])),
        HELP=help_text,
        AREA_NOTE="<p>" + escape(viewer["areaNote"]) + "</p>"
        if viewer.get("areaNote")
        else "",
        BREACH="Outside target" if buying else "Outside limits",
        SMALL_LIMIT=escape(str(data["minimumSqmForTwoRooms"])),
        LEAFLET_JS=leaflet,
        APP=app,
        DATA=embed(data),
        PHOTOS=embed(photos),
        THUMBNAILS=embed(thumbnails),
    )


def validate_rates(market):
    date.fromisoformat(market["asOf"])
    assert market["sources"]
    for source in market["sources"]:
        url = urlsplit(source["url"])
        assert url.scheme == "https" and url.hostname
        assert source["name"].strip() and source["note"].strip()
    previous = 0
    for band in market["bands"]:
        assert previous < band["maxShare"] <= 100
        previous = band["maxShare"]
        for term in ("10", "20", "30"):
            assert type(band[term]) in (int, float) and 0 <= band[term] <= 100
    assert previous == 100


def build(slug):
    source = deployment(slug).resolve()
    data = json.loads((source / "listings.json").read_text(encoding="utf-8"))
    validate(data)
    assets = DIST / (slug + "-images")
    assets.mkdir(parents=True, exist_ok=True)
    photos, thumbnails = {}, {}
    for offer in data["offers"]:
        for photo in offer["photos"]:
            name = photo["file"]
            if name not in photos:
                photos[name], thumbnails[name] = photo_assets(source, assets, name)
    page = DIST / (slug + ".html")
    tmp = page.with_suffix(".tmp")
    tmp.write_text(render(slug, data, photos, thumbnails), encoding="utf-8")
    tmp.replace(page)

    # Keep personal figures out of the publishable page and listing export.
    profile = source / "mortgage.json"
    private = page.with_suffix(".private.html")
    if data["viewer"]["mode"] == "buy" and profile.is_file():
        defaults = json.loads(profile.read_text(encoding="utf-8"))
        if (
            not isinstance(defaults, dict)
            or set(defaults) - {"rates"} != {"income1", "income2", "cash"}
            or not all(
                type(n) in (float, int) and 0 <= n <= 1_000_000_000
                for key, n in defaults.items()
                if key != "rates"
            )
        ):
            raise ValueError("Check income1, income2 and cash in mortgage.json")
        if "rates" in defaults:
            validate_rates(defaults["rates"])
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", dir=DIST, delete=False
        ) as out:
            out.write(
                render(slug, data, photos, thumbnails, mortgage_defaults=defaults)
            )
        Path(out.name).replace(private)
        print(f"{private.name} · personal copy, keep private", flush=True)
    else:
        private.unlink(missing_ok=True)
    print(
        f"{page.name} · {len(data['offers'])} listings · {len(photos)} photos",
        flush=True,
    )
    return page


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("slugs", nargs="+")
    for slug in parser.parse_args().slugs:
        build(slug)
