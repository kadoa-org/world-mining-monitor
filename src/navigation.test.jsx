import { afterAll, beforeAll, expect, test } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server;
let Link;
let NavBar;
let parseRoute;
let renderPage;

beforeAll(async () => {
  server = await createServer({
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true },
    logLevel: "error",
  });
  ({ Link } = await server.ssrLoadModule("/src/ui.jsx"));
  ({ NavBar } = await server.ssrLoadModule("/src/kit/index.jsx"));
  ({ parseRoute } = await server.ssrLoadModule("/src/router.js"));
  ({ renderPage } = await server.ssrLoadModule("/src/renderPage.jsx"));
});
afterAll(async () => server?.close());

test("kit navigation emits real links under the deployed mining prefix", () => {
  const html = renderToStaticMarkup(<NavBar LinkComponent={Link} items={[
    { href: "/production", label: "Production" },
    { href: "/companies", label: "Companies" },
    { href: "/commodities", label: "Commodities" },
    { href: "/about", label: "About" },
  ]} />);
  for (const path of ["production", "companies", "commodities", "about"]) {
    expect(html).toContain(`href="/mining/${path}"`);
    expect(html).not.toContain(`href="/${path}"`);
  }
  expect(renderToStaticMarkup(<Link to="/mining/company/bhp">BHP</Link>)).toContain('href="/mining/company/bhp"');
  expect(renderToStaticMarkup(<Link href="https://www.kadoa.com/datasets">Datasets</Link>)).toContain('href="https://www.kadoa.com/datasets"');
});

test("an address of no page is not the front page", () => {
  expect(parseRoute("/mining/mines").name).toBe("mines");
  expect(parseRoute("/mining/largest-gold-mines").name).toBe("largestMines");
  expect(parseRoute("/mining").name).toBe("overview");
  for (const path of ["/mining/nothing", "/mining/mine/a/b", "/mining/about/x"]) expect(parseRoute(path).name).toBe("notFound");
});

test("a mine page renders its figures and source controls before JavaScript loads", () => {
  const figure = { value: 123, unit: "kt", company: "BHP", source_url: "https://example.com/report.pdf", source_excerpt: "Copper 123 kt" };
  const html = renderPage(parseRoute("/mining/mine/a"), {
    data: {
      id: "a", name: "A", kind: "mine", country: "Chile", lat: 0, lng: 0, operator: { name: "BHP", slug: "bhp" }, owners: [], parts: [], part_of: null,
      commodities: ["copper"], latest: "Q2 2026", yearly: null, reported: null, undisclosed: [], rankings: [],
      quarterly: { periods: ["Q2 2026"], series: [{ label: "Copper", commodity: "copper", unit: "kt", values: [figure] }] },
    },
  });
  expect(html).toContain("123");
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html).toContain('href="/mining/company/bhp"');
});
