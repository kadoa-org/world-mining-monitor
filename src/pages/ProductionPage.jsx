import React, { useEffect, useMemo, useState } from "react";
import { commodityLabel } from "../constants";
import { filterRecords, NO_FILTERS, readExplorer } from "../explorer";
import { DataTable } from "../kit";
import { loadCompanyRecords, loadExplorer } from "../pages";
import { newestFirst } from "../periods";
import { METRICS, recordColumns, toCsv } from "../records";
import { Change, DownloadCsvButton, downloadCsv, EvidenceDialog, fmtInt, Link, periodLabel, SectionHeader, useSort } from "../ui";

const MAX_ROWS = 500;
const SELECT = "h-10 px-2 text-small border border-stroke bg-white";

/** The newest figures come with the page; the full table loads after it, so filters cover every figure. */
export default function ProductionPage({ data, query }) {
  const [records, setRecords] = useState(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [evidence, setEvidence] = useState(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const wanted = Object.fromEntries(Object.keys(NO_FILTERS).filter((key) => query[key]).map((key) => [key, query[key] === "all" ? "" : query[key]]));
    setFilters({ ...NO_FILTERS, ...wanted });
  }, [query.search, query.commodity, query.company, query.period, query.metric]);

  useEffect(() => {
    loadExplorer().then((index) => setRecords(readExplorer(index))).catch((error) => {
      console.error("Production table unavailable", error);
      setProblem("The full table could not load, so filters are off. Reload the page to try again.");
    });
  }, []);

  const options = useMemo(() => {
    const values = (key) => [...new Set((records ?? []).map((r) => r[key]))].filter(Boolean);
    return {
      commodity: values("commodity").sort().map((c) => [c, commodityLabel(c)]),
      company: values("company").sort((a, b) => a.localeCompare(b)).map((c) => [c, c]),
      period: values("period").filter((p) => /^(Q\d|H\d|9M|FY) ?20(2[3-9]|3\d)$/.test(p)).sort(newestFirst).map((p) => [p, periodLabel(p)]),
      metric: values("metric").map((m) => [m, METRICS[m] ?? m]),
    };
  }, [records]);

  const matching = useMemo(() => (records ? filterRecords(records, filters) : null), [records, filters]);
  const { sorted, sort, onSort } = useSort(matching ?? data.rows, { key: "period_key", dir: "desc" });
  const shown = sorted.slice(0, MAX_ROWS);
  const total = matching?.length ?? data.total;

  // A row's quoted text and page are in its company's file.
  const open = async (row) => {
    if (row.source_url) return setEvidence(row);
    try {
      const full = (await loadCompanyRecords(row.slug)).find((r) => r.id === row.id);
      if (full.source_excerpt) setEvidence(full);
      else window.open(full.source_url, "_blank", "noopener");
    } catch (error) {
      console.error("Source details unavailable", error);
      setProblem("The source details could not load. Try again in a moment.");
    }
  };

  const download = async () => {
    setBusy(true);
    try {
      const wanted = new Set(sorted.map((r) => r.id));
      const files = await Promise.all([...new Set(sorted.map((r) => r.slug))].map(loadCompanyRecords));
      downloadCsv("mining-production.csv", toCsv(files.flat().filter((r) => wanted.has(r.id))));
    } catch (error) {
      console.error("CSV unavailable", error);
      setProblem("The CSV could not be prepared. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  const sortable = Boolean(records);
  const base = Object.fromEntries(recordColumns(open).map((column) => [column.key, column]));
  const source = (r) => {
    if (r.source === 1) return <button type="button" className="dk-link cursor-pointer" aria-haspopup="dialog" onClick={() => open(r)}>Source</button>;
    return r.source === 2 ? <span title="Worked out from other periods the company reports">Worked out</span> : <span className="text-ink_muted">Not linked</span>;
  };
  const columns = [
    { key: "company", header: "Company", sortable, render: (r) => (r.slug ? <Link to={`/company/${r.slug}`}>{r.company}</Link> : r.company) },
    { ...base.operation, sortable },
    { ...base.commodity, sortable },
    ...(filters.metric === "production" ? [] : [base.metric]),
    { ...base.period, key: "period_key", sortable },
    { ...base.value, sortable },
    { key: "change", header: "On period before", align: "right", hideBelow: "md", sortable, render: (r) => <Change value={r.change} /> },
    records ? { ...base.source, render: source } : base.source,
  ];

  const select = (key, label, all) => (
    <select value={filters[key]} onChange={(event) => setFilters({ ...filters, [key]: event.target.value })} className={`${SELECT} max-w-[220px]`} aria-label={label} disabled={!records}>
      <option value="">{all}</option>
      {options[key].map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );

  return (
    <div className="dk-container page-main">
      {evidence && <EvidenceDialog record={evidence} onClose={() => setEvidence(null)} />}
      <SectionHeader
        as="h1"
        title="Production data"
        subtitle={`${fmtInt(data.total)} figures from the reports of ${data.companies} companies.`}
        right={records && <DownloadCsvButton count={total} onClick={download} busy={busy} />}
      />
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <input
          type="search"
          value={filters.search}
          disabled={!records}
          onChange={(event) => setFilters({ ...filters, search: event.target.value })}
          placeholder="Search company, mine, country"
          aria-label="Search company, mine, country"
          className="h-10 px-3 text-small border border-stroke bg-white w-full sm:w-[300px]"
        />
        {select("commodity", "Commodity", "All commodities")}
        {select("metric", "Measure", "All measures")}
        {select("company", "Company", "All companies")}
        {select("period", "Period", "All periods")}
      </div>
      {problem && <p role="alert" className="page-note mb-4">{problem}</p>}
      <DataTable rows={shown} rowKey={(r) => r.id} columns={columns} sort={sort} onSort={onSort} empty="No figure matches these filters." />
      <p className="page-note">
        {records
          ? total > shown.length ? `The first ${fmtInt(shown.length)} of ${fmtInt(total)} figures. Narrow them with the filters, or download all as CSV.` : `${fmtInt(total)} figures.`
          : `The newest ${fmtInt(shown.length)} of ${fmtInt(data.total)} figures.`}
      </p>
    </div>
  );
}
