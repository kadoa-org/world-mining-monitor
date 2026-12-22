import React, { useMemo, useState } from "react";
import { COMMODITY_COLORS, commodityLabel, commodityName } from "../constants";
import { ChangeTag, ChartCard, DataTable, FilterSelect, KeyFigures } from "../kit";
import { groupBy } from "../groupBy";
import MiningMap from "../MiningMapLoader";
import { CompanyLink, Dot, fmtInt, fmtValue, Link, periodLabel, SectionHeader } from "../ui";

const reportDate = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default function OverviewPage({ data }) {
  const { quarter, previous, year, headlines, map, rankings, reports } = data;
  const [commodity, setCommodity] = useState("");
  const [period, setPeriod] = useState(quarter);

  const rows = map.points[period];
  const commodities = useMemo(() => {
    const present = new Set(rows.map(([, c]) => c));
    return Object.keys(COMMODITY_COLORS).filter((c) => present.has(c));
  }, [rows]);
  // A commodity nobody reports in the chosen period leaves the map empty rather than showing another period.
  const points = useMemo(() => {
    const values = groupBy(rows.filter(([, c]) => !commodity || c === commodity), ([id]) => id);
    return map.mines.filter((mine) => values.has(mine.id)).map((mine) => ({
      mine,
      values: values.get(mine.id).map(([, c, value, unit]) => ({ commodity: c, value, unit })),
    }));
  }, [rows, commodity, map.mines]);
  const top = useMemo(
    () => (commodity ? [...points].sort((a, b) => b.values[0].value - a.values[0].value).slice(0, 10) : []),
    [points, commodity],
  );
  const ranked = rankings.find((r) => r.commodity === commodity);

  return (
    <div className="dk-container page-main">
      <h1 className="dk-h1">World Mining Monitor</h1>
      <p className="page-lede">What the world's mines produce, by quarter and year, taken from the reports of their owners.</p>

      <KeyFigures
        context={`Mines reported for both ${previous} and ${quarter}.`}
        items={headlines.map((b) => b.mines >= 5 && {
          label: `${commodityLabel(b.commodity)} output`,
          value: `${b.lower} of ${b.mines} mines lower`,
          title: `${b.higher} higher, ${b.mines - b.lower - b.higher} unchanged`,
          note: <><ChangeTag value={b.median} good="up" size="small" /> median mine</>,
        })}
      />

      <div className="page-section">
        <SectionHeader
          title={`Largest mine by commodity, ${periodLabel(year)}`}
          subtitle="Output of the whole mine, whoever owns it. Select a commodity for the full ranking."
          right={<Link to="/commodities">All commodities</Link>}
        />
        <DataTable
          rows={rankings}
          rowKey={(row) => row.commodity}
          columns={[
            { key: "commodity", header: "Ranking", render: (row) => <><Dot commodity={row.commodity} /><Link to={`/largest-${row.slug}-mines`}>{commodityLabel(row.commodity)} mines</Link></> },
            { key: "top", header: "Largest mine", render: (row) => <Link to={`/mine/${row.top.id}`}>{row.top.name}</Link> },
            { key: "value", header: "Output", align: "right", hideBelow: "sm", render: (row) => `${fmtValue(row.value)} ${row.unit}` },
            { key: "mines", header: "Mines ranked", align: "right", hideBelow: "sm" },
            { key: "world", header: "Share of world covered", align: "right", hideBelow: "md", render: (row) => (row.world === null ? "Not known" : `${Math.round(row.world)}%`) },
          ]}
        />
      </div>

      <div className="page-section">
        <ChartCard
          id="map-title"
          title={`Production map, ${periodLabel(period)}`}
          description={commodity ? `Circle size compares ${commodityName(commodity)} output.` : "Each circle is a mine or plant with a production figure. Choose a commodity to compare output."}
          footer={<>Source: <Link to="/companies">each company's quarterly and annual reports</Link>.</>}
        >
          <div className="overview-map-controls flex flex-wrap gap-x-6">
            <FilterSelect label="Commodity" value={commodity} onChange={setCommodity} options={[["", "All commodities"], ...commodities.map((c) => [c, commodityLabel(c)])]} />
            <FilterSelect label="Period" value={period} onChange={setPeriod} options={map.periods.map((p) => [p, periodLabel(p)])} />
          </div>
          <MiningMap points={points} height={560} scaleByOutput={Boolean(commodity)} period={periodLabel(period)} />
        </ChartCard>
      </div>

      {commodity && top.length > 0 && (
        <div className="page-section">
          <SectionHeader
            title={`Largest ${commodityName(commodity)} output on the map, ${periodLabel(period)}`}
            right={ranked && <Link to={`/largest-${ranked.slug}-mines`}>Full-year ranking</Link>}
          />
          <DataTable
            rows={top}
            rowKey={({ mine }) => mine.id}
            columns={[
              { key: "name", header: "Mine", render: ({ mine }) => <Link to={`/mine/${mine.id}`}>{mine.name}</Link> },
              { key: "company", header: "Company", hideBelow: "sm", render: ({ mine }) => mine.company },
              { key: "country", header: "Country", hideBelow: "sm", render: ({ mine }) => mine.country },
              { key: "value", header: "Output", align: "right", render: ({ values }) => `${fmtValue(values[0].value)} ${values[0].unit}` },
            ]}
          />
        </div>
      )}

      {reports.length > 0 && (
        <div className="page-section">
          <SectionHeader title="Latest reports read" right={<Link to="/production">All figures</Link>} />
          <DataTable
            rows={reports}
            rowKey={(row) => row.url}
            columns={[
              { key: "company", header: "Company", render: (row) => <CompanyLink company={row.company} /> },
              { key: "period", header: "Period", render: (row) => periodLabel(row.period) },
              { key: "read", header: "Read on", hideBelow: "sm", render: (row) => reportDate.format(new Date(row.read)) },
              { key: "url", header: "Report", render: (row) => <a href={row.url} target="_blank" rel="noopener noreferrer" className="dk-link">Open<span className="sr-only"> {row.document}</span></a> },
            ]}
          />
        </div>
      )}
      <p className="page-note">{fmtInt(map.mines.length)} mines and plants on the map. <Link to="/about">How the figures are made</Link>.</p>
    </div>
  );
}
