import React from "react";
import { commodityLabel } from "../constants";
import { DataTable } from "../kit";
import { CompanyLink, Dot, fmtInt, Link, periodLabel, SectionHeader, useSort } from "../ui";

export default function CommoditiesPage({ data }) {
  const { sorted, sort, onSort } = useSort(data.rows, { key: "figures", dir: "desc" });
  return (
    <div className="dk-container page-main">
      <SectionHeader as="h1" title="Commodities" subtitle={`${data.rows.length} commodities that at least three of the companies we follow produce.`} />
      <DataTable
        rows={sorted}
        rowKey={(row) => row.commodity}
        sort={sort}
        onSort={onSort}
        columns={[
          { key: "commodity", header: "Commodity", sortable: true, render: (row) => <><Dot commodity={row.commodity} /><Link to={`/commodity/${row.slug}`}>{commodityLabel(row.commodity)}</Link></> },
          { key: "leader", header: `Largest company, ${periodLabel(data.year)}`, hideBelow: "sm", render: (row) => (row.leader ? <CompanyLink company={row.leader} /> : "Not known") },
          { key: "companies", header: "Companies", align: "right", sortable: true },
          { key: "mines", header: "Mines", align: "right", sortable: true, hideBelow: "sm" },
          { key: "figures", header: "Figures", align: "right", sortable: true, hideBelow: "sm", render: (row) => fmtInt(row.figures) },
        ]}
      />
      {data.others.length > 0 && (
        <p className="page-note">
          Reported by one or two companies:{" "}
          {data.others.map((row, i) => <React.Fragment key={row.commodity}>{i > 0 && ", "}<Link to={`/commodity/${row.slug}`}>{row.commodity}</Link></React.Fragment>)}.
        </p>
      )}
    </div>
  );
}
