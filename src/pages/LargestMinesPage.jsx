import React, { useState } from "react";
import { DataTable } from "../kit";
import { Change, CompanyLink, Dot, EvidenceDialog, EvidenceLink, fmtValue, Link, periodLabel, SectionHeader } from "../ui";

export const ownersText = (owners) => owners.map(({ company, share }) => `${company} ${share}%`).join(", ");

/** Columns shared by the rankings of mines: the year, then the latest quarter with its change on a year earlier. */
export function mineColumns({ year, quarter, unit, commodity }, onOpen) {
  const cell = (row, figure) => (
    <EvidenceLink record={{ operation: row.mine.name, ...figure }} onOpen={onOpen} ariaLabel={`${fmtValue(figure.value)} ${figure.unit}, ${row.mine.name}, ${periodLabel(figure.period)}: source`}>
      {fmtValue(figure.value)}
    </EvidenceLink>
  );
  return [
    { key: "rank", header: "#", align: "right", hideBelow: "sm", render: (row) => row.rank },
    {
      key: "mine",
      header: "Mine",
      render: (row) => (
        <>
          <Link to={`/mine/${row.mine.id}`}>{row.mine.name}</Link>
          {row.year.note && <span className="block text-ink_muted">{row.year.note}</span>}
        </>
      ),
    },
    { key: "operator", header: "Company", hideBelow: "sm", render: (row) => <span title={ownersText(row.owners) || undefined}><CompanyLink company={row.operator} /></span> },
    { key: "country", header: "Country", hideBelow: "sm", render: (row) => <span className="whitespace-nowrap">{row.mine.country}</span> },
    ...(commodity === "pgm" ? [{ key: "counts", header: "Metals", hideBelow: "sm", render: (row) => row.year.counts ?? "Not stated" }] : []),
    { key: "year", header: `${periodLabel(year)} (${unit})`, align: "right", render: (row) => cell(row, row.year) },
    { key: "quarter", header: quarter, align: "right", hideBelow: "sm", render: (row) => (row.quarter ? cell(row, row.quarter) : <span className="text-ink_muted">--</span>) },
    { key: "change", header: "On a year earlier", align: "right", hideBelow: "md", render: (row) => <Change value={row.quarter?.change} /> },
  ];
}

export const withRank = (rows) => rows.map((row, i) => ({ ...row, rank: i + 1 }));

export default function LargestMinesPage({ data }) {
  const [evidence, setEvidence] = useState(null);
  const { commodity, slug, year, world, uncounted, mines, groups, undisclosed } = data;
  const calendarYear = periodLabel(year);
  const columns = mineColumns(data, setEvidence);
  return (
    <div className="dk-container page-main">
      {evidence && <EvidenceDialog record={evidence} onClose={() => setEvidence(null)} />}
      <p className="page-breadcrumb">
        <Link to="/commodities">Commodities</Link> / <Link to={`/commodity/${slug}`}><Name commodity={commodity} /></Link> / Largest mines
      </p>
      <h1 className="dk-h1">{data.heading}</h1>
      <p className="page-lede">
        {mines.length} mines ranked by their output in {calendarYear}, taken from company reports.
        {world && ` The mines${groups.length ? " and groups" : ""} below cover ${uncounted ? "at least " : ""}${Math.round(world.percent)}% of world mine production.`}
      </p>

      <div className="page-section">
        <SectionHeader
          title={`Ranking by ${calendarYear} output`}
          subtitle="Each figure is the whole mine's output, not one owner's share. Select a figure to see its source."
          right={<Link to={`/commodity/${slug}`}><Dot commodity={commodity} />Production by company</Link>}
        />
        <DataTable columns={columns} rows={withRank(mines)} rowKey={(row) => row.mine.id} />
        <p className="page-note">{data.counted} A full year is used because more companies publish one than publish each quarter.</p>
      </div>

      {groups.length > 0 && (
        <div className="page-section">
          <SectionHeader title="Groups of mines reported together" subtitle="The company publishes one figure for several mines, so none of them can be ranked." />
          <DataTable columns={columns.filter((c) => c.key !== "rank")} rows={groups} rowKey={(row) => row.mine.id} />
        </div>
      )}

      <div className="page-section">
        <SectionHeader title="What is missing" subtitle={undisclosed.length ? "Large mines without a figure for the year, so not ranked above." : undefined} />
        {undisclosed.length > 0 && (
          <DataTable
            rowKey={(row) => row.name}
            rows={undisclosed}
            columns={[
              { key: "name", header: "Mine", render: (row) => (row.id ? <Link to={`/mine/${row.id}`}>{row.name}</Link> : row.name) },
              { key: "operator", header: "Company", hideBelow: "sm" },
              { key: "country", header: "Country", hideBelow: "sm" },
              { key: "reason", header: "Why", render: (row) => `${row.reason}${row.group_total ? ` ${capital(row.group_total)}.` : ""}` },
            ]}
          />
        )}
        <p className="page-note">
          {world
            ? <>This is not a complete list. World mine production in {world.year} is the <a href={world.url}>US Geological Survey estimate</a>{world.note ? ` (${world.note})` : ""}. {uncounted ? `${uncounted} mines above are left out of the share because their figure adds other metals.` : `The other ${100 - Math.round(world.percent)}% comes from mines we have no figure for, or only part of one.`}</>
            : "This is not a complete list: it holds the mines whose output a company publishes and we have read."}
        </p>
      </div>
    </div>
  );
}

const capital = (text) => text[0].toUpperCase() + text.slice(1);

export function Name({ commodity }) {
  return commodity === "pgm" ? "PGM" : capital(commodity.replace(/_/g, " "));
}
