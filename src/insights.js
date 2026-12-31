// The insight pages, newest first, and the index that lists them. Plain JS, so scripts/prerender.mjs and the tests
// import it without a bundler.
import { diamondPage, diamondTitle } from "./diamonds.js";

export const INSIGHTS_PATH = "/insights";

/** `data` holds the insights' own files: { output, exports, labGrown }. */
export function insightPages({ output, exports, labGrown }) {
  const diamonds = diamondPage(output, exports, labGrown);
  const cards = [
    {
      path: diamonds.path,
      published: "2026-12-28", // the first day the page was live
      title: diamondTitle(diamonds.data),
      summary: "Mine output by year and country, estimates of lab-grown output, and the price per carat of natural and lab-grown stones exported from India.",
    },
  ];
  const index = {
    path: INSIGHTS_PATH,
    title: "Mining Insights: Charts and Analysis",
    description: "Analysis of world mining built on company reports and official statistics: natural diamond output, lab-grown diamonds and prices per carat.",
    index: true,
    data: { insights: cards },
  };
  return [index, diamonds];
}
