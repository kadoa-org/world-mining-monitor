import React from "react";
import { Link, longDate } from "../ui";

export default function InsightsPage({ data }) {
  return (
    <div className="dk-container page-main">
      <h1 className="dk-h1">Insights</h1>
      <p className="page-lede">What the world mines, and how output and prices change.</p>
      <ul className="insight-list">
        {data.insights.map((insight) => (
          <li key={insight.path}>
            <h2 className="insight-list__title"><Link to={insight.path}>{insight.title}</Link></h2>
            <p className="insight-list__summary">{insight.summary}</p>
            {insight.published && <p className="insight-list__date">{longDate(insight.published)}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
