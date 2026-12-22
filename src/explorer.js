// The production table's filters and change column, over the compact rows of data/production.json.
import { periodKey, previousPeriod } from "./periods.js";

/** Rows of explorerIndex() as objects, each with its change on the period before, in per cent. */
export function readExplorer({ companies, slugs, operations, commodities, forms, metrics, periods, units, bases, mines, countries, rows }) {
  const at = (list, index) => (index < 0 ? null : list[index]);
  const records = rows.map(([id, company, operation, commodity, form, metric, period, value, unit, basis, mine, country, source]) => ({
    id, company: companies[company], slug: slugs[company], operation: at(operations, operation), commodity: at(commodities, commodity),
    product_form: at(forms, form), metric: at(metrics, metric), period: at(periods, period), value, unit: at(units, unit),
    basis: at(bases, basis), mine_id: at(mines, mine), country: at(countries, country), source,
  }));
  return withChange(records);
}

const seriesKey = (r, period) => JSON.stringify([r.company, r.mine_id, r.operation, r.commodity, r.product_form, r.metric, r.basis, r.unit, period]);

/** Only the same company, mine, product, basis and unit compare; anything else leaves the change unknown. */
export function withChange(records) {
  const values = new Map(records.map((r) => [seriesKey(r, r.period), r.value]));
  return records.map((r) => {
    const before = values.get(seriesKey(r, previousPeriod(r.period)));
    const change = typeof before === "number" && before > 0 && typeof r.value === "number" ? (r.value / before - 1) * 100 : null;
    return { ...r, change, period_key: periodKey(r.period) };
  });
}

export const NO_FILTERS = { search: "", commodity: "", company: "", period: "", metric: "production" };

export function filterRecords(records, { search, commodity, company, period, metric }) {
  const term = search.trim().toLowerCase();
  return records.filter(
    (r) =>
      (!commodity || r.commodity === commodity) &&
      (!company || r.company === company) &&
      (!period || r.period === period) &&
      (!metric || r.metric === metric) &&
      (!term || [r.company, r.operation, r.commodity, r.country].some((text) => text?.toLowerCase().includes(term))),
  );
}
