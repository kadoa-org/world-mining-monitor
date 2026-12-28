import React from "react";
import { SiteFooter } from "./kit";
import Masthead from "./Masthead";
import AboutPage from "./pages/AboutPage";
import CommoditiesPage from "./pages/CommoditiesPage";
import CommodityPage from "./pages/CommodityPage";
import CompaniesPage from "./pages/CompaniesPage";
import CompanyPage from "./pages/CompanyPage";
import DiamondInsightPage from "./pages/DiamondInsightPage";
import InsightsPage from "./pages/InsightsPage";
import LargestMinesPage from "./pages/LargestMinesPage";
import MinePage from "./pages/MinePage";
import MinesPage from "./pages/MinesPage";
import NotFoundPage from "./pages/NotFoundPage";
import OverviewPage from "./pages/OverviewPage";
import ProductionPage from "./pages/ProductionPage";
import { useLocation } from "./router";

const PAGES = {
  overview: OverviewPage,
  production: ProductionPage,
  companies: CompaniesPage,
  commodities: CommoditiesPage,
  mines: MinesPage,
  about: AboutPage,
  largestMines: LargestMinesPage,
  commodity: CommodityPage,
  company: CompanyPage,
  mine: MinePage,
  insights: InsightsPage,
  diamondInsight: DiamondInsightPage,
  notFound: NotFoundPage,
};

export default function App({ initial }) {
  const { route, page } = useLocation(initial);
  const Page = PAGES[route.name];
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Masthead route={route} />
      {/* Keyed by path, so a page's filters and open dialogs do not carry over to the next one. */}
      <Page key={route.path} data={page.data} query={route.query} />
      <SiteFooter current="mining" />
    </div>
  );
}
