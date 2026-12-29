// What each page shows, worked out once at build time from the database. A page's data is one small JSON file that the
// prerenderer turns into HTML and the browser loads to make the page interactive; no page carries the whole dataset.
// Plain JS, so scripts/prerender.mjs and the tests import it without a bundler.
import {
  canonicalCommodity,
  commodityLabel,
  commodityTitle,
  commodityName,
  COMPANY_TICKERS,
  comparableQuarterlyPivot,
  slugify,
  splitProductionSeriesKey,
} from "./constants.js";
import { groupBy } from "./groupBy.js";
import { hasEnded, isQuarter, latestCoveredQuarter, newestFirst, yearAgoQuarter } from "./periods.js";
import { compareMines, COUNTED, latestYear, MIN_RANKED_MINES, productionBreadth, RANKED_COMMODITIES, rankMines } from "./rankings.js";

/** The front page has a card for each of these, with its largest mines. */
const CARD_COMMODITIES = RANKED_COMMODITIES.slice(0, 9);
const MINES_IN_CARD = 5;
/** A change is stated for a commodity with at least this many mines to compare. */
const MIN_COMPARED = 5;
/** Reported rows in a page's HTML; the rest load on request. */
const ROWS_IN_PAGE = 50;
/** A commodity fewer companies than this produce has no comparison to offer. */
const MIN_COMPANIES = 3;
/** Fewer figures than this make no series. */
const MIN_FIGURES = 3;

const sum = (values) => values.reduce((total, value) => total + value, 0);
const unique = (values) => [...new Set(values)];

/** The first text that fits a search result, else the last one cut at a word. */
export function fit(limit, ...candidates) {
  const found = candidates.find((text) => text && text.length <= limit);
  if (found) return found;
  const last = candidates.at(-1);
  return `${last.slice(0, limit - 1).replace(/[\s,;:]+\S*$/, "")}…`;
}
const title = (...candidates) => fit(60, ...candidates);
const description = (...candidates) => fit(155, ...candidates);

// ── dataset ──────────────────────────────────────────────────────────────────

/** Table rows as the database stores them, with canonical commodities and the lookups the pages need. */
export function buildDataset({ mines, production, mine_output, company_output, world_production, undisclosed_mines, updated }) {
  const canonical = (rows, keyOf) => {
    const seen = new Set();
    const out = [];
    // A figure filed under the commodity itself wins over one filed under a product of it.
    for (const direct of [true, false]) {
      for (const row of rows) {
        const name = canonicalCommodity(row.commodity);
        if (!name || (name.form === null) !== direct) continue;
        const next = { ...row, commodity: name.commodity };
        if ("product_form" in row) next.product_form = row.product_form ?? name.form;
        const key = keyOf?.(next);
        if (key && seen.has(key)) continue;
        if (key) seen.add(key);
        out.push(next);
      }
    }
    return out;
  };
  const records = canonical(production);
  const outputs = canonical(mine_output, (r) => `${r.mine_id}|${r.commodity}|${r.period}`);
  const mineList = mines.map((mine) => ({
    ...mine,
    owners: mine.owners ? JSON.parse(mine.owners) : [],
    former_ids: mine.former_ids ? JSON.parse(mine.former_ids) : [],
    commodities: unique(JSON.parse(mine.commodities || "[]").map((c) => canonicalCommodity(c)?.commodity).filter(Boolean)),
  }));
  const companies = unique(records.map((r) => r.company)).sort((a, b) => a.localeCompare(b));
  const slugOf = new Map(companies.map((company) => [company, slugify(company)]));
  const collisions = companies.length - new Set(slugOf.values()).size;
  if (collisions) throw new Error(`${collisions} companies share a page address; merge them in the pipeline`);

  return {
    updated,
    mines: mineList,
    mineById: new Map(mineList.map((mine) => [mine.id, mine])),
    records,
    recordsByCompany: groupBy(records, (r) => r.company),
    recordsByMine: groupBy(records.filter((r) => r.mine_id), (r) => r.mine_id),
    recordsByCommodity: groupBy(records, (r) => r.commodity),
    outputs,
    outputsByMine: groupBy(outputs, (o) => o.mine_id),
    outputsByCommodity: groupBy(outputs, (o) => o.commodity),
    companyOutput: canonical(company_output, (r) => `${r.company}|${r.commodity}|${r.period}`),
    world: new Map(world_production.map((w) => [w.commodity, w])),
    undisclosed: undisclosed_mines.map((u) => ({ ...u, commodity: canonicalCommodity(u.commodity).commodity })),
    companies,
    slugOf,
    year: latestYear(outputs),
    quarter: latestCoveredQuarter(outputs, (o) => o.mine_id, updated),
  };
}

// ── shared pieces ────────────────────────────────────────────────────────────

const EVIDENCE_FIELDS = [
  "source_url", "source_document_name", "source_page", "source_section", "source_table", "source_row", "source_column",
  "source_excerpt", "reported_value", "reported_unit", "reported_period", "derived_from",
];

/** One reported figure with its evidence, without the empty fields. */
export function slimRecord(r) {
  const row = {
    id: r.id, company: r.company, mine_id: r.mine_id, operation: r.operation, commodity: r.commodity,
    product_form: r.product_form, metric: r.metric, period: r.time_period, value: r.value_normalized ?? r.value,
    unit: r.unit_normalized || r.unit, basis: r.basis,
  };
  for (const field of EVIDENCE_FIELDS) row[field] = r[field];
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null && value !== undefined && value !== ""));
}

/** A resolved figure (one per mine or company and period) with its evidence. */
function figure(o) {
  return Object.fromEntries(
    Object.entries({
      value: o.value, unit: o.unit, period: o.period, company: o.company, counts: o.counts, note: o.note,
      basis: o.basis, explanation: o.explanation, source_url: o.source_url,
      source_document_name: o.source_document_name, source_page: o.source_page, source_excerpt: o.source_quote,
    }).filter(([, value]) => value !== null && value !== undefined && value !== ""),
  );
}

const companyRef = (data, name) => ({ name, slug: data.slugOf.get(name) ?? null });
const mineRef = (data, id) => {
  const mine = data.mineById.get(id);
  return mine ? { id, name: mine.name, country: mine.country } : null;
};

function mapPoint(mine) {
  return { id: mine.id, name: mine.name, company: mine.company, country: mine.country, lat: mine.lat, lng: mine.lng };
}

const words = (value) => value.replace(/_/g, " ");

/** Reported quarters by commodity, product and reporting basis, each value with the figure it comes from. */
function reportedSeries(records, options) {
  const pivot = comparableQuarterlyPivot(records, options);
  if (!pivot.quarters.length) return null;
  return {
    periods: pivot.quarters,
    series: pivot.commodities.map((key) => {
      const [commodity, form, basis] = splitProductionSeriesKey(key);
      return {
        label: [commodityLabel(commodity), form && words(form), basis !== "unknown" && words(basis)].filter(Boolean).join(", "),
        commodity,
        unit: pivot.unit[key],
        values: pivot.quarters.map((quarter) => {
          const value = pivot.get(key, quarter);
          if (value === null) return null;
          const source = pivot.getRecords(key, quarter);
          return source.length === 1 ? { ...slimRecord(source[0]), value } : { value };
        }),
      };
    }),
  };
}

/** One mine's output, whole mine, by period and commodity. */
function outputSeries(outputs, matches, limit) {
  const periods = unique(outputs.map((o) => o.period).filter(matches)).sort(newestFirst).slice(0, limit);
  if (!periods.length) return null;
  const rows = outputs.filter((o) => periods.includes(o.period));
  const series = [...groupBy(rows, (o) => `${o.commodity}|${o.unit}|${o.counts ?? ""}`).values()]
    .sort((a, b) => b.length - a.length)
    .map((values) => ({
      label: [commodityLabel(values[0].commodity), values[0].counts].filter(Boolean).join(", "),
      commodity: values[0].commodity,
      unit: values[0].unit,
      values: periods.map((period) => {
        const found = values.find((o) => o.period === period);
        return found ? figure(found) : null;
      }),
    }));
  return { periods, series };
}

const producing = (records) => records.filter((r) => r.metric === "production" && Number.isFinite(r.value_normalized));

/** The latest finished quarter with production; an unfinished quarter is only ever guidance or a mistake. */
const latestQuarter = (records, asOf) =>
  unique(producing(records).map((r) => r.time_period)).filter((period) => hasEnded(period, asOf)).sort(newestFirst)[0] ?? null;

function recentRecords(records) {
  return [...records].sort((a, b) => newestFirst(a.time_period, b.time_period) || a.id - b.id).slice(0, ROWS_IN_PAGE).map(slimRecord);
}

/** What was produced, without guidance for periods to come. */
const finished = (data, records) => records.filter((r) => r.metric === "production" && (!isQuarter(r.time_period) || hasEnded(r.time_period, data.updated)));

/** Share of world output, in per cent, that the mines with a full-year figure cover. */
function worldShare(data, commodity, comparable) {
  const world = data.world.get(commodity);
  return world && `FY${world.year}` === data.year && comparable > 0 ? { percent: (comparable / world.value) * 100, year: world.year, url: world.source_url, note: world.note } : null;
}

function mineRows(data, rows) {
  const previous = yearAgoQuarter(data.quarter);
  const changes = new Map();
  for (const commodity of unique(rows.map((o) => o.commodity)))
    for (const row of compareMines(data.outputsByCommodity.get(commodity), data.mineById, commodity, data.quarter, previous))
      changes.set(`${row.mine_id}|${commodity}`, row.change);
  return rows.map((o) => {
    const mine = data.mineById.get(o.mine_id);
    const latest = data.outputsByMine.get(o.mine_id).find((x) => x.commodity === o.commodity && x.period === data.quarter);
    return {
      mine: mineRef(data, o.mine_id),
      operator: companyRef(data, mine.company),
      owners: mine.owners.filter((owner) => !owner.until).map(({ company, share }) => ({ company, share })),
      year: figure(o),
      quarter: latest && latest.counts === o.counts ? { ...figure(latest), change: changes.get(`${o.mine_id}|${o.commodity}`) ?? null } : null,
    };
  });
}

// ── pages ────────────────────────────────────────────────────────────────────

function overviewPage(data) {
  const periods = unique(data.outputs.map((o) => o.period)).filter((p) => hasEnded(p, data.updated)).sort(newestFirst);
  const quarters = periods.slice(periods.indexOf(data.quarter), periods.indexOf(data.quarter) + 8);
  const shown = [...quarters, data.year];
  const points = mapOutputs(data, shown);
  const mineIds = unique(Object.values(points).flatMap((rows) => rows.map(([id]) => id)));
  const previous = yearAgoQuarter(data.quarter);
  return {
    path: "",
    title: "World Mining Monitor: Mine Production by Company",
    description: description(
      `Output of ${data.mines.length} mines and plants from the reports of ${data.companies.length} mining companies: copper, gold, silver, zinc, iron ore and more. Map, rankings, open data.`,
    ),
    data: {
      quarter: data.quarter,
      previous,
      year: data.year,
      map: { periods: shown, mines: mineIds.map((id) => mapPoint(data.mineById.get(id))), points },
      cards: CARD_COMMODITIES.map((commodity) => {
        const outputs = data.outputsByCommodity.get(commodity);
        const { mines } = rankMines(outputs, data.mineById, commodity, data.year);
        const breadth = productionBreadth(compareMines(outputs, data.mineById, commodity, data.quarter, previous));
        return {
          commodity,
          slug: slugify(commodity),
          unit: mines[0].unit,
          mines: mines.slice(0, MINES_IN_CARD).map((o) => ({ ...mineRef(data, o.mine_id), value: o.value })),
          breadth: breadth?.mines >= MIN_COMPARED ? breadth : null,
        };
      }),
    },
  };
}

/**
 * Rows for the map: period to [mine, commodity, value, unit]. Mines come from the resolved figures. Smelters and
 * refineries have no mine output, so they show what their company reports, never added to a mine's figure.
 */
function mapOutputs(data, periods) {
  const points = Object.fromEntries(periods.map((period) => [period, []]));
  const split = new Set(data.mines.filter((m) => m.part_of).map((m) => m.part_of));
  for (const o of data.outputs) if (points[o.period] && !split.has(o.mine_id)) points[o.period].push([o.mine_id, o.commodity, o.value, o.unit]);
  const resolved = new Set(data.outputs.map((o) => `${o.mine_id}|${o.commodity}`));
  const plants = new Map();
  for (const r of producing(data.records)) {
    if (!r.mine_id || !points[r.time_period] || resolved.has(`${r.mine_id}|${r.commodity}`)) continue;
    const key = `${r.time_period}|${r.mine_id}|${r.commodity}`;
    if (!plants.has(key) || plants.get(key).value_normalized < r.value_normalized) plants.set(key, r);
  }
  for (const r of plants.values()) points[r.time_period].push([r.mine_id, r.commodity, r.value_normalized, r.unit_normalized]);
  return points;
}

function recentReports(data) {
  const reports = [...groupBy(data.records.filter((r) => r.source_url && r.source_extracted_at && /\.pdf$/i.test(r.source_document_name)), (r) => r.source_url).values()];
  return reports
    .map((records) => ({
      company: companyRef(data, records[0].company),
      document: records[0].source_document_name,
      url: records[0].source_url,
      period: unique(records.map((r) => r.time_period)).filter((period) => hasEnded(period, data.updated)).sort(newestFirst)[0] ?? null,
      read: records.map((r) => r.source_extracted_at).sort().at(-1).slice(0, 10),
    }))
    .filter((report) => report.period)
    .sort((a, b) => b.read.localeCompare(a.read) || a.company.name.localeCompare(b.company.name))
    .slice(0, 6);
}

function rankingPage(data, commodity) {
  const outputs = data.outputsByCommodity.get(commodity) ?? [];
  const { mines, groups, comparable, uncounted } = rankMines(outputs, data.mineById, commodity, data.year);
  if (mines.length < MIN_RANKED_MINES)
    throw new Error(`/largest-${slugify(commodity)}-mines has ${mines.length} mines with a ${data.year} figure; the page is published and must not vanish`);
  const year = data.year.slice(2);
  const names = mines.slice(0, 3).map((o) => data.mineById.get(o.mine_id).name);
  const heading = commodity === "pgm" ? "Largest platinum and palladium mines" : `Largest ${commodityName(commodity)} mines`;
  const capitals = heading.replace(/\b(?!and\b)[a-z]/g, (letter) => letter.toUpperCase());
  return {
    path: `/largest-${slugify(commodity)}-mines`,
    title: title(`${capitals} in the World, ${year}`, `${capitals}, ${year}`),
    description: description(
      `${names.join(", ").replace(/, ([^,]*)$/, " and $1")} are the largest of ${mines.length} ${commodityName(commodity)} mines ranked by ${year} output, from company reports.`,
      `${names[0]} is the largest of ${mines.length} ${commodityName(commodity)} mines ranked by ${year} output, from company reports.`,
    ),
    data: {
      commodity,
      slug: slugify(commodity),
      heading: `${heading} in the world, ${year}`,
      year: data.year,
      quarter: data.quarter,
      unit: mines[0].unit,
      counted: COUNTED[commodity],
      world: worldShare(data, commodity, comparable),
      uncounted,
      mines: mineRows(data, mines),
      groups: mineRows(data, groups),
      undisclosed: data.undisclosed
        .filter((u) => u.commodity === commodity)
        .map((u) => ({ name: u.mine, id: data.mineById.has(u.mine_id) ? u.mine_id : null, operator: u.operator, country: u.country, reason: u.reason, group_total: u.group_total })),
    },
  };
}

function commodityPage(data, commodity) {
  const records = producing(data.recordsByCommodity.get(commodity));
  const outputs = data.outputsByCommodity.get(commodity) ?? [];
  const slug = slugify(commodity);
  const name = commodityName(commodity);
  const label = commodityLabel(commodity);
  const year = data.year.slice(2);
  const totals = data.companyOutput.filter((c) => c.commodity === commodity);
  const byYear = groupBy(totals, (c) => c.period);
  const before = new Map((byYear.get(`FY${year - 1}`) ?? []).map((c) => [c.company, c]));
  const ranking = (byYear.get(data.year) ?? [])
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((c) => {
      const last = before.get(c.company);
      return {
        company: companyRef(data, c.company),
        year: figure(c),
        change: last?.value > 0 && last.basis === c.basis && last.unit === c.unit ? (c.value / last.value - 1) * 100 : null,
      };
    });
  const { mines, groups, comparable } = rankMines(outputs, data.mineById, commodity, data.year);
  const world = worldShare(data, commodity, comparable);
  const countries = [...groupBy([...mines, ...groups], (o) => data.mineById.get(o.mine_id).country)].map(([country, rows]) => ({ country, value: sum(rows.map((o) => o.value)) })).sort((a, b) => b.value - a.value);
  const quarter = latestCoveredQuarter(outputs, (o) => o.mine_id, data.updated);
  const companies = [...groupBy(records, (r) => r.company)].map(([company, rows]) => ({
    company: companyRef(data, company),
    figures: rows.length,
    latest: latestQuarter(rows, data.updated) ?? unique(rows.map((r) => r.time_period)).sort(newestFirst)[0],
  })).sort((a, b) => b.figures - a.figures);
  const leader = ranking[0];
  return {
    path: `/commodity/${slug}`,
    title: title(`${commodityTitle(commodity)} Production by Company${leader ? `, ${year}` : ""}`),
    description: description(
      leader
        ? `${leader.company.name} produced the most ${name} in ${year} among ${ranking.length} companies we follow${mines.length ? `; ${data.mineById.get(mines[0].mine_id).name} is the largest mine` : ""}. From company reports.`
        : `${label} production reported by ${companies.length} mining ${companies.length === 1 ? "company" : "companies"}, by period, from company reports.`,
      `${label} production by company in ${year}, from company reports.`,
    ),
    // No comparison to offer with one or two producers.
    index: companies.length >= MIN_COMPANIES,
    data: {
      commodity,
      slug,
      year: data.year,
      quarter,
      previous: yearAgoQuarter(quarter),
      ranking,
      companies,
      mines: mineRows(data, mines.slice(0, 10)),
      ranked: RANKED_COMMODITIES.includes(commodity),
      breadth: quarter ? productionBreadth(compareMines(outputs, data.mineById, commodity, quarter, yearAgoQuarter(quarter))) : null,
      // Our mines name the leading country only where they hold most of the world's output.
      country: world?.percent >= 50 ? { name: countries[0].country, share: (countries[0].value / sum(countries.map((c) => c.value))) * 100 } : null,
      world,
    },
  };
}

function companyPage(data, company) {
  const records = data.recordsByCompany.get(company);
  const slug = data.slugOf.get(company);
  const actual = producing(records);
  const commodities = unique(records.map((r) => r.commodity)).sort();
  const byFigures = [...groupBy(actual, (r) => r.commodity)].sort((a, b) => b[1].length - a[1].length).map(([commodity]) => commodity);
  const totals = data.companyOutput.filter((c) => c.company === company);
  const years = unique(totals.map((c) => c.period)).sort(newestFirst).slice(0, 3);
  const mines = data.mines.filter((m) => m.company === company || m.owners.some((o) => o.company === company && !o.until));
  const latest = latestQuarter(records, data.updated);
  const ticker = COMPANY_TICKERS[company] || null;
  const list = byFigures.slice(0, 3).map(commodityName);
  const quarterly = reportedSeries(records, { preferCompanyTotals: true });
  return {
    path: `/company/${slug}`,
    title: title(
      `${company} Production: ${byFigures.slice(0, 3).map(commodityTitle).join(", ")}`,
      `${company} Production by Quarter`,
      `${company} Production`,
    ),
    description: description(
      `${company}${ticker ? ` (${ticker})` : ""} production of ${list.join(", ")} by quarter and mine${latest ? `, to ${latest}` : ""}. ${records.length.toLocaleString("en-US")} figures, each linked to the report it comes from.`,
      `${company} production by quarter and mine${latest ? `, to ${latest}` : ""}, each figure linked to the report it comes from.`,
    ),
    // Sales or guidance alone do not answer a search for production.
    index: actual.length >= MIN_FIGURES,
    data: {
      company,
      slug,
      ticker,
      commodities,
      figures: records.length,
      latest,
      years: years.length
        ? { periods: years, series: [...groupBy(totals, (c) => `${c.commodity}|${c.unit}`).values()].map((rows) => ({
            label: commodityLabel(rows[0].commodity), commodity: rows[0].commodity, unit: rows[0].unit,
            values: years.map((year) => { const found = rows.find((c) => c.period === year); return found ? figure(found) : null; }),
          })).filter((series) => series.values.some(Boolean)) }
        : null,
      quarterly,
      year: data.year,
      mines: mines
        .map((mine) => ({
          ...mapPoint(mine),
          share: mine.owners.find((o) => o.company === company)?.share ?? null,
          kind: mine.kind,
          output: (data.outputsByMine.get(mine.id) ?? []).filter((o) => o.period === data.year).map(({ commodity, value, unit, counts }) => ({ commodity, value, unit, counts })).sort((a, b) => a.commodity.localeCompare(b.commodity)),
          commodities: mine.commodities,
        }))
        .sort((a, b) => b.output.length - a.output.length || a.name.localeCompare(b.name)),
      records: recentRecords(finished(data, records)),
    },
  };
}

function minePage(data, mine) {
  const outputs = data.outputsByMine.get(mine.id) ?? [];
  const records = data.recordsByMine.get(mine.id) ?? [];
  const actual = producing(records);
  const commodities = unique([...outputs.map((o) => o.commodity), ...actual.map((r) => r.commodity)]);
  const quarterly = outputSeries(outputs, isQuarter, 12);
  const yearly = outputSeries(outputs, (period) => period.startsWith("FY"), 5);
  const latest = latestQuarter(records, data.updated);
  const parts = data.mines.filter((m) => m.part_of === mine.id);
  const where = `${mine.name} (${mine.company}, ${mine.country})`;
  const main = commodities.map((commodity) => outputs.find((o) => o.commodity === commodity && o.period === data.year)).find(Boolean);
  const fact = main
    ? `${where} produced ${main.value.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${main.unit} of ${commodityName(main.commodity)} in ${data.year.slice(2)}.`
    : `${where}: production of ${commodities.map(commodityName).join(", ") || "metals"}.`;
  return {
    path: `/mine/${mine.id}`,
    title: title(
      `${mine.name} Production: ${commodities.slice(0, 3).map(commodityTitle).join(", ")}`,
      `${mine.name} Production by Quarter`,
      `${mine.name} Production`,
    ),
    description: description(
      `${fact} ${quarterly ? "Output by quarter and year" : "Output by year"}, from company reports.`,
      fact,
    ),
    // One or two figures are no series; the page stays for the rankings that link to it.
    index: outputs.length + actual.length >= MIN_FIGURES,
    data: {
      ...mapPoint(mine),
      kind: mine.kind,
      operator: companyRef(data, mine.company),
      owners: mine.owners.filter((o) => !o.until).map((o) => ({ ...companyRef(data, o.company), share: o.share })),
      part_of: mine.part_of ? mineRef(data, mine.part_of) : null,
      parts: parts.map((part) => mineRef(data, part.id)),
      commodities,
      latest: latest ?? outputs.map((o) => o.period).filter(isQuarter).sort(newestFirst)[0] ?? null,
      quarterly,
      yearly,
      reported: reportedSeries(records, { maxQuarters: 12 }),
      undisclosed: data.undisclosed.filter((u) => u.mine_id === mine.id).map(({ commodity, reason, group_total }) => ({ commodity, reason, group_total })),
      rankings: RANKED_COMMODITIES.filter((commodity) => commodities.includes(commodity)).map((commodity) => ({ commodity, slug: slugify(commodity) })),
    },
  };
}

function companiesPage(data) {
  const rows = data.companies.map((company) => {
    const records = data.recordsByCompany.get(company);
    return {
      name: company,
      slug: data.slugOf.get(company),
      ticker: COMPANY_TICKERS[company] || "",
      commodities: unique(producing(records).map((r) => r.commodity)).sort(),
      mines: data.mines.filter((m) => m.company === company || m.owners.some((o) => o.company === company && !o.until)).length,
      figures: records.length,
      latest: latestQuarter(records, data.updated) ?? "",
    };
  });
  return {
    path: "/companies",
    title: title(`Mining Companies: Production of ${rows.length} Producers`),
    description: description(`Production of ${rows.length} mining companies by mine and quarter, taken from their own quarterly and annual reports.`),
    data: { rows },
  };
}

function commoditiesPage(data, pages) {
  const rows = pages.map((page) => ({
    commodity: page.data.commodity,
    slug: page.data.slug,
    companies: page.data.companies.length,
    mines: unique((data.outputsByCommodity.get(page.data.commodity) ?? []).map((o) => o.mine_id)).length,
    figures: data.recordsByCommodity.get(page.data.commodity).length,
    leader: page.data.ranking[0]?.company ?? null,
    index: page.index,
  }));
  return {
    path: "/commodities",
    title: title("Mine Production by Commodity"),
    description: description("Production of copper, gold, silver, zinc, iron ore and other commodities by company and mine, from company reports."),
    data: { year: data.year, rows: rows.filter((r) => r.index), others: rows.filter((r) => !r.index).map(({ commodity, slug }) => ({ commodity, slug })) },
  };
}

function minesPage(data) {
  const rows = data.mines.map((mine) => ({
    ...mineRef(data, mine.id), company: mine.company, kind: mine.kind, commodities: mine.commodities,
  })).sort((a, b) => a.name.localeCompare(b.name));
  return {
    path: "/mines",
    title: title(`Mines and Plants: Production of ${rows.length} Operations`),
    description: description(`All ${rows.length} mines, smelters and refineries with production figures, by operator and country, from company reports.`),
    data: { rows },
  };
}

function productionPage(data) {
  return {
    path: "/production",
    title: title("Mining Production Data by Mine and Quarter"),
    description: description(`${data.records.length.toLocaleString("en-US")} production, sales and guidance figures from ${data.companies.length} mining companies, each with its source page. Filter and download as CSV.`),
    data: { total: data.records.length, companies: data.companies.length, rows: recentRecords(finished(data, data.records)) },
  };
}

/** Every page of the site: { path, title, description, index, data }. */
export function buildPages(data) {
  // Only what a company produces gets a page; sales or prices of other products stay in the production table.
  const commodities = unique(producing(data.records).map((r) => r.commodity)).sort();
  const commodityPages = commodities.map((commodity) => commodityPage(data, commodity));
  return [
    overviewPage(data),
    productionPage(data),
    companiesPage(data),
    commoditiesPage(data, commodityPages),
    minesPage(data),
    {
      path: "/about",
      title: title("About the Mining Data: Sources and Method"),
      description: description("How mine production is collected from company reports, what is counted as production, how owners' shares are handled, and what is missing."),
      data: { coverage: RANKED_COMMODITIES.map((commodity) => {
        const { mines, groups, comparable } = rankMines(data.outputsByCommodity.get(commodity) ?? [], data.mineById, commodity, data.year);
        return { commodity, slug: slugify(commodity), mines: mines.length, groups: groups.length, world: worldShare(data, commodity, comparable) };
      }), year: data.year, reports: recentReports(data) },
    },
    ...RANKED_COMMODITIES.map((commodity) => rankingPage(data, commodity)),
    ...commodityPages,
    ...data.companies.map((company) => companyPage(data, company)),
    ...data.mines.map((mine) => minePage(data, mine)),
  ].map((page) => ({ index: true, ...page }));
}

/** Compact rows for the production table's filters; the evidence stays in the per-company files. */
export function explorerIndex(data) {
  const lists = { companies: [], operations: [], commodities: [], forms: [], metrics: [], periods: [], units: [], bases: [], mines: [], countries: [] };
  const indexes = Object.fromEntries(Object.keys(lists).map((key) => [key, new Map()]));
  const at = (key, value) => {
    if (value === null || value === undefined || value === "") return -1;
    if (!indexes[key].has(value)) indexes[key].set(value, lists[key].push(value) - 1);
    return indexes[key].get(value);
  };
  const rows = data.records.map((r) => [
    r.id, at("companies", r.company), at("operations", r.operation), at("commodities", r.commodity), at("forms", r.product_form),
    at("metrics", r.metric), at("periods", r.time_period), r.value_normalized ?? r.value, at("units", r.unit_normalized || r.unit), at("bases", r.basis),
    at("mines", r.mine_id), at("countries", data.mineById.get(r.mine_id)?.country), r.source_url ? 1 : r.derived_from ? 2 : 0,
  ]);
  return { ...lists, slugs: lists.companies.map((company) => data.slugOf.get(company)), rows };
}

export const recordsFile = (data, company) => data.recordsByCompany.get(company).map(slimRecord);
