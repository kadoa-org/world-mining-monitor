// Page data: one JSON file per page, holding its title, description and what it shows. The HTML already contains the
// rendered page; the file makes it interactive, and is all a link inside the site has to load.
const cache = new Map();

/** The file for an app-relative path: "/mine/escondida" is data/pages/mine/escondida.json. */
export const pageFile = (path) => `data/pages${path || "/index"}.json`;

async function loadJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.json();
}

function cached(url) {
  if (!cache.has(url)) {
    const request = loadJson(url);
    cache.set(url, request);
    // A failed request can be tried again.
    request.catch(() => cache.delete(url));
  }
  return cache.get(url);
}

export const loadPage = (path, url = `${import.meta.env.BASE_URL}${pageFile(path)}`) => cached(url);
export const loadExplorer = () => cached(`${import.meta.env.BASE_URL}data/production.json`);
export const loadCompanyRecords = (slug) => cached(`${import.meta.env.BASE_URL}data/records/${slug}.json`);

export function applyMetadata({ title, description, url, robots }) {
  document.title = title;
  for (const [selector, value] of [
    ['meta[name="description"]', description],
    ['meta[name="robots"]', robots],
    ['meta[property="og:title"]', title],
    ['meta[property="og:description"]', description],
    ['meta[property="og:url"]', url],
    ['meta[name="twitter:title"]', title],
    ['meta[name="twitter:description"]', description],
  ]) {
    const element = document.head.querySelector(selector);
    if (element) element.content = value;
  }
  const canonical = document.head.querySelector('link[rel="canonical"]');
  if (canonical) canonical.href = url;
}
