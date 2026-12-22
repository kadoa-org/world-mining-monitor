import { describe, expect, test } from "bun:test";
import { compareMines, productionBreadth, rankMines } from "./rankings";

const mines = new Map([
  ["a", { id: "a", kind: "mine", part_of: "group" }],
  ["b", { id: "b", kind: "mine" }],
  ["group", { id: "group", kind: "complex" }],
  ["alone", { id: "alone", kind: "complex" }],
]);
const output = (mine_id, value, extra = {}) => ({ mine_id, commodity: "copper", period: "FY2025", value, comparable: value, counts: null, ...extra });

describe("rankMines", () => {
  test("ranks mines, keeps unsplit groups apart and counts nothing twice", () => {
    const { mines: ranked, groups, comparable } = rankMines([output("b", 5), output("a", 7), output("group", 7), output("alone", 9)], mines, "copper", "FY2025");
    expect(ranked.map((o) => o.mine_id)).toEqual(["a", "b"]);
    expect(groups.map((o) => o.mine_id)).toEqual(["alone"]);
    expect(comparable).toBe(21);
  });
  test("a figure that adds other metals ranks but is left out of the world share", () => {
    const { comparable, uncounted } = rankMines([output("b", 5, { comparable: null }), output("a", 7)], mines, "copper", "FY2025");
    expect([comparable, uncounted]).toEqual([7, 1]);
  });
});

describe("compareMines", () => {
  const quarter = (mine_id, period, value, counts = null) => output(mine_id, value, { period, counts });
  test("leaves out a mine that changed what it counts", () => {
    const rows = [quarter("a", "Q3 2025", 10), quarter("a", "Q3 2026", 9), quarter("b", "Q3 2025", 10, "4E"), quarter("b", "Q3 2026", 20, "6E")];
    expect(compareMines(rows, mines, "copper", "Q3 2026", "Q3 2025").map((r) => [r.mine_id, Math.round(r.change)])).toEqual([["a", -10]]);
  });
  test("counts lower mines and takes the median", () => {
    expect(productionBreadth([{ change: -10 }, { change: 4 }, { change: -2 }])).toEqual({ mines: 3, lower: 2, higher: 1, median: -2 });
    expect(productionBreadth([])).toBeNull();
  });
});
