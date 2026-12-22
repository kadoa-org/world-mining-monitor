// Periods are calendar periods: "Q3 2026", "H1 2026", "9M 2026", "FY2025".

const QUARTER = /^Q([1-4]) (\d{4})$/;

export const isQuarter = (period) => QUARTER.test(period || "");

/** Sorts quarters and years as text: "2026-3". */
export function periodKey(period) {
  const quarter = QUARTER.exec(period || "");
  if (quarter) return `${quarter[2]}-3-${quarter[1]}`;
  const other = /^(?:(H[12]|9M|YTD) |FY ?)(\d{4})$/.exec(period || "");
  if (!other) return "0000";
  return `${other[2]}-${other[1] ? 2 : 1}-${other[1] ?? "FY"}`;
}

export const newestFirst = (a, b) => periodKey(b).localeCompare(periodKey(a));

/** The same length of time immediately before: Q1 2026 after Q4 2025, H1 2026 after H2 2025. */
export function previousPeriod(period) {
  const quarter = QUARTER.exec(period || "");
  if (quarter) return quarter[1] === "1" ? `Q4 ${quarter[2] - 1}` : `Q${quarter[1] - 1} ${quarter[2]}`;
  const half = /^H([12]) (\d{4})$/.exec(period || "");
  if (half) return half[1] === "1" ? `H2 ${half[2] - 1}` : `H1 ${half[2]}`;
  const year = /^FY ?(\d{4})$/.exec(period || "");
  return year ? `FY${year[1] - 1}` : null;
}

export function yearAgoQuarter(period) {
  const quarter = QUARTER.exec(period || "");
  return quarter ? `Q${quarter[1]} ${quarter[2] - 1}` : null;
}

/** The quarter had ended by `date` (YYYY-MM-DD). */
export function hasEnded(period, date) {
  const quarter = QUARTER.exec(period || "");
  if (!quarter) return false;
  const [q, year] = [Number(quarter[1]), Number(quarter[2])];
  const next = q === 4 ? `${year + 1}-01-01` : `${year}-${String(q * 3 + 1).padStart(2, "0")}-01`;
  return next <= date;
}

/**
 * The latest quarter to show: one that has ended and that most reporters have reported. Companies report over two
 * months, and one early or mislabelled report must not empty every ranking, so a quarter counts once it has half the
 * reporters of the fullest recent quarter.
 */
export function latestCoveredQuarter(records, reporterOf, asOf) {
  const reporters = new Map();
  for (const record of records) {
    if (!hasEnded(record.period, asOf)) continue;
    if (!reporters.has(record.period)) reporters.set(record.period, new Set());
    reporters.get(record.period).add(reporterOf(record));
  }
  const quarters = [...reporters].sort((a, b) => newestFirst(a[0], b[0])).slice(0, 6);
  const fullest = Math.max(0, ...quarters.map(([, set]) => set.size));
  return quarters.find(([, set]) => set.size >= fullest / 2)?.[0] ?? null;
}
