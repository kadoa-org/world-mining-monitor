import React, { useMemo, useState } from "react";
import { COMMODITY_COLORS, commodityLabel, commodityName } from "../constants";
import { ChartCard, DataTable, FilterSelect } from "../kit";
import { groupBy } from "../groupBy";
import MiningMap from "../MiningMapLoader";
import { fmtInt, fmtValue, Link, longDate, periodLabel, SectionHeader } from "../ui";

const UNITS = { koz: "Thousand ounces", kt: "Thousand tonnes" };
/** A commodity: its largest mines last year, and how many mines produced less than a year earlier. */
function CommodityCard({ card, quarter, previous }) {
  const { breadth } = card;
  return (
    <li className="topic-card">
      <h3 className="topic-card__title"><Link to={`/largest-${card.slug}-mines`}>{card.commodity === "pgm" ? "Platinum group metals" : commodityLabel(card.commodity)}</Link></h3>
      <p className="topic-card__desc">{UNITS[card.unit] ?? card.unit}</p>
      <ol className="topic-bars">
        {card.mines.map((mine) => (
          <li key={mine.id}><Link to={`/mine/${mine.id}`}>{mine.name}</Link><span>{fmtValue(mine.value)}</span><i aria-hidden="true" style={{ width: `${(mine.value / card.mines[0].value) * 100}%` }} /></li>
        ))}
      </ol>
      {breadth && <p className="topic-card__foot">{breadth.lower} of {breadth.mines} mines produced less in {quarter} than in {previous}.</p>}
    </li>
  );
}

export default function OverviewPage({ data }) {
  const { quarter, previous, year, map, cards, insights = [] } = data;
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
  const ranked = cards.find((r) => r.commodity === commodity);

  return (
    <div className="dk-container page-main">
      <h1 className="dk-h1">World Mining Monitor</h1>
      <p className="page-lede">What the world's mines produce, by quarter and year, taken from the reports of their owners.</p>

      <div>
        <ChartCard
          id="map-title"
          title={`Production map, ${periodLabel(period)}`}
          description={commodity ? `Circle size compares ${commodityName(commodity)} output.` : `${fmtInt(points.length)} mines and plants with a figure for this period. Choose a commodity to compare output.`}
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

      <section className="topic-section">
        <h2><Link to="/commodities">Largest mines by commodity, {periodLabel(year)}</Link></h2>
        <ul className="topic-cards">
          {cards.map((card) => <CommodityCard key={card.commodity} card={card} quarter={quarter} previous={previous} />)}
        </ul>
      </section>

      {insights.length > 0 && (
        <section className="topic-section">
          <h2><Link to="/insights">Latest insights</Link></h2>
          <ul className="insight-list">
            {insights.map((insight) => (
              <li key={insight.path}>
                <h3 className="insight-list__title"><Link to={insight.path}>{insight.title}</Link></h3>
                <p className="insight-list__summary">{insight.summary}</p>
                {insight.published && <p className="insight-list__date">{longDate(insight.published)}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
