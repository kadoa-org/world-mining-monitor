import { describe, expect, test } from "bun:test";
import { hasEnded, latestCoveredQuarter, newestFirst, previousPeriod, yearAgoQuarter } from "./periods";

const reported = (period, count) => Array.from({ length: count }, (_, i) => ({ period, mine: `m${i}` }));
const latest = (records, asOf = "2026-12-22") => latestCoveredQuarter(records, (r) => r.mine, asOf);

describe("latest quarter", () => {
  test("a quarter that has not ended never leads, however many rows carry it", () => {
    expect(latest([...reported("Q3 2026", 40), ...reported("Q4 2026", 40)])).toBe("Q3 2026");
  });
  test("one early report does not replace a quarter most mines have reported", () => {
    expect(latest([...reported("Q2 2026", 40), ...reported("Q3 2026", 3)])).toBe("Q2 2026");
    expect(latest([...reported("Q2 2026", 40), ...reported("Q3 2026", 20)])).toBe("Q3 2026");
  });
  test("a quarter ends with its last day", () => {
    expect(hasEnded("Q3 2026", "2026-09-30")).toBe(false);
    expect(hasEnded("Q3 2026", "2026-10-01")).toBe(true);
    expect(hasEnded("Q4 2026", "2027-01-01")).toBe(true);
  });
  test("nothing reported gives no quarter", () => expect(latest([])).toBeNull());
});

test("periods sort by time and step back by their own length", () => {
  expect(["FY2025", "Q1 2026", "Q4 2025"].sort(newestFirst)).toEqual(["Q1 2026", "Q4 2025", "FY2025"]);
  expect(["Q1 2026", "H1 2026", "FY2025", "9M 2026"].map(previousPeriod)).toEqual(["Q4 2025", "H2 2025", "FY2024", null]);
  expect(yearAgoQuarter("Q3 2026")).toBe("Q3 2025");
});
