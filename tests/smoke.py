"""Exercise a built or published gallery in an isolated browser context."""

import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]


def check_share(page, slug, data, live):
    # Intercept native sharing and copying so tests never open a system sheet
    # or overwrite the user's clipboard.
    base = page.url if live else "https://gallery.invalid/" + slug
    if not live:
        page.route("https://**", lambda route: route.abort())
        page.route(
            base + "*",
            lambda route: route.fulfill(
                path=root / "dist" / (slug + ".html"), content_type="text/html"
            ),
        )
    offer = next(
        (o for o in data["offers"] if o["group"] != "new"), data["offers"][-1]
    )
    group = offer["group"]
    prefix = f"group={group}&" if group != "new" else ""
    expected = f"{base}?{prefix}home={offer['id']}"
    page.goto(expected + "&order=low#cards", wait_until="domcontentloaded")
    page.evaluate("""() => {
        Object.defineProperty(navigator, 'share', {writable: true,
            value: async payload => { window.shared = payload }});
        Object.defineProperty(navigator, 'clipboard', {
            value: {writeText: async text => { window.copied = text }}});
    }""")
    share = page.locator('#modal [data-action="share"]')
    share.tap()
    assert page.evaluate("window.shared.url") == expected
    page.evaluate("""() => {
        navigator.share = async () => { throw new DOMException('', 'AbortError') };
    }""")
    share.tap()
    assert page.evaluate("window.copied") is None
    page.evaluate("navigator.share = undefined")
    share.tap()
    assert page.evaluate("window.copied") == expected
    assert share.inner_text() == "Link copied"
    page.evaluate("() => { navigator.clipboard.writeText = undefined }")
    share.tap()
    assert page.locator("#manual[open] textarea").input_value() == expected
    page.goto(page.evaluate("window.shared.url"), wait_until="domcontentloaded")
    assert page.locator("#modal[open] #modalTitle").inner_text() == offer["title"]
    assert page.locator("#modal .gallery").get_attribute("data-home") == offer["id"]


def check_mortgage(page, home):
    assert json.loads(page.locator("#loanDefaults").text_content()) == {}
    preview = page.locator("#detailEstimate")

    def check_preview():
        assert preview.locator("table").inner_html() == page.locator(
            "#loanResults table"
        ).inner_html()
        assert preview.locator(".loanPrincipal strong").text_content() == page.locator(
            "#principal"
        ).text_content()
        assert preview.locator(".upfront").text_content() == page.locator(
            "#cashNote"
        ).text_content()

    assert preview.is_visible()
    if page.locator("#loanError").evaluate("el => el.hidden"):
        check_preview()
    assert page.locator("#modal .cost").evaluate("el => el.scrollWidth <= el.clientWidth")
    page.click("#estimate")
    dialog = page.locator("#mortgage[open]")
    assert dialog.evaluate("el => el.scrollWidth <= el.clientWidth")
    assert page.input_value("#income1") == page.input_value("#income2") == ""
    assert page.input_value("#cash") == "0"
    assert float(page.input_value("#purchase")) == home["price"] + home["extra"]
    if home.get("hausgeld") is None:
        if page.input_value("#dues"):
            assert page.is_visible("#duesNote")
            assert "estimated Hausgeld" in page.inner_text("#incomeNote")
    else:
        assert float(page.input_value("#dues")) == home["hausgeld"]

    # A synthetic scenario with known fees and fully amortising instalments.
    page.evaluate("document.querySelector('#loanFees').open = true")
    for field, value in {
        "transferTax": 5,
        "registry": 2,
        "broker": 3,
        "purchase": 200000,
        "cash": 40000,
        "dues": 200,
        "income1": 3000,
        "income2": 1000,
        "interest10": 0,
        "interest20": 0,
        "interest30": 0,
    }.items():
        page.fill("#" + field, str(value))
    assert page.inner_text("#principal") == "€180,000"
    check_preview()
    assert preview.locator(".sum b").text_content() == "€220,000"
    if home["price"] + home["extra"] != 200000:
        assert "€200,000" in preview.text_content()
    switch = dialog.get_by_role("switch", name="Visual help")
    assert switch.get_attribute("aria-checked") == "true"
    switch.click()
    page.click("#cashTitle")
    assert page.is_visible("#fieldMeaning") and not page.is_visible("#fieldMetro")
    page.keyboard.press("Escape")
    switch.click()
    titles = dialog.locator("input").evaluate_all(
        "inputs => inputs.map(input => input.getAttribute('aria-labelledby'))"
    )
    assert len(set(titles)) == len(titles) == 12 and "explainFees" in titles
    titles.remove("explainFees")
    explanations = set()
    for title in [*titles, "interestTitle"]:
        trigger = dialog.locator(f"button#{title}")
        assert trigger.locator("svg").is_visible()
        trigger.click()
        popup = page.locator("#fieldHelp[open]")
        assert popup.evaluate("el => el.scrollWidth <= el.clientWidth")
        explanations.add(popup.locator("h2").inner_text())
        assert popup.locator("#fieldMetro svg").is_visible()
        assert popup.locator("#fieldMetro svg").get_attribute("aria-label")
        assert popup.locator("#fieldMeaning").inner_text()
        entry = popup.locator("#fieldEntry").inner_text()
        assert entry
        if title == "brokerTitle":
            assert "€6,000" in entry
        page.keyboard.press("Escape")
        assert not popup.count() and dialog.is_visible()
        assert trigger.evaluate("el => el === document.activeElement")
    assert len(explanations) == 12
    assert page.inner_text("#principal") == "€180,000"
    page.click("#explainFees")
    help_dialog = page.locator("#feeHelp[open]")
    assert help_dialog.locator("#feeMetro svg").is_visible()
    assert help_dialog.evaluate("el => el.scrollWidth <= el.clientWidth")
    comparison = help_dialog.locator("#feeComparison")
    assert comparison.get_attribute("data-choice") == "unchecked"
    assert comparison.locator("tbody td").all_inner_texts() == [
        "€20,000", "€40,000",
        "€20,000", "€20,000",
        "€40,000", "€60,000",
        "€180,000", "€160,000",
    ]
    assert help_dialog.locator("dd").all_inner_texts() == [
        "€10,000", "€4,000", "€6,000", "€20,000",
    ]
    page.keyboard.press("Escape")
    assert not help_dialog.count() and dialog.is_visible()
    assert page.locator("#explainFees:focus").count()
    assert not page.is_checked("#separateFees")
    assert dialog.locator("tbody td:nth-child(2)").all_inner_texts() == [
        "€500",
        "€750",
        "€1,500",
    ]
    assert dialog.locator("tbody tr").first.locator("td").all_inner_texts() == [
        "€500",
        "€700",
        "17.5%",
    ]
    for term in (10, 20, 30):
        page.fill(f"#interest{term}", "4")
    assert dialog.locator("tbody td:nth-child(2)").all_inner_texts() == [
        "€859",
        "€1,091",
        "€1,822",
    ]
    page.check("#separateFees")
    assert page.inner_text("#principal") == "€160,000"
    dialog.locator(".mapClose").click()
    assert preview.is_visible()
    check_preview()
    page.click("#estimate")
    page.click("#explainFees")
    assert comparison.get_attribute("data-choice") == "checked"
    help_dialog.locator(".mapClose").click()
    assert page.is_checked("#separateFees")
    page.click("#resetRates")
    assert page.locator("#resetRates").is_hidden()
    assert page.locator(".loanRates input").evaluate_all(
        "inputs => inputs.every(el => el.value !== '' && el.validity.valid)"
    )
    page.fill("#dues", "")
    assert dialog.locator("tbody td:nth-child(3)").first.inner_text() == "—"
    page.fill("#cash", "300000")
    assert page.inner_text("#principal") == "€0"
    page.fill("#cash", "-1")
    assert page.is_visible("#loanError") and not page.is_visible("#loanResults")
    assert not preview.locator("table").count()
    page.click("#explainFees")
    assert "Cash upfront" in page.inner_text("#feeHelpError")
    page.keyboard.press("Escape")
    dialog.locator(".loanFoot button").click()
    assert float(page.input_value("#purchase")) == home["price"] + home["extra"]
    dialog.locator(".mapClose svg").click()
    assert page.is_visible("#modal") and not dialog.count()
    if page.locator("#loanError").evaluate("el => el.hidden"):
        check_preview()


def check(browser, slug, live):
    data = json.loads((root / "data" / slug / "listings.json").read_text())
    url = (root / "dist" / (slug + ".html")).as_uri()
    if live:
        url = (
            json.loads((root / "data" / "host.json").read_text())["origin"] + "/" + slug
        )
    errors = []

    def open_gallery(width, height, **options):
        page = browser.new_page(viewport={"width": width, "height": height}, **options)
        page.set_default_timeout(10000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        tiles = data["map"]["tileUrl"].split("{")[0]
        page.route(tiles + "**", lambda route: route.abort())
        page.goto(url, wait_until="domcontentloaded")
        return page

    def check_criteria(page):
        assert page.locator("header button").count() == 1
        assert page.locator("header").bounding_box()["height"] <= 44
        page.click("#conditions")
        dialog = page.locator("#criteria[open]")
        assert dialog.evaluate("el => el.scrollWidth <= el.clientWidth")
        assert data["searchArea"] in dialog.inner_text()
        budget = data["budget"] if buying else data["limitBelow"]
        assert f"€{budget:,}" in dialog.inner_text()
        assert dialog.locator("option").count() == len(data["offers"]) + 1
        home = data["offers"][-1]
        dialog.locator("select").select_option(home["id"])
        match = dialog.locator("#whyMatch")
        assert home["town"] in match.inner_text()
        if "worth" in home:
            assert home["worth"]["reason"] in match.text_content()
        match.locator("button.link").click()
        assert not dialog.count()
        gallery = page.locator("#modal[open] .gallery")
        assert gallery.get_attribute("data-home") == home["id"]
        page.keyboard.press("Escape")

    page = open_gallery(1366, 920, color_scheme="light")
    assert json.loads(page.locator("#data").text_content()) == data
    cards = page.locator("#cards article")
    buying = data["viewer"]["mode"] == "buy"
    offers = [o for o in data["offers"] if buying or o["group"] == "new"]
    assert cards.count() == len(offers) and not errors, errors
    assert page.locator("#overview.leaflet-container").count()
    rated = "worthMethod" in data
    assert page.locator('#order option[value="worth"]').count() == int(rated)
    if rated:
        page.select_option("#order", "worth")
        assert cards.evaluate_all("(cards)=>cards.map(el=>el.dataset.home)") == [
            o["id"] for o in sorted(offers, key=lambda o: -o["worth"]["score"])
        ]
        page.select_option("#order", "best")
    for group in [*data["groups"], "latest", "new"]:
        button = page.locator(f'#collections [data-group="{group}"]')
        button.click()
        assert cards.count() == int(button.locator("b").text_content())
        assert cards.locator(".worth").count() == (cards.count() if rated else 0)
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
    check_criteria(page)
    assert page.input_value("#budget") == str(limit)
    page.select_option("#budget", "")
    if offers:
        first = cards.first

        def check_worth(parent, touch=False):
            if not rated:
                return
            button = parent.locator(".worth")
            worth = offers[0]["worth"]
            if touch:
                button.tap()
            else:
                button.hover()
                assert button.locator(".worthTip").inner_text() == worth["reason"]
                assert button.locator(".worthTip").is_visible()
                button.click()
            dialog = page.locator("#worthDialog[open]")
            assert dialog.locator("h2").inner_text() == f"Worth {worth['score']:.1f}/10"
            assert dialog.locator("#worthReason").inner_text() == worth["reason"]
            assert dialog.evaluate("el => el.scrollWidth <= el.clientWidth")
            if touch:
                dialog.locator("button").tap()
            else:
                page.keyboard.press("Escape")
                assert button.evaluate("el => el === document.activeElement")
            assert not dialog.count()

        check_worth(first)
        if offers[0]["photos"]:
            first.scroll_into_view_if_needed()
            page.wait_for_function(
                "document.querySelector('#cards .view img')?.naturalWidth>0"
            )
        first.locator(".foot button").click()
        if buying:
            check_mortgage(page, offers[0])
        else:
            assert not page.locator("#estimate, #mortgage").count()
        check_worth(page.locator("#modal"))
        # A hovered Worth tooltip handles Escape before the surrounding dialog.
        page.mouse.move(0, 0)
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
        check_worth(page.locator("#viewer"))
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
        if rated:
            assert offers[0]["worth"]["reason"] in page.evaluate("favouriteRequest()")
        page.click("#saved")
    page.close()
    page = open_gallery(390, 844, is_mobile=True, has_touch=True, color_scheme="dark")
    check_criteria(page)
    for font in ("bricolage-grotesque", "dm-sans"):
        assert page.evaluate(
            """async name => (await document.fonts.load('700 18px ' + name)).length > 0""",
            font,
        )
    for scheme in ("dark", "light", "dark"):
        page.emulate_media(color_scheme=scheme)
        page.wait_for_function(
            "scheme => getComputedStyle(document.documentElement).colorScheme === scheme",
            arg=scheme,
        )
    if offers:
        check_worth(page.locator("#cards article").first, touch=True)
        if buying:
            page.locator("#cards .foot button").first.tap()
            check_mortgage(page, offers[0])
            page.keyboard.press("Escape")
        check_share(page, slug, data, live)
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
