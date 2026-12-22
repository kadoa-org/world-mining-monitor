import React, { useState } from "react";
import { commodityLabel } from "../constants";
import { DataTable } from "../kit";
import { Link, SectionHeader } from "../ui";

export const KIND = { mine: "Mine", complex: "Group of mines", smelter: "Smelter or refinery", recycler: "Recycling plant", project: "Project" };

export default function MinesPage({ data }) {
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const rows = data.rows.filter((row) => !term || `${row.name} ${row.company} ${row.country} ${row.commodities.join(" ")}`.toLowerCase().includes(term));
  return (
    <div className="dk-container page-main">
      <SectionHeader as="h1" title="Mines and plants" subtitle={`${data.rows.length} operations with production figures, each listed once whoever owns it.`} />
      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search mine, company, country"
        aria-label="Search mine, company, country"
        className="h-10 px-3 mb-4 text-small border border-stroke bg-white w-full sm:w-[340px]"
      />
      <DataTable
        rows={rows}
        rowKey={(row) => row.id}
        empty="No mine matches."
        columns={[
          { key: "name", header: "Name", render: (row) => <Link to={`/mine/${row.id}`}>{row.name}</Link> },
          { key: "kind", header: "Type", hideBelow: "md", render: (row) => KIND[row.kind] },
          { key: "company", header: "Company" },
          { key: "country", header: "Country", hideBelow: "sm" },
          { key: "commodities", header: "Commodities", hideBelow: "md", render: (row) => row.commodities.map(commodityLabel).join(", ") },
        ]}
      />
    </div>
  );
}
