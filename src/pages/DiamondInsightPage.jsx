import React from "react";
import { diamondTitle } from "../diamonds";
import { BarGroups, ChangeBars, Download, Lines, YearBars } from "../InsightCharts";
import { AboutData, ChartCard, DataTable, InsightContext } from "../kit";

const NATURAL = "#0072B2";
const LAB_GROWN = "#D55E00";
// Darker than the bar, for text on the grey card.
const LAB_GROWN_TEXT = "#B34700";
const QUIET = "#9DB4C4";

const carats = (v) => `${v.toFixed(1)} million carats`;
const signed = (v) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(1)}`;
const billions = (v) => `$${(v / 1000).toFixed(1)}bn`;
const percent = (v) => `${Math.round(Math.abs(v))}%`;
const estimate = (r) => `${r.approximate ? "about " : ""}${r.carats}`;
const number = (key, header, render) => ({ key, header, align: "right", render });
const Source = ({ href, children }) => <a className="dk-link" href={href} target="_blank" rel="noreferrer">{children}</a>;

export default function DiamondInsightPage({ data: d }) {
  const now = d.carats.at(-1);
  const discount = (1 - now.labGrown.perCarat / now.natural.perCarat) * 100;
  const yearRows = d.years.map((y) => ({ year: y.year, value: y.carats, dollars: y.value }));
  const caratRows = d.carats.flatMap((c) => [["Natural", c.natural], ["Lab-grown", c.labGrown]].map(([kind, figures]) => ({ key: `${c.period} ${kind}`, period: c.period, kind, ...figures })));
  const outputGroups = [
    { name: "Natural, worldwide", colour: NATURAL, rows: [{ by: "Official count", carats: d.labGrown.natural.toFixed(1) * 1 }] },
    { name: "Lab-grown, worldwide", colour: LAB_GROWN, textColour: LAB_GROWN_TEXT, rows: d.labGrown.world },
    { name: "Lab-grown, China", colour: LAB_GROWN, textColour: LAB_GROWN_TEXT, rows: d.labGrown.china },
  ];
  const outputRows = outputGroups.flatMap((g) => g.rows.map((r) => ({ key: `${g.name} ${r.by}`, name: g.name, ...r })));
  const [golan, ken, zimnisky] = d.labGrown.world;
  const estimates = d.labGrown.world.map((r) => r.carats);
  const table = (props) => <DataTable rowKey={(r) => r.year ?? r.name ?? r.period} {...props} />;
  return (
    <div className="dk-container page-main">
      <h1 className="dk-h1">{diamondTitle(d)}</h1>
      <p className="page-lede">
        Mines produced {carats(d.total)} in {d.latest}, {percent(d.sincePeak)} below the {d.peak.year} peak. Polished lab-grown diamonds exported from India average {percent(discount)} less per carat than natural ones.
      </p>

      <ChartCard
        id="output-title"
        title="Natural diamond output"
        description="Rough diamonds from all mines, in million carats a year."
        tabs={[
          { label: "Chart", content: <YearBars rows={yearRows} marked={[d.peak.year, d.base, d.latest]} ticks={[0, 50, 100, 150, 200]} format={(v, top) => (top ? `${v} million carats` : v)} valueLabel={(r) => carats(r.value)} colour={NATURAL} muted={QUIET} label={`Natural diamond output fell from ${carats(d.peak.carats)} in ${d.peak.year} to ${carats(d.total)} in ${d.latest}.`} /> },
          { label: "Tabular data", short: "Table", scroll: true, content: table({ rows: [...yearRows].reverse(), columns: [{ key: "year", header: "Year" }, number("value", "Million carats", (r) => r.value.toFixed(1)), number("dollars", "Value", (r) => billions(r.dollars))] }) },
          { label: "Download", content: <Download name="natural-diamond-output" rows={d.years.map((y) => ({ year: y.year, million_carats: y.carats, value_million_usd: y.value }))} /> },
        ]}
      />

      <ChartCard
        id="lab-grown-title"
        title={`Natural and lab-grown diamond output in ${d.labGrown.year}`}
        description="Rough diamonds, in million carats. Lab-grown figures are private estimates."
        tabs={[
          { label: "Chart", content: <BarGroups labelWidth={112} valueWidth={76} groups={outputGroups.map((g) => ({ name: g.name, bars: g.rows.map((r) => ({ label: r.by, value: r.carats, text: estimate(r), colour: g.colour, textColour: g.textColour })) }))} /> },
          { label: "Tabular data", short: "Table", scroll: true, content: table({ rowKey: (r) => r.key, rows: outputRows, columns: [{ key: "name", header: "Diamonds", hideBelow: "sm" }, { key: "by", header: "Figure from", render: (r) => <>{r.by}<span className="insight-period">{r.name}</span></> }, number("carats", "Million carats", estimate)] }) },
          { label: "Download", content: <Download name="natural-and-lab-grown-output" rows={outputRows.map((r) => ({ year: d.labGrown.year, diamonds: r.name, figure_from: r.by, million_carats: r.carats, approximate: r.approximate ? "yes" : "no" }))} /> },
        ]}
      />

      <ChartCard
        id="countries-title"
        title={`Change in natural output by country, ${d.base} to ${d.latest}`}
        description="In million carats."
        tabs={[
          { label: "Chart", content: <ChangeBars rows={d.countries.map((c) => ({ name: c.name, value: c.change }))} format={signed} colour={NATURAL} /> },
          { label: "Tabular data", short: "Table", scroll: true, content: table({ rows: d.countries, columns: [{ key: "name", header: "Country" }, number("from", d.base, (r) => r.from.toFixed(1)), number("to", d.latest, (r) => r.to.toFixed(1)), number("change", "Change", (r) => signed(r.change))] }) },
          { label: "Download", content: <Download name="diamond-output-by-country" rows={d.countries.map((c) => ({ country: c.name, [`million_carats_${d.base}`]: c.from, [`million_carats_${d.latest}`]: c.to, change: c.change }))} /> },
        ]}
      />

      <ChartCard
        id="exports-title"
        title="Value of polished diamonds exported from India"
        description="In US dollars, years to March."
        tabs={[
          { label: "Chart", content: <Lines periods={d.exports.map((e) => e.year)} ticks={[0, 5000, 10000, 15000, 20000, 25000]} format={(v, top) => (top ? `$${v / 1000} billion` : v / 1000)} valueFormat={billions} series={[{ label: "Natural", colour: NATURAL, values: d.exports.map((e) => e.natural) }, { label: "Lab-grown", colour: LAB_GROWN, text: LAB_GROWN_TEXT, values: d.exports.map((e) => e.labGrown) }]} label={`Natural exports were ${billions(d.exports.at(-1).natural)} and lab-grown exports ${billions(d.exports.at(-1).labGrown)} in ${d.exports.at(-1).year}.`} /> },
          { label: "Tabular data", short: "Table", scroll: true, content: table({ rows: [...d.exports].reverse(), columns: [{ key: "year", header: "Year" }, number("natural", "Natural", (r) => billions(r.natural)), number("labGrown", "Lab-grown", (r) => `$${(r.labGrown / 1000).toFixed(2)}bn`)] }) },
          { label: "Download", content: <Download name="india-polished-diamond-exports" rows={d.exports.map((e) => ({ year_to_march: e.year, natural_million_usd: e.natural, lab_grown_million_usd: e.labGrown }))} /> },
        ]}
      />

      <ChartCard
        id="carats-title"
        title="Carats of polished diamonds exported from India"
        description="In million carats, with the average price per carat."
        tabs={[
          { label: "Chart", content: <BarGroups groups={d.carats.map((c) => ({ name: c.period, bars: [["Natural", c.natural, NATURAL], ["Lab-grown", c.labGrown, LAB_GROWN, LAB_GROWN_TEXT]].map(([label, s, colour, textColour]) => ({ label, value: s.carats, text: `${s.carats.toFixed(1)} at $${s.perCarat}`, colour, textColour })) }))} /> },
          { label: "Tabular data", short: "Table", scroll: true, content: table({ rowKey: (r) => r.key, rows: caratRows, columns: [{ key: "period", header: "Period", hideBelow: "sm" }, { key: "kind", header: "Diamonds", render: (r) => <>{r.kind}<span className="insight-period">{r.period}</span></> }, number("carats", "Carats", (r) => `${r.carats.toFixed(1)}m`), number("perCarat", "Per carat", (r) => `$${r.perCarat}`)] }) },
          { label: "Download", content: <Download name="india-polished-diamond-carats" rows={d.carats.map((c) => ({ period: c.period, natural_million_carats: c.natural.carats, lab_grown_million_carats: c.labGrown.carats, natural_usd_per_carat: c.natural.perCarat, lab_grown_usd_per_carat: c.labGrown.perCarat }))} /> },
        ]}
      />

      <InsightContext title="Why natural output has fallen">
        <p><Source href="https://www.riotinto.com/en/operations/australia/argyle">Australia's Argyle mine closed</Source> in 2020, and <Source href="https://www.debeersgroup.com/news-insights/latest-group-news/2025/production-report-for-the-second-quarter-of-2025">De Beers cut output</Source> in 2025 as demand stayed weak.</p>
        <p>Lab-grown stones are one reason among several. Nobody counts their output officially, and private estimates for {d.labGrown.year} range from about {Math.round(Math.min(...estimates))} to {Math.round(Math.max(...estimates))} million carats.</p>
      </InsightContext>
      <AboutData>
        <li>Natural output is what governments report to the Kimberley Process, including industrial-quality stones.</li>
        <li>Prices are export value divided by carats, across all sizes and qualities. They also change when the mix of stones changes.</li>
        <li>Recent export figures are provisional. Lab-grown carats for {d.revision.period} were later cut by {percent(d.revision.change)}.</li>
        <li>The lab-grown estimates cover different stones: Golan counts gem-quality ones, Zimnisky only those for jewellery.</li>
        <li>Zimnisky's figure is a forecast from March 2025. Ken Research's world total is read off a chart published by Reuters.</li>
        <li>Sources: <Source href={d.sources.output}>Kimberley Process</Source>, output since {d.first}; India's Gem and Jewellery Export Promotion Council, <Source href={d.sources.annual}>2024-25 annual report</Source> and <Source href={d.sources.march2026}>March</Source> and <Source href={d.sources.november2026}>November 2026</Source> reports; lab-grown estimates by <Source href={golan.source}>Edahn Golan</Source>, <Source href={ken.source}>Ken Research</Source> and <Source href={zimnisky.source}>Paul Zimnisky</Source>.</li>
      </AboutData>
    </div>
  );
}
