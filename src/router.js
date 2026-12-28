// Tiny path router. Routes are app-relative ("/company/x"); the deploy prefix (import.meta.env.BASE_URL, "/mining/") is
// stripped on parse and added to every link by withBase().
import { useEffect, useState } from "react";
import { applyMetadata, loadPage } from "./pages";

const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, "");
const SECTIONS = new Set(["production", "companies", "commodities", "mines", "insights", "about"]);
const DETAILS = new Set(["company", "commodity", "mine"]);
// Insight pages by slug.
const INSIGHTS = { "natural-diamond-output": "diamondInsight" };

export function withBase(path) {
  if (!BASE_PATH || !path.startsWith("/") || path.startsWith("//")) return path;
  if (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`)) return path;
  return `${BASE_PATH}${path}`;
}

/** The app-relative path, "" for the front page. */
export function appPath(pathname) {
  const inside = BASE_PATH && (pathname === BASE_PATH || pathname.startsWith(`${BASE_PATH}/`));
  return (inside ? pathname.slice(BASE_PATH.length) : pathname).replace(/\/$/, "");
}

export function parseRoute(pathname, search = "") {
  const path = appPath(pathname);
  const query = Object.fromEntries(new URLSearchParams(search));
  const [section, slug, ...rest] = path.split("/").filter(Boolean);
  if (!section) return { name: "overview", path, query };
  if (!slug && SECTIONS.has(section)) return { name: section, path, query };
  if (slug && !rest.length && DETAILS.has(section)) return { name: section, path, query };
  if (section === "insights" && !rest.length && Object.hasOwn(INSIGHTS, slug ?? "")) return { name: INSIGHTS[slug], path, query };
  if (!slug && /^largest-[a-z0-9-]+-mines$/.test(section)) return { name: "largestMines", path, query };
  return { name: "notFound", path, query };
}

const currentRoute = () => parseRoute(window.location.pathname, window.location.search);

/** The page on show: { route, page }, following links and the back button. */
export function useLocation(initial) {
  const [location, setLocation] = useState(initial);
  useEffect(() => {
    let latest = 0;
    const onPop = async () => {
      const id = ++latest;
      const route = currentRoute();
      try {
        const page = await loadPage(route.path);
        if (id !== latest) return;
        applyMetadata(page);
        setLocation({ route, page });
      } catch (error) {
        console.error("Page data unavailable; opening the published page", error);
        window.location.reload();
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return location;
}

let navigationId = 0;

export async function navigate(pathOrUrl) {
  const target = withBase(pathOrUrl);
  if (target === window.location.pathname + window.location.search) return;
  const id = ++navigationId;
  try {
    await loadPage(appPath(new URL(target, window.location.origin).pathname));
  } catch (error) {
    console.error("Page data unavailable; opening the published page", error);
    window.location.assign(target);
    return;
  }
  if (id !== navigationId) return;
  window.history.pushState(null, "", target);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo(0, 0);
}
