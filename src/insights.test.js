import { expect, test } from "bun:test";
import exports from "../data/diamond-exports.json";
import output from "../data/diamond-output.json";
import labGrown from "../data/lab-grown-output.json";
import { INSIGHTS_PATH, insightPages } from "./insights.js";

const [index, ...insights] = insightPages({ output, exports, labGrown });

test("the index lists every insight page", () => {
  expect(index.path).toBe(INSIGHTS_PATH);
  expect(index.data.insights.map((card) => card.path)).toEqual(insights.map((page) => page.path));
});

test("the index title and description fit a search result", () => {
  expect(index.title.length).toBeLessThanOrEqual(60);
  expect(index.description.length).toBeLessThanOrEqual(155);
});
