import React, { useState } from "react";
import { commodityLabel } from "../constants";
import { DataTable } from "../kit";
import { fmtInt, Link, SectionHeader, useSort } from "../ui";

export default function CompaniesPage({ data }) {
  const [search, setSearch] = useState("");
  const { sorted, sort, onSort } = useSort(data.rows, { key: "name", dir: "asc" });
  const term = search.trim().toLowerCase();
  const rows = sorted.filter((row) => !term || `${row.name} ${row.ticker}`.toLowerCase().includes(term));
  return (
    <div className="dk-container page-main">
      <SectionHeader as="h1" title="Companies" subtitle={`${data.rows.length} companies whose reports we read.`} right={<Link to="/mines">Browse mines</Link>} />
      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search company"
        aria-label="Search company"
        className="h-10 px-3 mb-4 text-small border border-stroke bg-white w-full sm:w-[300px]"
      />
      <DataTable
        rows={rows}
        rowKey={(row) => row.slug}
        sort={sort}
        onSort={onSort}
        empty="No company matches."
        columns={[
          { key: "name", header: "Company", sortable: true, render: (row) => <><Link to={`/company/${row.slug}`}>{row.name}</Link>{row.ticker && <span className="ml-2 text-ink_muted">{row.ticker}</span>}</> },
          { key: "commodities", header: "Produces", hideBelow: "sm", render: (row) => (row.commodities.length ? `${row.commodities.slice(0, 3).map(commodityLabel).join(", ")}${row.commodities.length > 3 ? ` and ${row.commodities.length - 3} more` : ""}` : "No production published") },
          { key: "mines", header: "Mines and plants", align: "right", sortable: true, hideBelow: "md" },
          { key: "figures", header: "Figures", align: "right", sortable: true, hideBelow: "sm", render: (row) => fmtInt(row.figures) },
          { key: "latest", header: "Latest quarter", align: "right", render: (row) => row.latest || "None" },
        ]}
      />
    </div>
  );
}
