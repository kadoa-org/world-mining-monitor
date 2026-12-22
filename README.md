# World Mining Monitor

An open dataset and browser-based explorer for global mine-level production.

**[Open the live app](https://www.kadoa.com/mining)** · **[Browse the production data](https://www.kadoa.com/mining/production)**

![World Mining Monitor](assets/mining-demo.jpg)

## Problem

Production data is public but scattered across company websites, filings, PDFs, and spreadsheets. A useful record must identify the commodity, amount, operation, period, unit, reporting basis, and exact source location.

Normalization is the difficult part, particularly outside standardized filings:

- Units vary: copper may appear in kilotonnes, million pounds, or wet metric tonnes.
- Fiscal calendars use different year-ends and period labels.
- Figures may represent payable metal, contained metal, consolidated production, or an equity-adjusted share.
- “Copper concentrate,” “Cu conc,” and “SX-EW cathode” are related but not interchangeable.
- Ownership and reporting methods are often buried in headings, footnotes, or surrounding text.

Units, product forms, periods, ownership, and reporting bases must remain explicit so that unlike figures are not silently combined.

## Solution and architecture

Instead of manually maintaining bespoke ETL for every company, LLMs help generate and repair deterministic pipeline code. Recurring runs execute that code, not free-form model output, and send unresolved cases for human review.

![Architecture of the mining data pipeline: reports are captured, extracted, normalized, validated, and integrated; a coding agent generates, tests, deploys, monitors, and repairs deterministic ETL code, escalating uncertain cases to human review.](assets/pipeline-architecture.png)

The pipeline has five stages:

1. **Capture:** Archive new company reports with a timestamp, hash, and version.
2. **Extract:** Use PDF parsers and Gemini 3.7 Flash to identify production facts and their source locations.
3. **Normalize:** Resolve units, periods, bases, and names through direct parsing, deterministic transformations, then an LLM only as a last resort.
4. **Validate:** Check schema, plausibility, recall, precision, and source evidence. A figure that fails is not published.
5. **Integrate:** Publish versioned data for the application and downstream use.

An agent generates, tests, deploys, monitors, and repairs the code. Every repair is retested; uncertain cases go to human review.

## Dataset

Records contain reported and normalized production values, their company, operation, commodity, product form, periods, basis, and source evidence.

The current dataset covers 60+ mining companies and 20+ commodities, including copper, gold, zinc, nickel, iron ore, aluminium, coal, silver, PGMs, and lithium.

| File | Description |
| --- | --- |
| [`public/data/mining.db`](public/data/mining.db) | SQLite database with production records, source evidence, mines and their owners, output per whole mine, and world production |
| [`data/sources.json`](data/sources.json) | Company investor-relations sources monitored for reports |

`production` holds what each company reported, on its own basis. `mine_output` holds one figure per mine, commodity and period for the whole mine, whoever owns it; the rankings use it.

## How the site is built

`bun run build` reads the database once and writes, for every page, an HTML file with its tables and a small JSON file the browser needs to take over. The database itself is not sent to readers. The production explorer loads its rows from `data/production.json`, and the evidence of one company when a source is opened.

- `src/pageData.js` decides which pages exist and what each shows.
- `src/rankings.js` lists the commodities with a "largest mines" page. The build fails if one has too few mines.
- `data/published-pages.json` lists every published address and the day its data last changed (the sitemap date). The build fails if an address would vanish without a redirect in `vercel.json`. Commit the file with each data update.
- Pages with little on them stay online but out of search and the sitemap: a company or mine with fewer than three production figures, and a commodity with fewer than three companies.

This repository contains the dataset snapshot, database builder, and web application. The report-extraction and pipeline-management code will follow.

## Run locally

Requires [Bun](https://bun.sh/).

```bash
git clone https://github.com/kadoa-org/world-mining-monitor.git
cd world-mining-monitor
bun install
bun run build     # production build, also writes the page data
bun run dev       # http://localhost:5180/mining/, uses the data of the last build
bun test
```

## Limitations

Coverage follows company disclosures: mine-level or consolidated, quarterly or half-yearly. Normalization does not make different product forms or reporting bases equivalent; material comparisons should be checked against the source evidence.

## License

The code is available under the [MIT License](LICENSE). Production data is sourced from public company reports and is provided for research and educational use.
