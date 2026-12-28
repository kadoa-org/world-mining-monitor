// Natural diamond output by country and year, from the Kimberley Process's yearly summaries, written to
// data/diamond-output.json. Needs pdftotext (poppler). Usage: node scripts/build-diamonds.mjs [last year]
// India's exports are in data/diamond-exports.json, typed in from the council's reports listed there.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const FIRST = 2004;
const last = Number(process.argv[2] ?? 2025);
const NAMES = { "Russian Federation": "Russia", "Congo, Democratic Republic of": "DR Congo" };
const urlOf = (year) => `https://kimberleyprocessstatistics.org/static/pdfs/public_statistics/${year}/${year}GlobalSummary.pdf`;

/** Country rows and the printed total: name, carats, value in dollars. */
export function parseSummary(text) {
  const countries = {};
  let total = null;
  for (const line of text.split("\n")) {
    const match = line.match(/^\s*([A-Z][A-Za-z'’,.\-\s()&]+?)[\s\d*]{2,}?([\d,]+\.\d+)\s+\$?\s*([\d,]+\.\d+)\s/);
    if (!match) continue;
    const name = match[1].trim();
    const [carats, value] = [match[2], match[3]].map((n) => Number(n.replaceAll(",", "")));
    if (/^total/i.test(name)) total ??= { carats, value };
    else if (carats) countries[NAMES[name] ?? name] = { carats, value };
  }
  return { countries, total };
}

async function build() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "diamonds-"));
  const years = [];
  for (let year = FIRST; year <= last; year++) {
    const response = await fetch(urlOf(year), { headers: { "User-Agent": "Kadoa datasets research bot" } });
    if (!response.ok) throw new Error(`${response.status} for ${urlOf(year)}`);
    const file = path.join(dir, `${year}.pdf`);
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    const { countries, total } = parseSummary(execFileSync("pdftotext", ["-layout", file, "-"], { encoding: "utf8" }));
    const sum = Object.values(countries).reduce((s, c) => s + c.carats, 0);
    if (!total || Math.abs(sum - total.carats) > 1) throw new Error(`${year}: countries add to ${sum}, the report prints ${total?.carats}`);
    const round = (n) => Math.round(n / 1e4) / 100; // million carats
    years.push({ year, carats: round(total.carats), value: Math.round(total.value / 1e6), countries: Object.fromEntries(Object.entries(countries).map(([name, c]) => [name, round(c.carats)]).filter(([, c]) => c)) });
  }
  fs.writeFileSync(new URL("../data/diamond-output.json", import.meta.url), `${JSON.stringify({ source: urlOf(last), years }, null, 1)}\n`);
  console.log(years.map((y) => `${y.year} ${y.carats}`).join(", "));
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) await build();
