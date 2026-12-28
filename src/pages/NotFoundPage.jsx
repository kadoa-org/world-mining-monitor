import React from "react";
import { Link } from "../ui";

export default function NotFoundPage() {
  return (
    <div className="dk-container page-main">
      <h1 className="dk-h1">Page not found</h1>
      <p className="page-lede">There is no page at this address. The mine or company may be listed under another name.</p>
      <ul className="dk-list">
        <li><Link to="/mines">All mines</Link></li>
        <li><Link to="/companies">All companies</Link></li>
        <li><Link to="/commodities">All commodities</Link></li>
        <li><Link to="/insights">Insights</Link></li>
        <li><Link to="/">World Mining Monitor</Link></li>
      </ul>
    </div>
  );
}
