import React, { useState } from "react";
import { commodityLabel, commodityName } from "../constants";
import { ChangeTag, DataTable, KeyFigures } from "../kit";
import { Change, CompanyLink, Dot, EvidenceDialog, EvidenceLink, fmtInt, fmtValue, Link, periodLabel, SectionHeader } from "../ui";
import { mineColumns, withRank } from "./LargestMinesPage";

export default function CommodityPage({ data }) {
  const [evidence, setEvidence] = useState(null);
  const { commodity, slug, quarter, previous, ranking, companies, mines, breadth, country, world } = data;
  const name = commodityName(commodity);
  const year = periodLabel(data.year);
  const leader = ranking[0];
  return (
    <div className="dk-container page-main">
      {evidence && <EvidenceDialog record={evidence} onClose={() => setEvidence(null)} />}
      <p className="page-breadcrumb">
        <Link to="/commodities">Commodities</Link> / {commodityLabel(commodity)}
      </p>
      <h1 className="dk-h1"><Dot commodity={commodity} />{commodityLabel(commodity)} production by company</h1>
      <p className="page-lede">Who produces the most {name} among the companies we follow, taken from their own reports.</p>

      <KeyFigures
        context={breadth ? `Full year ${year}, and ${quarter} against ${previous} at mines reported for both.` : `Full year ${year}.`}
        items={[
          leader && {
            label: "Largest company",
            value: <CompanyLink company={leader.company} />,
            note: `${fmtValue(leader.year.value)} ${leader.year.unit} in ${year}`,
          },
          mines[0] && {
            label: "Largest mine",
            value: <Link to={`/mine/${mines[0].mine.id}`}>{mines[0].mine.name}</Link>,
            note: `${fmtValue(mines[0].year.value)} ${mines[0].year.unit} in ${year}`,
          },
          breadth?.mines >= 5 && {
            label: `Against ${previous}`,
            value: `${breadth.lower} of ${breadth.mines} mines lower`,
            title: `${breadth.higher} higher, ${breadth.mines - breadth.lower - breadth.higher} unchanged`,
            note: <><ChangeTag value={breadth.median} good="up" size="small" /> median mine</>,
          },
          country && { label: "Top country in our data", value: country.name, note: `${Math.round(country.share)}% of output at the mines we have` },
        ]}
      />

      {ranking.length > 0 && (
        <div className="page-section">
          <SectionHeader
            title={`Largest ${name} producers, ${year}`}
            subtitle={`Full-year production in ${leader.year.unit}. Only the companies we follow, so other large producers are missing.`}
            right={<Link to={`/production?commodity=${encodeURIComponent(commodity)}`}>All {name} figures</Link>}
          />
          <DataTable
            rows={withRank(ranking)}
            rowKey={(row) => row.company.name}
            columns={[
              { key: "rank", header: "#", align: "right", hideBelow: "sm" },
              { key: "company", header: "Company", render: (row) => <CompanyLink company={row.company} /> },
              { key: "basis", header: "Counts", hideBelow: "sm", render: (row) => BASIS[row.year.basis] ?? row.year.basis },
              {
                key: "year", header: `${year} (${leader.year.unit})`, align: "right",
                render: (row) => <EvidenceLink record={row.year} onOpen={setEvidence} ariaLabel={`${fmtValue(row.year.value)} ${row.year.unit}, ${row.company.name}, ${year}: source`}>{fmtValue(row.year.value)}</EvidenceLink>,
              },
              { key: "change", header: `On ${year - 1}`, align: "right", render: (row) => <Change value={row.change} /> },
            ]}
          />
          <p className="page-note">
            A company's own share is used where it publishes one. Others publish all output of the mines they control, so two owners of one mine can both count it.
          </p>
        </div>
      )}

      {mines.length > 0 && (
        <div className="page-section">
          <SectionHeader
            title={`Largest ${name} mines, ${year}`}
            subtitle={`Output of the whole mine, whoever owns it.${world ? ` Our mines cover ${Math.round(world.percent)}% of world production.` : ""}`}
            right={data.ranked && <Link to={`/largest-${slug}-mines`}>Full ranking of {name} mines</Link>}
          />
          <DataTable columns={mineColumns({ year: data.year, quarter, unit: mines[0].year.unit, commodity }, setEvidence)} rows={withRank(mines)} rowKey={(row) => row.mine.id} />
        </div>
      )}

      <div className="page-section">
        <SectionHeader title="Companies reporting production" subtitle={`${companies.length} ${companies.length === 1 ? "company" : "companies"} in our data.`} />
        <DataTable
          rows={companies}
          rowKey={(row) => row.company.name}
          columns={[
            { key: "company", header: "Company", render: (row) => <CompanyLink company={row.company} /> },
            { key: "latest", header: "Latest period", render: (row) => periodLabel(row.latest) },
            { key: "figures", header: "Production figures", align: "right", render: (row) => fmtInt(row.figures) },
          ]}
        />
      </div>
    </div>
  );
}

/** What a company's total counts. */
export const BASIS = {
  attributable: "Its own share",
  equity: "Its own share",
  consolidated: "Mines it controls, in full",
  "100% basis": "Every mine in full",
  contained: "Contained metal",
  payable: "Payable metal",
};
