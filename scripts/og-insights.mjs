// Link previews of the insight pages, from the same data as the pages. Usage: bun scripts/og-insights.mjs
import fs from "node:fs";
import { diamondPage, diamondTitle } from "../src/diamonds.js";
import { renderOgImages } from "./og-insight.mjs";

const read = (name) => JSON.parse(fs.readFileSync(new URL(`../data/${name}`, import.meta.url), "utf8"));
const { image, data } = diamondPage(read("diamond-output.json"), read("diamond-exports.json"), read("lab-grown-output.json"));

renderOgImages({ name: "World Mining Monitor", url: "kadoa.com/mining" }, [{
  out: new URL(`../public/${image.file}`, import.meta.url).pathname,
  title: diamondTitle(data),
  key: `Million carats a year, ${data.first} to ${data.latest}`,
  lines: { series: [{ label: "", values: data.years.map((y) => y.carats), text: `${data.total.toFixed(0)} million`, colour: "#0072B2" }], from: String(data.first), to: String(data.latest) },
}]);
