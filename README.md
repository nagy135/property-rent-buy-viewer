# property-rent-buy-viewer

Build static, English-language property galleries from local JSON and photos. Each deployment has its own URL, listings, filters and browser storage. Both modes share a map, responsive cards, full-screen browsing, floor plans, camera positions, favourites and export.

* **Rent** compares monthly warm rent plus mandatory extras. It separates listings with uncertain costs and uses a strict upper limit.
* **Buy** compares the asking price plus mandatory purchases against an inclusive target. It shows the difference, price per square metre, occupancy, Hausgeld and commission. Acquisition fees are separate.

The Git repository contains source and tests. The generated page **is public** when deployed. It embeds the entire listing snapshot and two image manifests. Browsers load photos and thumbnails on demand. Leave private notes, credentials and unpublished leads out of the input JSON.

## Setup

Use Python 3.11 or newer. Building needs Pillow. The optional browser checks use Playwright.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest discover -s tests
```

Offline tests generate temporary inputs. See the `example()` function in [tests/test_build.py](tests/test_build.py) for the minimal shape of both modes.

## One directory per gallery

Choose a lowercase slug that starts with a letter and contains only letters, digits and hyphens. Put the snapshot in `data/<slug>/listings.json` and JPEG or WebP originals beneath the same directory. Each photo's `file` is relative to that directory. A clean checkout can recover an existing deployment with the restore command below.

| Field | Purpose |
| --- | --- |
| `viewer` | Set `mode` to `rent` or `buy`, plus `brand`, `region` and a stable, unique `storage` prefix. Optional `shortNames` and `areaNote` customise labels and help. |
| `checked`, `version`, `roundStartVersion`, `newsVersions` | Snapshot date, current release, latest batch and batches that receive New badges. |
| `route`, `towns`, `mainTowns`, `busTowns`, `corridorTowns` | Display order, selectable municipalities and geographic scope. The first route town anchors the local purchase filter. |
| `townPopulations`, `map`, `stations` | Sourced municipality figures, tile provider with attribution, reference cities and optional station coordinates. |
| `groups`, `offers` | Tab labels and listings in best-match order. Keep listing IDs stable across refreshes. Use `new` as the primary group. |
| `worthMethod`, `offers[].worth` | Optional snapshot-wide value ratings. Supply a public explanation of the method and give every offer a numeric `score` from 0 to 10 with at most one decimal place and a short, specific `reason`. Omit both fields for unrated galleries. |
| Rental settings | Set `preferredBelow` and `limitBelow`. Offers use `warm`, `cold`, `extra` and `deposit`. For unknown charges, use the check group, null warm rent, `listedPrice` and `costCheck` set to `charges`. |
| Purchase settings | Set `budget`. Offers use `price`, `extra`, `occupied`, `hausgeld` and `commission`. Optional tabs are `budget`, `local`, `vacant` and `tenanted`. |

Use numeric euro amounts. Give a mandatory extra an `extraLabel`. Link each listing to its HTTPS source. Record exceptions in `review.issues` with evidence. Locations carry address, street, district or town precision. Optional layouts use 12-column grids and one-based photo numbers. See [build.py](build.py) for validation.

### Mortgage estimates

Select any underlined field title to see what the value means and what to enter. The buying fees checkbox changes how the cash is used. Its title opens a comparison of both options with the current figures. Closing help keeps your edits.

Purchase details show estimated buying fees, the total purchase cost and the same monthly payments as the mortgage calculator. Choose **Edit mortgage estimate** to change the assumptions. The calculator compares full repayment over 30, 20 and 10 years at a constant nominal annual rate. Each term has its own editable rate. The public calculator starts at an illustrative 4%. It assumes monthly payments and no remaining balance. A lender may offer a different rate or a shorter fixed-rate period.

Set `viewer.transferTaxPct` in the purchase snapshot to the local transfer tax percentage. The calculator asks for a missing tax rate or an unrecognised commission. It uses the asking price plus required extras, estimates notary and registration at 2%, and takes fees from available cash unless the buyer chooses to pay them separately. The public calculator leaves an unknown Hausgeld blank. Income affects the displayed share of take-home pay only.

For private defaults, create an ignored `data/<slug>/mortgage.json` with three numeric euro amounts named `income1`, `income2` (monthly take-home pay) and `cash` (upfront funds). The build also writes `dist/<slug>.private.html` beside the regular page. The private file contains these amounts in plain text. Keep it local and never serve the entire output directory. Only the regular page is eligible for publication. The calculator keeps edits in memory until reload and leaves listing exports and shared links unchanged.

The private profile may also include a dated `rates` object with `asOf`, `sources` (name, HTTPS URL and note) and `bands`. Each band sets an inclusive `maxShare` of the price financed and nominal annual percentages under `10`, `20` and `30`. Order bands by increasing share through 100%. Update the date, assumptions and sources when refreshing the rates. The calculator keeps edited rates across homes until reset. With a rate profile, missing monthly Hausgeld is estimated from the median listed amount per square metre in this gallery and labelled in the calculator. Neither the rates nor estimates change the listing export.

### Worth

Worth compares asking prices and terms within the same market. A 0 means definitely not worth it, 5 means fair value and 10 means an unmistakable steal. Keep budget exceptions and uncertain charges visible regardless of score. Hover over the score for a preview or select it to read the explanation. The Highest worth sort applies to the current results and keeps best-match order for ties.

For a rated refresh, have ten independent reviewers assess the same snapshot with those anchors. Check that each returned exactly one integer score and explanation per listing ID. Give each rating equal weight and store the mean and a concise summary of the trade-offs, for example `"worth": {"score": 6.7, "reason": "The rent includes parking but heating costs extra."}`. Check the summary against the listing. Update the method and reassess when prices, terms or comparison listings change. Keep individual reviews and working files private.

## Build and check

```sh
python build.py my-gallery
python -m playwright install chromium
python tests/smoke.py my-gallery
```

Open `dist/my-gallery.html` with its sibling `my-gallery-images/` directory intact. The scripts accept multiple slugs. With Chrome already installed use `--channel chrome` instead of installing Chromium. The browser check skips external map tiles and exercises local map controls.

## Publish and recover

SSH, SCP, rsync and curl are needed for deployment. Configure the ignored file `data/host.json` with three strings from the html-share skill. Set `ssh` to the SSH destination, `root` to the remote upload directory and `origin` to the HTTPS origin without a trailing slash. Use the machine's SSH agent. Keep all access details out of Git.

```sh
# On a fresh checkout with access to an existing deployment
python restore.py my-gallery

# After editing local inputs or viewer code
python build.py my-gallery
python tests/smoke.py my-gallery
python publish.py my-gallery
python tests/smoke.py --live my-gallery
```

Skip restore for a new gallery. Publishing checks the tested build, syncs only referenced images, verifies their hashes, then replaces the HTML through a hidden staging file. It checks the public response and records the page hash locally in `published.sha256`. A changed remote page blocks an outdated publisher. Restore into a separate checkout and reconcile changes if that happens. Restore refuses to overwrite an existing data folder.

Restore recovers the published JSON and original photos. It regenerates thumbnails on the next build. Keep separate private backups of earlier snapshots and research. Old hashed images are retained on the host.

## Source layout

[web/template.html](web/template.html) and [web/app.js](web/app.js) provide the shared interface. The builder includes only the selected pricing and help files from [web/mode](web/mode). Map, plan, photo and full-screen controls live in separate modules. Leaflet is vendored with its [license](web/vendor/LICENSE).
