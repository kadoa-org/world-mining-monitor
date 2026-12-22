import React, { useMemo, useState } from "react";
import { commodityLabel } from "../constants";
import { DataTable, FilterSelect } from "../kit";
import MiningMap from "../MiningMapLoader";
import { loadCompanyRecords } from "../pages";
import { recordColumns, toCsv } from "../records";
import { periodKey } from "../periods";
import { Card, DownloadCsvButton, downloadCsv, EvidenceDialog, fmtInt, fmtValue, Link, periodLabel, SectionHeader, SeriesTable, StatGrid } from "../ui";
import { KIND } from "./MinesPage";

export default function CompanyPage({ data }) {
  const [evidence, setEvidence] = useState(null);
  const { company, slug, ticker, commodities, mines, years, quarterly, figures } = data;
  const points = useMemo(() => mines.map((mine) => ({ mine, values: mine.output.length ? mine.output : mine.commodities.map((commodity) => ({ commodity })) })), [mines]);
  const table = (series) => <SeriesTable {...series} onOpen={setEvidence} />;
  return (
    <div className="dk-container page-main">
      {evidence && <EvidenceDialog record={{ company, ...evidence }} onClose={() => setEvidence(null)} />}
      <p className="page-breadcrumb"><Link to="/companies">Companies</Link> / {company}</p>
      <h1 className="dk-h1">{company} production</h1>
      <p className="page-lede">Output by mine and commodity, taken from the company's quarterly and annual reports.</p>

      <StatGrid
        items={[
          { label: "Ticker", value: ticker || "Not listed here" },
          { label: "Mines and plants", value: fmtInt(mines.length) },
          { label: "Figures", value: fmtInt(figures) },
          { label: "Latest quarter", value: data.latest ?? "None" },
        ]}
      />

      {years && (
        <div className="page-section">
          <SectionHeader title="Production by year" subtitle="Calendar years. The company's own share where it publishes one." />
          {table(years)}
        </div>
      )}
      {quarterly && (
        <div className="page-section">
          <SectionHeader title="Production by quarter" subtitle="Company totals by product and basis; the sum of its mines where it publishes no total." />
          {table(quarterly)}
        </div>
      )}
      {!years && !quarterly && <p className="page-section">{company} publishes no production total by quarter or year. The figures it does publish are below.</p>}

      {mines.length > 0 && (
        <div className="page-section">
          <SectionHeader title="Mines and plants" subtitle={`Output in ${periodLabel(data.year)} is the whole mine's; the share is what ${company} owns.`} />
          <DataTable
            rows={mines}
            rowKey={(mine) => mine.id}
            columns={[
              { key: "name", header: "Name", render: (mine) => <Link to={`/mine/${mine.id}`}>{mine.name}</Link> },
              { key: "kind", header: "Type", hideBelow: "md", render: (mine) => KIND[mine.kind] },
              { key: "country", header: "Country", hideBelow: "sm" },
              { key: "share", header: "Share", align: "right", render: (mine) => (mine.share === null ? "Not known" : `${mine.share}%`) },
              {
                key: "output", header: `Output, ${periodLabel(data.year)}`, align: "right",
                render: (mine) => (mine.output.length
                  ? mine.output.map((o) => <span key={o.commodity} className="block whitespace-nowrap">{fmtValue(o.value)} {o.unit} {o.counts ?? commodityLabel(o.commodity).toLowerCase()}</span>)
                  : <span className="text-ink_muted">Not disclosed</span>),
              },
            ]}
          />
          <Card className="overflow-hidden mt-5"><MiningMap points={points} height={380} /></Card>
        </div>
      )}

      <CompanyRecords {...{ slug, company, commodities, figures, onOpen: setEvidence }} recent={data.records} />
    </div>
  );
}

/** The newest figures come with the page; all of them load when a reader asks for more, filters or downloads. */
function CompanyRecords({ slug, company, commodities, figures, recent, onOpen }) {
  const [all, setAll] = useState(null);
  const [commodity, setCommodity] = useState("");
  const [failed, setFailed] = useState(false);
  const load = async () => {
    try {
      const records = all ?? (await loadCompanyRecords(slug));
      setAll(records);
      setFailed(false);
      return records;
    } catch (error) {
      console.error("Company figures unavailable", error);
      setFailed(true);
      return null;
    }
  };
  const rows = useMemo(
    () => (all ? all.filter((r) => !commodity || r.commodity === commodity).sort((a, b) => periodKey(b.period).localeCompare(periodKey(a.period))) : recent),
    [all, commodity, recent],
  );
  return (
    <div className="page-section">
      <SectionHeader
        title="Reported figures"
        subtitle={all ? `${fmtInt(rows.length)} figures, newest first.` : `The newest ${fmtInt(recent.length)} production figures. The full list adds sales and guidance.`}
        right={<DownloadCsvButton onClick={async () => { const records = await load(); if (records) downloadCsv(`${slug}-production.csv`, toCsv(records)); }} />}
      />
      <FilterSelect
        label="Commodity"
        value={commodity}
        onChange={(value) => { setCommodity(value); load(); }}
        options={[["", "All commodities"], ...commodities.map((c) => [c, commodityLabel(c)])]}
      />
      {failed && <p role="alert" className="page-note">The figures of {company} could not load. Try again in a moment.</p>}
      <div className="mt-4"><DataTable rows={rows} rowKey={(r) => r.id} columns={recordColumns(onOpen)} /></div>
      {!all && figures > recent.length && <p className="page-note"><button type="button" className="dk-btn" onClick={load}>Show all {fmtInt(figures)} figures</button></p>}
    </div>
  );
}
