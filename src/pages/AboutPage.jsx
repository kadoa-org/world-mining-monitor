import React from "react";
import { AboutPage as KitAboutPage, DataTable } from "../kit";
import { methods } from "../methodology";
import { CompanyLink, periodLabel, SectionHeader } from "../ui";

const reportDate = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const REPO = "https://github.com/kadoa-org/world-mining-monitor";

export default function AboutPage({ data }) {
  return (
    <div className="dk-container">
      <KitAboutPage
        dataset="mining"
        lede="Mine production by quarter and year, taken from the reports of the companies that own the mines."
        sources={[
          { name: "BHP", href: "https://www.bhp.com/investors/financial-results-operational-reviews", what: "Operational reviews" },
          { name: "Rio Tinto", href: "https://www.riotinto.com/en/invest/financial-news-performance/production", what: "Quarterly production reports" },
          { name: "Vale", href: "https://vale.com/announcements-results-presentations-and-reports", what: "Production and sales reports" },
          { name: "Glencore", href: "https://www.glencore.com/publications", what: "Production reports" },
          { name: "Freeport-McMoRan", href: "https://investors.fcx.com/investors/financial-information/sec-filings/default.aspx", what: "Quarterly results and SEC filings" },
          { name: "All companies", href: "/mining/companies", what: "Every company covered, each from its own reports" },
        ]}
        steps={[
          { title: "Monitor", text: "Kadoa checks each company's investor pages for new reports." },
          { title: "Extract", text: "It reads each PDF or spreadsheet and pulls out production by mine and commodity." },
          { title: "Normalize", text: "Names, units and fiscal quarters are mapped to one standard and checked." },
          { title: "Link", text: "Each value links back to the page of the report it came from." },
        ]}
        methods={methods(data)}
        corrections={
          <>
            Found an error? <a href={`${REPO}/issues`}>Open an issue on GitHub</a>.
          </>
        }
      />
      {data.reports?.length > 0 && (
        <div className="page-section">
          <SectionHeader title="Latest reports read" />
          <DataTable
            rows={data.reports}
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
    </div>
  );
}
