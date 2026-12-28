// The diamond insight: natural output from the Kimberley Process and polished exports from India, natural and
// lab-grown. Plain JS, so scripts/prerender.mjs and the tests import it without a bundler.
export const DIAMOND_PATH = "/insights/natural-diamond-output";
/** The year before the fall that the page compares countries with. */
export const BASE_YEAR = 2017;
/** Countries whose output moved by less than this, in million carats, share one row. */
const MIN_CHANGE = 1;

const round = (n) => Math.round(n * 100) / 100;
const change = (from, to) => (to / from - 1) * 100;

export function diamondData(output, exports, labGrown) {
  const years = output.years.map(({ year, carats, value }) => ({ year, carats, value }));
  const latest = output.years.at(-1);
  const base = output.years.find((y) => y.year === BASE_YEAR);
  const peak = years.reduce((a, b) => (b.carats > a.carats ? b : a));
  const lowest = years.reduce((a, b) => (b.carats < a.carats ? b : a));

  const names = [...new Set([...Object.keys(base.countries), ...Object.keys(latest.countries)])];
  const rows = names.map((name) => ({ name, from: base.countries[name] ?? 0, to: latest.countries[name] ?? 0 }));
  const moved = (row) => Math.abs(row.to - row.from) >= MIN_CHANGE;
  const rest = rows.filter((row) => !moved(row));
  const other = { name: `${rest.length} other countries`, from: round(rest.reduce((s, r) => s + r.from, 0)), to: round(rest.reduce((s, r) => s + r.to, 0)) };
  const countries = [...rows.filter(moved).sort((a, b) => a.to - a.from - (b.to - b.from)), other].map((r) => ({ ...r, change: round(r.to - r.from) }));

  const perCarat = ({ carats, value }) => Math.round(value / carats);
  const carats = exports.carats.map(({ period, natural, labGrown }) => ({
    period,
    natural: { ...natural, perCarat: perCarat(natural) },
    labGrown: { ...labGrown, perCarat: perCarat(labGrown) },
  }));
  return {
    first: years[0].year,
    latest: latest.year,
    isLowest: lowest.year === latest.year,
    total: latest.carats,
    peak,
    sincePeak: change(peak.carats, latest.carats),
    sinceBase: change(base.carats, latest.carats),
    base: base.year,
    years,
    countries,
    // The estimates are for one year, so the natural figure beside them is for that year too.
    labGrown: { ...labGrown, natural: years.find((y) => y.year === labGrown.year).carats },
    exports: exports.years,
    carats,
    revision: { ...exports.revision, change: change(exports.revision.first, exports.revision.revised) },
    sources: { output: output.source, ...exports.sources },
  };
}

/** Short enough for one line on a wide screen. "Over 20 years": the full decades the figures go back. */
export const diamondTitle = (d) =>
  d.isLowest ? `Natural diamond output is at its lowest in over ${Math.floor((d.latest - d.first - 1) / 10) * 10} years` : `Natural diamond output, ${d.first} to ${d.latest}`;

export function diamondPage(output, exports, labGrown) {
  const data = diamondData(output, exports, labGrown);
  const now = data.carats.at(-1);
  return {
    path: DIAMOND_PATH,
    title: "Natural vs. Lab-Grown Diamonds: Output and Prices",
    description: `Mines produced ${data.total.toFixed(1)} million carats in ${data.latest}, ${Math.round(-data.sincePeak)}% below ${data.peak.year}. India's lab-grown exports average $${now.labGrown.perCarat} a carat, natural ones $${now.natural.perCarat}.`,
    image: { file: "og/natural-diamond-output.png", alt: "Natural diamond output by year." },
    index: true,
    data,
  };
}
