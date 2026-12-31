// Reusable primitives shared by all pages. Type follows the scale in tailwind.config.js.
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { DataTable, SectionHeading, Stat, StatGrid as KitStatGrid } from "./kit";
import { COMMODITY_COLORS } from "./constants";
import { navigate, withBase } from "./router";

export const shortDate = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
// "2026-12-28" as "28 December 2026", the date on an insight card.
const LONG_DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const longDate = (iso) => LONG_DATE.format(new Date(iso));

export function fmtInt(n) {
  if (n == null) return "--";
  return Number(n).toLocaleString("en-US");
}

// Production values arrive normalized to kt (or koz for precious metals).
// Sub-1 values are real (e.g. 0.4 kt of molybdenum), so keep precision there.
export function fmtValue(v) {
  if (v == null) return "--";
  if (typeof v === "string") return v.replace(/(\d)\s*[-\u2013\u2014]\s*(?=\d)/g, "$1 to ");
  return v.toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) >= 1 ? 1 : 3 });
}

export function Link({ to, href, className = "", children, onClick, ...rest }) {
  const destination = withBase(to ?? href);
  return (
    <a
      {...rest}
      href={destination}
      className={`dk-link ${className}`}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (rest.target && rest.target !== "_self" || rest.download != null) return;
        if (!destination.startsWith("/") || destination.startsWith("//")) return;
        e.preventDefault();
        navigate(destination);
      }}
    >
      {children}
    </a>
  );
}

export function Card({ children, className = "" }) {
  return <div className={`border border-[#b1b4b6] bg-white ${className}`}>{children}</div>;
}

// Section headings follow the shared kit pattern: bold title, italic description, date. A page title (h1) keeps
// the page heading style.
export function SectionHeader({ title, subtitle, date, right, className = "", as: Heading = "h2" }) {
  if (Heading === "h1") {
    return (
      <div className={`dk-section-head page-title-block ${className}`}>
        <div style={{ minWidth: 0 }}>
          <h1 className="dk-h1">{title}</h1>
          {subtitle && <p className="dk-hint">{subtitle}</p>}
        </div>
        {right && <div style={{ flexShrink: 0, whiteSpace: "nowrap" }}>{right}</div>}
      </div>
    );
  }
  return <div className={className || undefined}><SectionHeading title={title} description={subtitle} date={date} right={right} as={Heading} /></div>;
}

// Headline figures in the shared kit's grey row.
export function StatGrid({ items }) {
  return <KitStatGrid>{items.map((it) => <Stat key={it.label} label={it.label} value={it.value} sub={it.sub} />)}</KitStatGrid>;
}

export function downloadCsv(filename, csv) {
  const blob = new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function DownloadCsvButton({ onClick, count, busy }) {
  return (
    <button type="button" onClick={onClick} disabled={busy} className="dk-btn">
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{busy ? "Preparing CSV" : `Download CSV${count != null ? ` (${fmtInt(count)} rows)` : ""}`}</span>
    </button>
  );
}

// A figure's source: its details when we hold the quoted text, else the report itself, else how it was worked out.
export function EvidenceLink({ record, onOpen, children = "Source", ariaLabel, className = "" }) {
  const how = record.derived_from ?? record.explanation;
  if (onOpen && record.source_url && record.source_excerpt) {
    return (
      <button type="button" className={`dk-link cursor-pointer ${className}`} onClick={() => onOpen(record)} aria-label={ariaLabel} aria-haspopup="dialog">
        {children}
      </button>
    );
  }
  if (record.source_url) {
    return (
      <a href={record.source_url} target="_blank" rel="noopener noreferrer" className={`dk-link ${className}`} aria-label={ariaLabel} title={how}>
        {children}
      </a>
    );
  }
  if (how) return <span className={className} title={`Worked out: ${how}`}>{children === "Source" ? "Worked out" : children}</span>;
  return children === "Source" ? <span className="text-ink_muted">Not linked</span> : children;
}

function EvidenceField({ label, children, prominent = false, className = "" }) {
  if (children == null || children === "") return null;
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-mini text-ink_muted mb-1">{label}</dt>
      <dd className={`text-small text-ink break-words ${prominent ? "font-semibold tabular-nums" : ""}`}>{children}</dd>
    </div>
  );
}

function evidenceLocation(record) {
  const isSpreadsheet = /\.xlsx?(?:$|[?#])/i.test(record.source_document_name || record.source_url);
  return [
    { label: "Page", value: String(record.source_page ?? "").replace(/^p\.? ?/, "") },
    { label: isSpreadsheet ? "Worksheet" : "Section", value: record.source_section },
    { label: "Table", value: record.source_table },
    { label: "Row", value: record.source_row },
    { label: "Column", value: record.source_column },
  ].filter(({ value }) => value);
}

function spreadsheetExcerpt(excerpt) {
  if (typeof excerpt !== "string") return null;
  const cells = excerpt.split(/\s+\|\s+/).map((part) => {
    const match = part.match(/^\s*([A-Z]{1,3}\d+)\s*=\s*(.*?)\s*$/);
    return match ? { reference: match[1], value: match[2] } : null;
  });
  return cells.length > 1 && cells.every(Boolean) ? cells : null;
}

function EvidenceLocation({ items }) {
  if (!items.length) return null;
  return (
    <dl className="mt-3 border-y border-stroke divide-y divide-stroke_soft">
      {items.map(({ label, value }) => (
        <div key={label} className="grid grid-cols-[88px_minmax(0,1fr)] gap-3 py-2.5">
          <dt className="text-mini font-medium text-ink_muted">{label}</dt>
          <dd className="text-small text-ink break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function EvidenceExcerpt({ excerpt }) {
  const cells = spreadsheetExcerpt(excerpt);
  if (cells) {
    return (
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(84px,1fr))] gap-px border border-stroke bg-stroke">
        {cells.map(({ reference, value }) => (
          <div key={reference} className="min-w-0 px-3 py-2.5 bg-white">
            <div className="font-mono text-mini font-medium text-ink_muted">{reference}</div>
            <div className="mt-1 font-mono text-small text-ink break-words">{value}</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <blockquote className="mt-3 border-l-4 border-[#b1b4b6] pl-4 py-0.5 text-small leading-relaxed text-ink">
      <p>{excerpt}</p>
    </blockquote>
  );
}

export function EvidenceDialog({ record, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  const href = record.source_url;
  const sourceAction = /\.pdf(?:$|[?#])/i.test(href || "") ? "Open source PDF" : "Open source file";
  const reportedValue = [record.reported_value, record.reported_unit].filter(Boolean).join(" ");
  const location = evidenceLocation(record);
  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="w-[min(640px,calc(100vw-32px))] max-h-[calc(100vh-32px)] p-0 border border-[#b1b4b6] rounded-lg bg-white text-ink shadow-xl backdrop:bg-black/25"
    >
      <div className="max-h-[calc(100vh-34px)] overflow-y-auto">
        <div className="sticky top-0 flex items-center justify-between gap-4 px-5 py-4 border-b border-stroke bg-white">
          <div>
            <h2 id={titleId} className="text-large font-semibold mb-0">Source details</h2>
            <p id={descriptionId} className="text-mini text-ink_muted mt-0.5">
              {[record.company, record.operation || "Company total", record.period].filter(Boolean).join(", ")}
            </p>
          </div>
          <button type="button" onClick={close} className="text-ink_muted hover:text-ink hover:bg-hover p-2 -mr-2 rounded" aria-label="Close source details">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="p-5 space-y-6">
          <section aria-label="Reported data">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              {reportedValue
                ? <EvidenceField label="Reported value" prominent>{reportedValue}</EvidenceField>
                : <EvidenceField label="Figure shown" prominent>{fmtValue(record.value)} {record.unit}</EvidenceField>}
              <EvidenceField label="Reported period">{record.reported_period}</EvidenceField>
              <EvidenceField label="How it was worked out" className="sm:col-span-2">{record.explanation}</EvidenceField>
              <EvidenceField label="Note" className="sm:col-span-2">{record.note}</EvidenceField>
              <EvidenceField label="Document" className="sm:col-span-2">{record.source_document_name}</EvidenceField>
            </dl>
          </section>

          {location.length ? (
            <section aria-labelledby={`${titleId}-location`}>
              <h3 id={`${titleId}-location`} className="text-regular font-semibold text-ink mb-0">Location in source</h3>
              <p className="mt-0.5 text-mini text-ink_muted">Follow these references to find the reported value.</p>
              <EvidenceLocation items={location} />
            </section>
          ) : null}

          <section aria-labelledby={`${titleId}-excerpt`}>
            <h3 id={`${titleId}-excerpt`} className="text-regular font-semibold text-ink mb-0">Source excerpt</h3>
            <p className="mt-0.5 text-mini text-ink_muted">The text or cells the figure was read from.</p>
            <EvidenceExcerpt excerpt={record.source_excerpt} />
          </section>
        </div>

        <div className="sticky bottom-0 flex items-center justify-start px-5 py-3 border-t border-stroke bg-white">
          <a href={href} target="_blank" rel="noopener noreferrer" className="dk-btn">
            {sourceAction}
          </a>
        </div>
      </div>
    </dialog>
  );
}

// Figures by period: one row per period, newest first, one column per series, each value opening its source.
export function SeriesTable({ periods, series, name, onOpen }) {
  const columns = [
    { key: "period", header: "Period", render: (row) => <span className="whitespace-nowrap">{periodLabel(row.period)}</span> },
    ...series.map((s, i) => ({
      key: `s${i}`,
      header: `${s.label} (${s.unit})`,
      align: "right",
      render: ({ period, at }) => {
        const figure = s.values[at];
        if (!figure) return <span className="text-ink_muted" title="Not reported">--</span>;
        return (
          <EvidenceLink record={{ operation: name, period, unit: s.unit, ...figure }} onOpen={onOpen} ariaLabel={`${fmtValue(figure.value)} ${s.unit}, ${s.label}, ${periodLabel(period)}: source`}>
            {fmtValue(figure.value)}
          </EvidenceLink>
        );
      },
    })),
  ];
  return <DataTable columns={columns} rows={periods.map((period, at) => ({ period, at }))} rowKey={(row) => row.period} />;
}

export const periodLabel = (period) => period?.replace(/^FY ?/, "");

export function Dot({ commodity }) {
  return <span className="inline-block w-2 h-2 rounded-full mr-2 align-middle" style={{ backgroundColor: COMMODITY_COLORS[commodity] || "#6b7280" }} aria-hidden="true" />;
}

export function CompanyLink({ company }) {
  return company.slug ? <Link to={`/company/${company.slug}`}>{company.name}</Link> : company.name;
}

export function Change({ value }) {
  if (value === null || value === undefined) return <span className="text-ink_muted">--</span>;
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)}%`;
}

// Sorts a table by its headers. `sort` is { key, dir }; text sorts A to Z first, numbers largest first.
export function useSort(rows, initial) {
  const [sort, setSort] = useState(initial);
  const sorted = useMemo(() => {
    const direction = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const [left, right] = [a[sort.key] ?? null, b[sort.key] ?? null];
      if (left === null || right === null) return (left === null) - (right === null);
      return direction * (typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right)));
    });
  }, [rows, sort]);
  const onSort = (key) =>
    setSort((current) => {
      if (current.key === key) return { key, dir: current.dir === "asc" ? "desc" : "asc" };
      return { key, dir: rows.some((row) => typeof row[key] === "number") ? "desc" : "asc" };
    });
  return { sorted, sort, onSort };
}
