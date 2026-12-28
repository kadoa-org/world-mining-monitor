import { expect, test } from "bun:test";
import exports from "../data/diamond-exports.json";
import output from "../data/diamond-output.json";
import labGrown from "../data/lab-grown-output.json";
import { parseSummary } from "../scripts/build-diamonds.mjs";
import { diamondData, diamondPage, diamondTitle } from "./diamonds.js";

const data = diamondData(output, exports, labGrown);

test("the countries' changes add up to the change in the total", () => {
  const byYear = (year) => output.years.find((y) => y.year === year).carats;
  const total = data.countries.reduce((sum, c) => sum + c.change, 0);
  expect(total).toBeCloseTo(byYear(data.latest) - byYear(data.base), 0);
});

test("prices per carat match the ones the export council prints", () => {
  expect(data.carats.map((c) => [c.natural.perCarat, c.labGrown.perCarat]).slice(1)).toEqual([[760, 60], [692, 66]]);
});

test("the title claims a record low only while the latest year is the lowest", () => {
  expect(diamondTitle(data)).toBe("Natural diamond output is at its lowest since at least 2004");
  const recovered = { ...output, years: [...output.years, { ...output.years.at(-1), year: 2026, carats: 110 }] };
  expect(diamondTitle(diamondData(recovered, exports, labGrown))).toBe("Natural diamond output, 2004 to 2026");
});

test("lab-grown estimates are set against natural output of the same year", () => {
  expect(data.labGrown.natural).toBe(output.years.find((y) => y.year === labGrown.year).carats);
});

test("the title and description fit a search result", () => {
  const page = diamondPage(output, exports, labGrown);
  expect(page.title.length).toBeLessThanOrEqual(60);
  expect(page.description.length).toBeLessThanOrEqual(155);
});

test("a yearly summary is read by country, with the printed total", () => {
  const text = "  Botswana    15,500,000.00   $ 1,000,000.00   $64.5\n  Congo, Democratic Republic of   8,900,000.50  $ 100.00  $11\n  Total   24,400,000.50   $1,000,100.00   $41\n";
  expect(parseSummary(text)).toEqual({
    countries: { Botswana: { carats: 15500000, value: 1000000 }, "DR Congo": { carats: 8900000.5, value: 100 } },
    total: { carats: 24400000.5, value: 1000100 },
  });
});
