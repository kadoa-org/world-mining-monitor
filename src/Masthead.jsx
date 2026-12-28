import React from "react";
import { DIAMOND_PATH } from "./diamonds";
import { GitHubButton, LiveBadge, NavBar, PhaseBanner, SiteHeader } from "./kit";
import { Link } from "./ui";

// The newest insight, announced under the navigation on every other page.
const ANNOUNCED = { path: DIAMOND_PATH, text: "Natural diamond output is at its lowest in over 20 years" };

const TABS = [
  { to: "/", label: "Overview", match: "overview" },
  { to: "/production", label: "Production", match: "production" },
  { to: "/companies", label: "Companies", match: "companies" },
  { to: "/commodities", label: "Commodities", match: "commodities" },
  { to: "/insights", label: "Insights", match: "insights" },
  { to: "/about", label: "About the data", match: "about" },
];

// data-kit chrome: brand bar + tab navigation + update-cadence badge. Companies report on their own schedules, so
// the badge names how often new reports are ingested rather than one quarter the data runs through.
export default function Masthead({ route }) {
  const activeTab = (() => {
    if (route.name === "company" || route.name === "mine" || route.name === "mines") return "companies";
    if (route.name === "commodity" || route.name === "largestMines") return "commodities";
    if (route.path.startsWith("/insights/")) return "insights";
    return route.name;
  })();

  return (
    <>
      <SiteHeader
        brand="⛏️ World Mining Monitor"
        LinkComponent={Link}
        brandSuffix={
          <a href="https://www.kadoa.com" target="_blank" rel="noreferrer" className="dk-header-link">
            by Kadoa
          </a>
        }
        right={
          <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <LiveBadge>Updated weekly</LiveBadge>
            <GitHubButton repo="kadoa-org/world-mining-monitor" />
          </span>
        }
      />
      <NavBar collapse
        LinkComponent={Link}
        items={TABS.map((t) => ({ href: t.to, label: t.label, end: t.match === "about", active: activeTab === t.match }))}
      />
      {route.path !== ANNOUNCED.path && <PhaseBanner label="Insight:" href={ANNOUNCED.path} LinkComponent={Link}>{ANNOUNCED.text}</PhaseBanner>}
    </>
  );
}
