// Writes every page as HTML with its own data file, plus the sitemap and the 404 page. Runs after Vite, through
// `bun run build`.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { buildDataset, buildPages, explorerIndex, recordsFile } from "../src/pageData.js";
import { INSIGHTS_PATH, insightPages } from "../src/insights.js";
import { pageFile } from "../src/pages.js";
import { loadTables } from "./load-tables.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist", "mining"); // vite outDir (the site lives under /mining/)
const LEDGER = path.join(ROOT, "data", "published-pages.json");
const PREFIX = "/mining"; // public path prefix behind the www.kadoa.com reverse proxy
const BASE = `https://www.kadoa.com${PREFIX}`;
const MAX_HTML_BYTES = 1_000_000;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const hash = (text) => createHash("sha256").update(text).digest("hex").slice(0, 12);

/** What a page's <head> says, and what the browser applies when it moves to the page without a reload. */
export const headOf = ({ path, title, description, index }) => ({
  title,
  description,
  url: `${BASE}${path}`,
  robots: index ? "index, follow, max-image-preview:large" : "noindex, follow",
});

export function renderHead(template, page) {
  const head = headOf(page);
  const set = (html, pattern, value) => {
    if (!pattern.test(html)) throw new Error(`index.html has no ${pattern}`);
    // A function, because a replacement string would read "$" in a value as a group.
    return html.replace(pattern, (_match, before, after) => `${before}${esc(value)}${after}`);
  };
  let html = set(template, /(<title>)[^<]*(<\/title>)/, head.title);
  for (const name of ["description", "robots", "twitter:title", "twitter:description"])
    html = set(html, new RegExp(`(<meta name="${name}" content=")[^"]*(")`), name === "robots" ? head.robots : name.endsWith("title") ? head.title : head.description);
  for (const [property, value] of [["og:title", head.title], ["og:description", head.description], ["og:url", head.url]])
    html = set(html, new RegExp(`(<meta property="${property}" content=")[^"]*(")`), value);
  html = set(html, /(<link rel="canonical" href=")[^"]*(")/, head.url);
  // The dataset is described once, on the front page.
  // A page with its own link preview; the rest share the site's.
  if (page.image) {
    for (const [attribute, name] of [["property", "og:image"], ["name", "twitter:image"]])
      html = set(html, new RegExp(`(<meta ${attribute}="${name}" content=")[^"]*(")`), `${BASE}/${page.image.file}`);
    html = set(html, /(<meta property="og:image:alt" content=")[^"]*(")/, page.image.alt);
  }
  return page.path === "" ? html : html.replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, "");
}

/**
 * Compares the pages with the ones published before (data/published-pages.json, one entry per page: a hash of its data
 * and the day that last changed). A published page that is gone must have a redirect; otherwise the build stops.
 */
export function updateLedger(ledger, pages, redirects, updated) {
  const next = {};
  for (const { path, hash } of pages) next[path] = ledger[path]?.hash === hash ? ledger[path] : { hash, changed: updated };
  const lost = Object.keys(ledger).filter((path) => !next[path] && !redirects.has(path));
  if (lost.length) throw new Error(`${lost.length} published page(s) would vanish without a redirect in vercel.json: ${lost.join(", ")}`);
  const broken = [...redirects].filter(([from, to]) => next[from] || !next[to]);
  if (broken.length) throw new Error(`Redirects from a page that exists, or to one that does not: ${broken.map((pair) => pair.join(" to ")).join(", ")}`);
  return next;
}

/** Redirects of vercel.json inside the site, as app-relative paths. */
function siteRedirects() {
  const { redirects } = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
  const inside = redirects.filter((r) => !r.has && r.source.startsWith(`${PREFIX}/`));
  return new Map(inside.map((r) => [r.source.slice(PREFIX.length), r.destination.slice(PREFIX.length)]));
}

async function loadRenderer() {
  const server = await createServer({
    configFile: false,
    base: `${PREFIX}/`,
    esbuild: { jsx: "automatic" },
    root: ROOT,
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
    logLevel: "error",
    optimizeDeps: { noDiscovery: true },
  });
  try {
    return await server.ssrLoadModule("/src/renderPage.jsx");
  } finally {
    await server.close();
  }
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

async function prerender() {
  const data = buildDataset(await loadTables());
  const readData = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, "data", name), "utf8"));
  const insights = insightPages({ output: readData("diamond-output.json"), exports: readData("diamond-exports.json"), labGrown: readData("lab-grown-output.json") });
  // The front page ends with the newest insights.
  const cards = insights.find((page) => page.path === INSIGHTS_PATH).data.insights.slice(0, 3);
  const site = buildPages(data).map((page) => (page.path === "" ? { ...page, data: { ...page.data, insights: cards } } : page));
  const pages = [...site, ...insights].map((page) => {
    const json = JSON.stringify({ ...headOf(page), data: page.data });
    return { ...page, json, hash: hash(JSON.stringify(page.data)), version: hash(json) };
  });

  const redirects = siteRedirects();
  const unredirected = data.mines.flatMap((mine) => mine.former_ids).filter((id) => !redirects.has(`/mine/${id}`));
  if (unredirected.length) throw new Error(`Former mine ids without a redirect in vercel.json: ${unredirected.join(", ")}`);
  const ledger = updateLedger(JSON.parse(fs.readFileSync(LEDGER, "utf8")), pages, redirects, data.updated);

  const template = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
  const { renderPage, parseRoute } = await loadRenderer();
  const render = (html, route, page, extra = "") =>
    html.replace('<div id="root"></div>', () => `<div id="root">${renderPage(route, page)}</div>`).replace("</head>", () => `${extra}</head>`);

  let largest = { bytes: 0 };
  for (const page of pages) {
    const file = pageFile(page.path);
    write(path.join(DIST, file), page.json);
    const link = `<link rel="preload" as="fetch" crossorigin="anonymous" data-page href="${PREFIX}/${file}?v=${page.version}" />`;
    const html = render(renderHead(template, page), parseRoute(PREFIX + page.path), page, link);
    if (html.length > largest.bytes) largest = { bytes: html.length, path: page.path };
    write(path.join(DIST, page.path, "index.html"), html);
  }
  if (largest.bytes > MAX_HTML_BYTES) throw new Error(`${largest.path} is ${largest.bytes} bytes of HTML`);

  // Vercel serves /404.html from the root of the output, with status 404, for any address without a file.
  const notFound = { path: "", title: "Page not found | World Mining Monitor", description: "There is no page at this address.", index: false };
  const notFoundHtml = render(renderHead(template, notFound), { name: "notFound", path: "", query: {} }, { data: null })
    .replace("<html ", '<html data-page="not-found" ')
    .replace(/\s*<link rel="canonical"[^>]*>/, "");
  write(path.join(DIST, "..", "404.html"), notFoundHtml);

  write(path.join(DIST, "data/production.json"), JSON.stringify(explorerIndex(data)));
  for (const company of data.companies) write(path.join(DIST, `data/records/${data.slugOf.get(company)}.json`), JSON.stringify(recordsFile(data, company)));

  const indexed = pages.filter((page) => page.index);
  // The date a page's data last changed, not the day of the build.
  // The health check reads this: the day any published page's data last changed.
  const generatedAt = Object.values(ledger).map((page) => page.changed).sort().at(-1);
  write(path.join(DIST, "data/stats.json"), JSON.stringify({ generatedAt }));
  const urls = indexed.map((page) => `<url><loc>${BASE}${page.path}</loc><lastmod>${ledger[page.path].changed}</lastmod></url>`);
  write(path.join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
  write(path.join(DIST, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
  write(LEDGER, `${JSON.stringify(Object.fromEntries(Object.entries(ledger).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`);

  console.log(`${pages.length} pages, ${indexed.length} in the sitemap, latest quarter ${data.quarter}; largest HTML ${Math.round(largest.bytes / 1024)} KB (${largest.path || "/"})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await prerender();
