# GATI Job Demand Dashboard

Sector dashboards of advertised job demand in GATI's skills-mobility corridors.
The first release covers Germany: healthcare, hospitality, construction and
logistics, built from a one-time collection of StepStone Germany job postings.

Live site: https://job-demand-dashboard.vercel.app/

The figures are job postings, not vacancies or hires, from a dated snapshot.
Each dashboard tab states the source, dates, counts, exclusions and limitations.

## Architecture

Collection and classification happen outside this repository. This repository
holds the build step that makes the data safe to publish, and the static site.

```mermaid
flowchart LR
  subgraph P["Pipeline (outside this repo)"]
    A["StepStone Germany<br/>search results"] --> B["Clean and translate<br/>(German to English)"]
    B --> C["Classify<br/>ISCO-08 occupation<br/>ISIC Rev.4 employer"]
    C --> D["Full sector CSVs<br/>with posting text"]
  end
  D --> E[("data-private/<br/>restricted, git-ignored")]
  E --> F["npm run build:data<br/>scripts/build-public-data.mjs"]
  F --> G[("data/&lt;country&gt;/&lt;sector&gt;.csv<br/>public, no text,<br/>names or links")]
  G --> H["Vercel<br/>static hosting"]
  H --> I["Browser: data-loader.js<br/>applies publication rules,<br/>dashboard.js draws charts"]
```

| Stage | Where | What happens |
| --- | --- | --- |
| Collection | Pipeline | Postings scraped once from StepStone Germany, top 20 result pages per sector search |
| Cleaning and classification | Pipeline (`jsx/` holds the employer-sector derivation scripts) | Text cleaned and translated, each posting coded to ISCO-08 and each employer to ISIC Rev.4 |
| Build for publication | `scripts/build-public-data.mjs` | Drops posting text, company names, links and salary. Hashes job and employer IDs. Removes emails and phone numbers from titles. Pre-computes visa and job-requirement tags |
| Hosting | Vercel | Static files, no server code, no API keys |
| Publication rules | `assets/js/sectors.js` (`GATI_RULES`), used by `data-loader.js` and `landing.js` | Removes duplicates, postings with no occupation code, postings outside the sector's ISCO groups, and postings with an unclear employer sector, and counts each |
| Display | `dashboard.js`, `chart-kit.js` | Charts, maps and tables, all from aggregate counts |

Scraping and deployment are separate: a new collection only reaches the site
when its files are rebuilt with `npm run build:data` and the files in `data/`
are committed.

## Files

```
index.html                   corridor landing page (Germany only for now)
germany.html                 sector cards for Germany
dashboard.html               dashboard shell, one per sector via ?sector=<id>
content/                     About, Qualifications and Visa tabs per sector
assets/js/sectors.js         sectors, ISCO scope per sector, publication rules
assets/js/data-loader.js     loads a sector CSV, applies the rules, builds DATA
assets/js/dashboard.js       renders every tab and the data note
assets/js/landing.js         sector cards with counted postings
assets/js/requirements-extractor.js   visa and job-requirement rules
scripts/build-public-data.mjs         data-private/ to data/ (npm run build:data)
data/<country>/<sector>.csv  public files the site loads
data-private/                full pipeline files (git-ignored, never committed)
jsx/                         employer-sector derivation scripts from the pipeline
```

## Update the data

1. Put the full pipeline CSVs in `data-private/<country>/<sector>.csv`.
2. Run `npm run build:data`.
3. Commit only the changed files in `data/` and push. Vercel redeploys.

See `data/README.md` for exactly what the build keeps, drops and adds.

## Add a sector

1. Add the full CSV to `data-private/` and run `npm run build:data`.
2. Add one entry to `SECTORS` in `assets/js/sectors.js`, including
   `scopeIsco`: the ISCO-08 groups that count as that sector's demand
   (2-digit entries match a sub-major group, 4-digit entries one unit group).

## Local preview

```
python3 -m http.server 8000
# open http://localhost:8000/
```

The pages fetch CSVs, so they need to be served over http rather than opened
as files.
