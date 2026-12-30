"""Exercise a built or published gallery in an isolated browser context."""

import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]


def check(browser, slug, live):
    data = json.loads((root / "data" / slug / "listings.json").read_text())
    url = (root / "dist" / (slug + ".html")).as_uri()
    if live:
        url = (
            json.loads((root / "data" / "host.json").read_text())["origin"] + "/" + slug
        )
    page = browser.new_page(viewport={"width": 1366, "height": 920})
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route(data["map"]["tileUrl"].split("{")[0] + "**", lambda route: route.abort())
    page.goto(url, wait_until="domcontentloaded")
    assert json.loads(page.locator("#data").text_content()) == data
    cards = page.locator("#cards article")
    buying = data["viewer"]["mode"] == "buy"
    offers = [o for o in data["offers"] if buying or o["group"] == "new"]
    assert cards.count() == len(offers) and not errors, errors
    assert page.locator("#overview.leaflet-container").count()
    for group in [*data["groups"], "latest", "new"]:
        button = page.locator(f'#collections [data-group="{group}"]')
        button.click()
        assert cards.count() == int(button.locator("b").text_content())
    limit = data["budget"] if buying else data["preferredBelow"]
    page.select_option("#budget", str(limit))

    def matches(o):
        if buying:
            return o["price"] + o["extra"] <= limit
        return (o["warm"] if o["warm"] is not None else o["listedPrice"]) + o[
            "extra"
        ] < limit

    assert cards.evaluate_all("(cards)=>cards.map(el=>el.dataset.home)") == [
        o["id"] for o in offers if matches(o)
    ]
    page.select_option("#budget", "")
    if offers:
        first = cards.first
        if offers[0]["photos"]:
            first.scroll_into_view_if_needed()
            page.wait_for_function(
                "document.querySelector('#cards .view img')?.naturalWidth>0"
            )
        first.locator(".foot button").click()
        cost = page.locator("#modal .cost").inner_text()
        assert ("Kaufpreis" if buying else "Kaltmiete") in cost
        page.keyboard.press("Escape")
        first.locator(".loc").click()
        page.wait_for_selector("#locationDialog[open]")
        page.keyboard.press("Escape")
        if any(o.get("layout") for o in offers):
            page.evaluate("openPlan(homes.find(o=>o.layout))")
            page.wait_for_selector("#planDialog[open] svg")
            page.keyboard.press("Escape")
        page.click("#fullScreen")
        page.wait_for_selector("#viewer[open] article")
        if len(offers) > 1:
            page.keyboard.press("ArrowDown")
            assert (
                page.locator("#viewer article").get_attribute("data-home")
                == offers[1]["id"]
            )
        page.click("#exitViewer")
        first.locator(".save").click()
        page.reload(wait_until="domcontentloaded")
        page.click("#saved")
        assert (
            cards.count() == 1 and first.get_attribute("data-home") == offers[0]["id"]
        )
        assert offers[0]["url"] in page.evaluate("favouriteRequest()")
        page.click("#saved")
    page.set_viewport_size({"width": 390, "height": 844})
    page.emulate_media(color_scheme="dark")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    page.close()
    print(f"{slug} passed", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("slugs", nargs="+")
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--channel", default="chromium")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        for slug in args.slugs:
            check(browser, slug, args.live)
        browser.close()
