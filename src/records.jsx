// Reported figures as a table and as CSV, shared by the company and production pages.
import { commodityLabel } from "./constants";
import { Dot, EvidenceLink, fmtValue, Link, periodLabel } from "./ui";
import React from "react";

export const METRICS = { production: "Production", sales: "Sales", grade: "Grade", guidance: "Guidance", production_guidance: "Production guidance", sales_guidance: "Sales guidance" };

export function recordColumns(onOpen) {
  return [
    { key: "operation", header: "Mine or total", render: (r) => (r.mine_id ? <Link to={`/mine/${r.mine_id}`}>{r.operation || r.mine_id}</Link> : r.operation || "Company total") },
    { key: "commodity", header: "Commodity", render: (r) => <><Dot commodity={r.commodity} />{commodityLabel(r.commodity)}{r.product_form && <span className="text-ink_muted"> ({r.product_form.replace(/_/g, " ")})</span>}</> },
    { key: "metric", header: "Measure", hideBelow: "sm", render: (r) => METRICS[r.metric] ?? r.metric },
    { key: "period", header: "Period", render: (r) => <span className="whitespace-nowrap">{periodLabel(r.period)}</span> },
    { key: "value", header: "Value", align: "right", render: (r) => (typeof r.value === "number" ? <span className="whitespace-nowrap">{fmtValue(r.value)} {r.unit}</span> : `${fmtValue(r.value)} ${r.unit ?? ""}`) },
    { key: "basis", header: "Basis", hideBelow: "md", render: (r) => (r.basis && r.basis !== "unknown" ? r.basis : "Not stated") },
    { key: "source", header: "Source", render: (r) => <EvidenceLink record={r} onOpen={onOpen} /> },
  ];
}

const CSV_COLUMNS = [
  "company", "operation", "mine_id", "commodity", "product_form", "metric", "period", "value", "unit", "basis", "source_url",
  "source_document_name", "source_page", "source_section", "source_table", "source_row", "source_column", "source_excerpt",
  "reported_value", "reported_unit", "reported_period", "derived_from",
];

const csvCell = (value) => {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (records) => [CSV_COLUMNS.join(","), ...records.map((r) => CSV_COLUMNS.map((column) => csvCell(r[column])).join(","))].join("\r\n");
