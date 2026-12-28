import React from "react";
import { Link } from "../ui";

export default function InsightsPage({ data }) {
  return (
    <div className="dk-container page-main">
      <h1 className="dk-h1">Insights</h1>
      <p className="page-lede">Analysis built on company reports and official mining statistics.</p>
      <ul className="insight-cards">
        {data.insights.map((insight) => (
          <li key={insight.path} className="insight-card">
            <h2 className="insight-card__title"><Link to={insight.path}>{insight.title}</Link></h2>
            <p className="insight-card__desc">{insight.summary}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
