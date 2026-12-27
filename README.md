# Idaho campaign contributions

Compare contributions logged with the Idaho Secretary of State by district, candidate, office, party and donor. Covers the current Sunshine portal, from January 1, 2024. Unofficial; not affiliated with the state.

## Put it online

1. Create a new **public** repository named `idaho-contributions`, with nothing in it.
2. On the repository page choose **uploading an existing file** and drag in everything from this folder. Commit.
3. Open **Settings > Pages** and set **Source** to **GitHub Actions**.
4. Check that `.github/workflows/publish.yml` arrived. Computers hide folders that start with a dot, so it may be missing. If so, choose **Add file > Create new file**, type `.github/workflows/publish.yml` as the name, paste in the contents of `publish-workflow-copy.txt`, and commit.
5. Open **Actions > Publish site > Run workflow**. In a few minutes the site is at `https://<your username>.github.io/idaho-contributions/`.

## Updates

The site refreshes from the state every Monday. To refresh it sooner, use step 5. If the state's site can't be reached, the live page stays as it was and the run shows as failed. Each scheduled or manual refresh adds a line to `refresh-log.csv`, which also keeps GitHub from pausing the schedule for inactivity.

## What's here

- `site/` is the page and its data
- `site/maps.json` and `site/places.json` hold the map outlines and city locations; they don't need updating
- `scripts/fetch.py` downloads the state's public files
- `scripts/build.py` matches contributions to districts and leaves out street addresses
- `scripts/measures.json` tidies ballot measure names and lists committees to treat as ballot measure committees; edit it to move a committee between the PACs and Initiatives tabs
- `scripts/same-donors.json` lists donors confirmed to be the same under different names or cities; add an entry to combine them
- `scripts/log.py` records each refresh

Map outlines are from [us-atlas](https://github.com/topojson/us-atlas) (Census Bureau data); city locations are from the [zipcodes](https://www.npmjs.com/package/zipcodes) package.
