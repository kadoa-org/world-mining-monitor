import { commodityName } from "./constants.js";

// Rules and calculations shown on the About page, one collapsible item each.
export const methods = ({ coverage, year }) => [
  {
    title: "What counts as production",
    body: [
      "Only metal or mineral a mine has produced in a period that has ended. Guidance, sales, ore grades, ore tonnage of a precious metal and bought-in material are kept apart and never ranked.",
      "Lithium is shown as lithium carbonate equivalent (LCE). Platinum group metals are shown as the company counts them: two, four or six metals.",
    ],
  },
  {
    title: "One figure per mine",
    body: [
      "Each mine is listed once, at the output of the whole mine, however many owners report it. Where only an owner's share is published, it is divided by that owner's percentage.",
      "Some companies publish one figure for several mines. These groups are listed apart from the ranking.",
      "Ownership percentages and map positions are entered by hand. They are not read from the reports, so check them before relying on them.",
    ],
  },
  {
    title: "Company totals",
    body: "A company's own share of its mines is used where it publishes one, otherwise all output of the mines it controls. Two owners of one mine can therefore both count it, so company totals do not add up to world production.",
  },
  {
    title: "Periods and units",
    body: "Fiscal quarters are mapped to calendar quarters, so companies line up. A year is the calendar year, added up from quarters where a company's own year ends in another month. Base metals are in thousand tonnes (kt), precious metals in thousand troy ounces (koz).",
  },
  {
    title: "Checks",
    body: "New data is not published if a mine's output is implausible next to its own history or to world production, if its quarters do not fit its year, or if a company total is smaller than one of its mines.",
  },
  {
    title: "Coverage",
    body: [
      `Share of world mine production in ${year.slice(2)} at the mines in the rankings: ${coverage.filter((c) => c.world).map((c) => `${commodityName(c.commodity)} ${Math.round(c.world.percent)}%`).join(", ")}. World production is the US Geological Survey estimate.`,
      "Large mines without a published figure are named on each ranking page.",
    ],
    sources: [["USGS Mineral Commodity Summaries 2026", "https://pubs.usgs.gov/publication/mcs2026"]],
  },
  {
    title: "Limits",
    body: [
      "A quarter appears only after a company publishes its report, often weeks after it ends.",
      "Some companies report only totals, or only every half year, so not every mine has every quarter.",
      "Figures are read from reports by software, which can make mistakes. Check the linked report before relying on a value.",
    ],
  },
];
