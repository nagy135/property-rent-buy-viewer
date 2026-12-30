# Maintaining the property viewer

This public repository is the shared source for rental and purchase galleries. Keep all real data, original URLs, images, research, exports, credentials, generated pages and backups out of Git. The only deployment identifiers needed here are URL endings.

| Public path | Mode | Local input |
| --- | --- | --- |
| `/kinzigtal-rentals` | rent | `data/kinzigtal-rentals/listings.json` |
| `/kinzigtal-buy` | buy | `data/kinzigtal-buy/listings.json` |

## Working with a deployment

1. Read the **html-share** skill for the SSH destination, upload directory and origin. Use those values in ignored `data/host.json` as described in README.md. Never print credentials or commit host details.
2. On a clean checkout, run `python restore.py SLUG` for the deployment you need. Preserve existing local edits. When creating a new deployment, choose a fresh slug and unique `viewer.storage`. Never reuse a previous deployment's hash file.
3. Edit the local JSON and photos. Preserve IDs and storage prefixes so existing links, favourites and column preferences keep working. Keep the two markets separate. Put shared behaviour in `web/`, mode-specific pricing and labels in `web/mode/` and local names and policies in the snapshot.
4. For a listing refresh, verify sources, availability, charges, occupancy and location precision. Update `checked`, reviews and version fields together. Keep the official population, municipality code, reference date and source URL current for every town. Mark budget and size exceptions explicitly. Never invent camera positions, addresses or floor plans. A code migration alone leaves the listing date unchanged.
5. Run `python -m unittest discover -s tests`, then `python build.py SLUG` and `python tests/smoke.py SLUG`. For shared changes check both modes. Keep published JSON free of private notes. Every field can be downloaded by a visitor.
6. When asked to deploy, use `python publish.py SLUG` for the html-share upload. It stages `SLUG.html` after verifying `SLUG-images/`. Only publish the requested deployments. Preserve existing paths, avoid deleting old photos and never bypass a remote hash mismatch. Check the extensionless URL with curl for HTTP 200 and HTML content, then run `python tests/smoke.py --live SLUG`.
7. Before committing, inspect `git diff --cached --name-only` and the staged content. Never force-add ignored inputs or build outputs. Back up unpublished work privately.

## Release the shared viewer

Use the local checkout on `main` with its private deployment inputs. Push directly to `origin/main` and compare `git rev-parse HEAD` with `git ls-remote origin refs/heads/main` before publishing. The html-share host serves static files. It has no application checkout to pull, service to restart or Nix build to run. Resolve its SSH identity, absolute upload directory and HTTPS origin through the html-share skill and ignored `data/host.json` only.

For a shared release covering both markets, run the following from the repository root with Chrome installed. Run the first three checks before committing. After the push, publish those same tested builds without editing the inputs or source.

```sh
source .venv/bin/activate
python -m unittest discover -s tests
python build.py kinzigtal-rentals kinzigtal-buy
python tests/smoke.py --channel chrome kinzigtal-rentals kinzigtal-buy
python publish.py kinzigtal-rentals kinzigtal-buy
python tests/smoke.py --channel chrome --live kinzigtal-rentals kinzigtal-buy
```

The publisher uses curl to check each extensionless response for HTTP 200, HTML content type and byte equality with the tested build. It records the verified hash in each local data directory. If a release stops partway through, check each deployment separately before retrying.

## Release the purchase calculator

Keep household inputs in the ignored `data/<slug>/mortgage.json` only. The optional `dist/<slug>.private.html` embeds them in plain text. Never upload that file or sync the whole output directory. The regular purchase page must have an empty `loanDefaults` object. The transfer tax setting belongs in the purchase snapshot under `viewer.transferTaxPct`.

For a purchase-only release, run the shared build and local checks above for both modes. After pushing and verifying the branch, run `python publish.py kinzigtal-buy` followed by `python tests/smoke.py --channel chrome --live kinzigtal-buy`. Check the live calculator on desktop and mobile, including the absence of personal defaults. Leave rentals untouched.

The purchase smoke test opens each calculator explanation on desktop and mobile, checks focus after closing, and verifies that the public page starts with empty incomes and zero upfront cash. Run it against the regular page even when a private build exists. Keep private rate sources and household figures out of help text and test fixtures.
