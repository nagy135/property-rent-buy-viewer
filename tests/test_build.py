"""Offline regression tests. All input is synthetic and exists only in temporary directories."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image

import build
import publish
import restore


def example(mode):
    town = "Example"
    day = "2000-01-01"
    url = "https://example.invalid/"
    offer = {
        "id": "demo",
        "town": town,
        "group": "new",
        "region": "core",
        "onRoute": True,
        "locationType": "Central",
        "station": town,
        "title": "Example </script> /*APP*/",
        "area": town,
        "street": "",
        "postcode": "",
        "floor": "Ground",
        "available": "Now",
        "terms": "",
        "summary": "",
        "source": "Example",
        "url": url,
        "extra": 0,
        "rooms": 3,
        "sqm": 80,
        "kitchen": {"status": "unknown"},
        "features": [],
        "addedVersion": 1,
        "location": {
            "lat": 50,
            "lng": 10,
            "precision": "town",
            "label": town,
            "source": url,
        },
        "photos": [{"file": "photos/test.jpg"}],
    }
    if mode == "buy":
        offer.update(price=100000, occupied="vacant", hausgeld=None)
    else:
        offer.update(warm=1000, cold=800, deposit=None)
    return dict(
        viewer={"mode": mode, "storage": mode, "brand": "Example", "region": town},
        route=[town],
        towns=[town],
        mainTowns=[town],
        busTowns=[],
        corridorTowns=[town],
        groups={"new": "All"},
        version=1,
        roundStartVersion=1,
        checked=day,
        nextSearchMinimum=1,
        minimumRooms=2,
        minimumSqmForTwoRooms=65,
        searchArea=town,
        map={
            "tileUrl": url + "{z}/{x}/{y}",
            "copyright": url,
            "attribution": "Example",
            "referenceCities": [{"name": town, "lat": 50, "lng": 11}],
        },
        townPopulations={
            town: {
                "population": 1,
                "municipalityCode": "00000000",
                "asOf": day,
                "source": url,
            }
        },
        offers=[offer],
        **(
            {"budget": 100000}
            if mode == "buy"
            else {"preferredBelow": 1000, "limitBelow": 1100}
        ),
    )


class BuildTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        base = Path(tmp.name)
        for module, key in [
            (build, "DATA"),
            (build, "DIST"),
            (restore, "DATA"),
            (publish, "DIST"),
        ]:
            self.enterContext(patch.object(module, key, base / key))

    def test_round_trip(self):
        for mode in ("rent", "buy"):
            data = example(mode)
            source = build.deployment(mode)
            (source / "photos").mkdir(parents=True)
            Image.new("RGB", (300, 150)).save(source / "photos/test.jpg")
            (source / "listings.json").write_text(json.dumps(data))
            page = build.build(mode).read_bytes()
            self.assertEqual(publish.embedded(page, "data"), data)
            media = publish.manifests(page, mode, data)
            thumb = build.DIST / media["thumbnails"]["photos/test.jpg"]
            with Image.open(thumb) as image:
                self.assertEqual(image.size, (200, 100))
            self.assertNotIn(b"Example </script>", page)
            source.rename(source.with_name(mode + "-backup"))

            def download(names, destination):
                for name in names:
                    (destination / name).parent.mkdir(exist_ok=True)
                    (destination / name).write_bytes((build.DIST / name).read_bytes())

            with (
                patch.object(restore, "ssh", return_value=page),
                patch.object(restore, "transfer", download),
            ):
                restore.restore(mode)
                self.assertEqual(build.build(mode).read_bytes(), page)
                with self.assertRaises(FileExistsError):
                    restore.restore(mode)
            with (
                patch.object(
                    publish,
                    "host_settings",
                    return_value=("host", "/root", "https://example.invalid/"),
                ),
                patch.object(publish, "ssh", return_value=b"changed"),
                self.assertRaisesRegex(RuntimeError, "Remote page changed"),
            ):
                publish.publish(mode)

    def test_mortgage_profile_stays_private(self):
        data = example("buy")
        data["viewer"]["transferTaxPct"] = 5
        data["offers"][0].update(photos=[], noPhotos=True)
        source = build.deployment("buy")
        source.mkdir(parents=True)
        (source / "listings.json").write_text(json.dumps(data))
        profile = source / "mortgage.json"
        defaults = {"income1": 2468, "income2": 1357, "cash": 67890}
        profile.write_text(json.dumps(defaults))
        page = build.build("buy")
        private = page.with_suffix(".private.html")
        self.assertEqual(
            publish.embedded(private.read_bytes(), "loanDefaults"), defaults
        )
        self.assertEqual(publish.embedded(private.read_bytes(), "data"), data)
        self.assertEqual(publish.embedded(page.read_bytes(), "loanDefaults"), {})
        self.assertEqual(page.read_text(), build.render("buy", data, {}, {}))
        rates = {
            "asOf": "2026-01-01",
            "sources": [
                {"url": "https://example.invalid/", "name": "Example", "note": "Test"}
            ],
            "bands": [{"maxShare": 100, "10": 3, "20": 4, "30": 5}],
        }
        profile.write_text(json.dumps({**defaults, "rates": rates}))
        build.build("buy")
        self.assertEqual(
            publish.embedded(private.read_bytes(), "loanDefaults")["rates"], rates
        )
        self.assertEqual(page.read_text(), build.render("buy", data, {}, {}))
        self.assertEqual(publish.embedded(private.read_bytes(), "data"), data)
        rates["bands"][0]["maxShare"] = 90
        with self.assertRaises(AssertionError):
            build.validate_rates(rates)
        profile.unlink()
        build.build("buy")
        self.assertFalse(private.exists())
        rent = build.render("rent", example("rent"), {}, {})
        self.assertNotIn("mortgage", rent.lower())

    def test_budget_boundaries(self):
        for mode in ("rent", "buy"):
            data = example(mode)
            build.validate(data)
            data["offers"][0]["extra"] = 1 if mode == "buy" else 100
            with self.assertRaises(AssertionError):
                build.validate(data)

    def test_worth_requires_a_complete_snapshot(self):
        data = example("rent")
        offer = data["offers"][0]
        data["worthMethod"] = "Average of independent ratings."
        with self.assertRaises(AssertionError):
            build.validate(data)
        for score in [0, 6.7, 10]:
            offer["worth"] = {"score": score, "reason": "Includes parking."}
            build.validate(data)
        for score in [-1, 10.1, 6.71, True, None, "5", float("nan")]:
            offer["worth"]["score"] = score
            with self.subTest(score=score), self.assertRaises(AssertionError):
                build.validate(data)
        for reason in ["  ", None, 1]:
            offer["worth"] = {"score": 5, "reason": reason}
            with self.subTest(reason=reason), self.assertRaises(AssertionError):
                build.validate(data)
        offer["worth"] = {"score": 5, "reason": "Includes parking."}
        del data["worthMethod"]
        with self.assertRaises(AssertionError):
            build.validate(data)

    def test_unsafe_inputs(self):
        for slug in ["../bad", "-option", "a;whoami", "A", "a/b"]:
            with self.assertRaises(ValueError):
                build.deployment(slug)
        data = example("rent")
        data["offers"][0]["photos"][0]["file"] = "../private.jpg"
        with self.assertRaises(ValueError):
            build.validate(data)
