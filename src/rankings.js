// The "Largest <commodity> mines" pages. The list is fixed: one of these pages missing its data stops the build instead
// of the page vanishing.
import { newestFirst } from "./periods.js";

export const RANKED_COMMODITIES = [
  "gold", "copper", "silver", "zinc", "lead", "nickel", "lithium", "iron ore", "pgm", "molybdenum",
];
export const MIN_RANKED_MINES = 5;

/** What one figure in the ranking counts. */
export const COUNTED = {
  gold: "Gold produced, in thousand troy ounces (koz).",
  copper: "Copper metal in concentrate and cathode, in thousand tonnes (kt).",
  silver: "Silver produced, in thousand troy ounces (koz), including silver from gold, zinc and copper mines.",
  zinc: "Zinc metal in concentrate, in thousand tonnes (kt).",
  lead: "Lead metal in concentrate, in thousand tonnes (kt).",
  nickel: "Nickel metal, in thousand tonnes (kt).",
  lithium: "Lithium carbonate equivalent (LCE), in thousand tonnes (kt). Concentrate is converted by its grade.",
  "iron ore": "Iron ore, in thousand tonnes (kt). Companies report wet or dry tonnes.",
  pgm: "Platinum group metals, in thousand troy ounces (koz). Companies count different metals: 2E is platinum and palladium, 4E adds rhodium and gold, 6E adds ruthenium and iridium.",
  molybdenum: "Molybdenum metal, in thousand tonnes (kt).",
};

/**
 * One commodity's mines in one period, largest first. A group of mines the company reports as one figure is not a mine:
 * it goes in `groups`, unless its mines have figures of their own.
 */
export function rankMines(outputs, mineById, commodity, period) {
  const all = outputs.filter((o) => o.commodity === commodity && o.period === period && o.value > 0);
  const split = splitGroups(all, mineById);
  const rows = all.filter((o) => !split.has(o.mine_id)).sort((a, b) => b.value - a.value);
  const isGroup = (o) => mineById.get(o.mine_id).kind === "complex";
  return {
    mines: rows.filter((o) => !isGroup(o)),
    groups: rows.filter(isGroup),
    // The part world production counts too. A figure that adds other metals has none: `uncounted` says how many.
    comparable: rows.reduce((sum, o) => sum + (o.comparable ?? 0), 0),
    uncounted: rows.filter((o) => o.comparable === null).length,
  };
}

/** Groups whose mines have figures of their own, so that nothing is counted twice. */
const splitGroups = (outputs, mineById) => new Set(outputs.map((o) => mineById.get(o.mine_id).part_of).filter(Boolean));

/** The latest full year in the figures: "FY2025". */
export function latestYear(outputs) {
  return [...new Set(outputs.map((o) => o.period).filter((period) => /^FY\d{4}$/.test(period)))].sort(newestFirst)[0];
}

/**
 * Mines with the same measure in two periods, with the change in per cent. A mine that switches what it counts (4E to
 * 6E) is left out, and so is a group whose mines are compared one by one.
 */
export function compareMines(outputs, mineById, commodity, current, previous) {
  const before = new Map(outputs.filter((o) => o.commodity === commodity && o.period === previous).map((o) => [o.mine_id, o]));
  const now = outputs.filter((o) => o.commodity === commodity && o.period === current && before.get(o.mine_id)?.value > 0 && before.get(o.mine_id).counts === o.counts);
  const split = splitGroups(now, mineById);
  return now
    .filter((o) => !split.has(o.mine_id))
    .map((o) => ({ mine_id: o.mine_id, change: (o.value / before.get(o.mine_id).value - 1) * 100 }));
}

/**
 * How many mines produced less than a year earlier, and the median change. A count and a median are used rather than a
 * total because one misread figure can swing a total by tens of per cent, but moves one mine in a count.
 */
export function productionBreadth(rows) {
  const changes = rows.map((row) => row.change).sort((a, b) => a - b);
  if (!changes.length) return null;
  const mid = Math.floor(changes.length / 2);
  return {
    mines: changes.length,
    lower: changes.filter((change) => change < 0).length,
    higher: changes.filter((change) => change > 0).length,
    median: changes.length % 2 ? changes[mid] : (changes[mid - 1] + changes[mid]) / 2,
  };
}
