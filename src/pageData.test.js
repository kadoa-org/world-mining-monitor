import { beforeAll, describe, expect, test } from "bun:test";
import { loadTables } from "../scripts/load-tables.mjs";
import { buildDataset, buildPages, fit } from "./pageData";
import { hasEnded } from "./periods";
import { RANKED_COMMODITIES } from "./rankings";

let tables;
let pages;
const page = (path) => pages.find((p) => p.path === path);
beforeAll(async () => {
  tables = await loadTables();
  pages = buildPages(buildDataset(tables));
});

describe("pages of the published dataset", () => {
  test("titles and descriptions fit a search result and are unique per page", () => {
    expect(pages.filter((p) => p.title.length > 60 || p.description.length > 155).map((p) => p.path)).toEqual([]);
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
  });
  test("no page shows a quarter that has not ended", () => {
    const early = pages.filter((p) => p.data.latest && !hasEnded(p.data.latest, tables.updated));
    expect(early.map((p) => p.path)).toEqual([]);
  });
  test("a mine several companies report is ranked once, as a whole", () => {
    const copper = page("/largest-copper-mines").data.mines.map((row) => row.mine.id);
    expect(new Set(copper).size).toBe(copper.length);
    for (const id of ["escondida", "collahuasi", "antamina", "oyu-tolgoi", "centinela", "bhp-spence"]) expect(copper).toContain(id);
  });
  test("companies that only recycle are not zinc producers", () => {
    const zinc = page("/commodity/zinc").data.ranking.map((row) => row.company.name);
    expect(zinc).not.toContain("Befesa SA");
    expect(zinc).not.toContain("Korea Zinc");
  });
});

test("a ranking page without enough mines stops the build", () => {
  const gutted = { ...tables, mine_output: tables.mine_output.filter((o) => o.commodity !== "gold" || !o.period.startsWith("FY")) };
  expect(() => buildPages(buildDataset(gutted))).toThrow("/largest-gold-mines");
  expect(RANKED_COMMODITIES).toContain("pgm");
});

test("two companies with one page address stop the build", () => {
  const twin = { ...tables.production[0], company: `${tables.production[0].company}.` };
  expect(() => buildDataset({ ...tables, production: [...tables.production, twin] })).toThrow("share a page address");
});

test("fit takes the first text that fits, else cuts the last at a word", () => {
  expect(fit(10, "much too long for this", "short")).toBe("short");
  expect(fit(12, "one two three four")).toBe("one two…");
});
