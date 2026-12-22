import React, { useMemo, useState } from "react";
import { commodityLabel, commodityName } from "../constants";
import MiningMap from "../MiningMapLoader";
import { Card, CompanyLink, EvidenceDialog, Link, SectionHeader, SeriesTable, StatGrid } from "../ui";
import { KIND } from "./MinesPage";

export default function MinePage({ data }) {
  const [evidence, setEvidence] = useState(null);
  const { id, name, kind, operator, owners, parts, part_of, quarterly, yearly, reported, undisclosed } = data;
  const points = useMemo(() => [{ mine: data, values: data.commodities.map((commodity) => ({ commodity })) }], [data]);
  const table = (series) => <SeriesTable {...series} name={name} onOpen={setEvidence} />;
  const plant = kind === "smelter" || kind === "recycler";
  return (
    <div className="dk-container page-main">
      {evidence && <EvidenceDialog record={evidence} onClose={() => setEvidence(null)} />}
      <p className="page-breadcrumb"><Link to="/mines">Mines</Link> / {name}</p>
      <h1 className="dk-h1">{name} production</h1>
      <p className="page-lede">
        {plant
          ? `Output of ${name}, a ${KIND[kind].toLowerCase()}, from the reports of ${operator.name}. It processes ore from other mines, so it is not ranked as a mine.`
          : `Output of ${kind === "complex" ? "a group of mines reported together" : "the whole mine, whoever owns it"}, by quarter and year, from company reports.`}
      </p>

      <StatGrid
        items={[
          { label: "Company", value: <CompanyLink company={operator} /> },
          { label: "Country", value: data.country },
          { label: "Commodities", value: data.commodities.map(commodityLabel).join(", ") || "Not known" },
          { label: "Latest quarter", value: data.latest ?? "None" },
        ]}
      />
      {owners.length > 0 && (
        <p className="page-note">
          Owners in our data: {owners.map((owner, i) => <React.Fragment key={owner.name}>{i > 0 && ", "}<CompanyLink company={owner} /> {owner.share}%</React.Fragment>)}.
          {part_of && <> Also counted in <Link to={`/mine/${part_of.id}`}>{part_of.name}</Link>.</>}
        </p>
      )}
      {parts.length > 0 && (
        <p className="page-note">
          Includes {parts.map((part, i) => <React.Fragment key={part.id}>{i > 0 && ", "}<Link to={`/mine/${part.id}`}>{part.name}</Link></React.Fragment>)}.
        </p>
      )}

      {quarterly && (
        <div className="page-section">
          <SectionHeader title="Output by quarter" subtitle="Whole mine, calendar quarters. Select a figure to see its source." />
          {table(quarterly)}
        </div>
      )}
      {yearly && (
        <div className="page-section">
          <SectionHeader title="Output by year" subtitle="Whole mine, calendar years." />
          {table(yearly)}
        </div>
      )}
      {undisclosed.length > 0 && (
        <div className="page-section">
          <SectionHeader title="Not disclosed" />
          {undisclosed.map((gap) => (
            <p key={gap.commodity} className="page-note">
              {commodityLabel(gap.commodity)} output is unknown. {gap.reason}{gap.group_total ? ` The company reports ${gap.group_total}.` : ""}
            </p>
          ))}
        </div>
      )}
      {!quarterly && !yearly && !reported && undisclosed.length === 0 && (
        <p className="page-section">No production figure for this {plant ? "plant" : "mine"} yet. {operator.slug && <>See <CompanyLink company={operator} /> for what the company reports.</>}</p>
      )}

      {reported && (
        <div className="page-section">
          <SectionHeader
            title={plant ? "Reported by quarter" : "As the owners report it"}
            subtitle={plant ? "By commodity, product and basis." : "The figures behind the output above, by product and basis. A share is one owner's part of the mine."}
          />
          {table(reported)}
        </div>
      )}

      {data.rankings.length > 0 && !plant && (
        <p className="page-note">
          Compare with the largest {data.rankings.map((r, i) => <React.Fragment key={r.slug}>{i > 0 && ", "}<Link to={`/largest-${r.slug}-mines`}>{commodityName(r.commodity)}</Link></React.Fragment>)} mines.
        </p>
      )}

      <div className="page-section">
        <SectionHeader title="Location" subtitle="Approximate." />
        <Card className="overflow-hidden">
          <MiningMap key={id} points={points} height={420} center={[data.lat, data.lng]} zoom={5} linked={false} />
        </Card>
      </div>
    </div>
  );
}
