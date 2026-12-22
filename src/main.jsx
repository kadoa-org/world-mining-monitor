import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App";
import { loadPage } from "./pages";
import { parseRoute } from "./router";
import "./index.css";

const root = document.getElementById("root");
// The prerendered HTML names its own data file, version included, so both come from the same build.
const file = document.querySelector("link[data-page]")?.getAttribute("href");
const notFound = document.documentElement.dataset.page === "not-found";
const parsed = parseRoute(window.location.pathname, window.location.search);
const route = notFound ? { ...parsed, name: "notFound" } : parsed;

// Without the file the HTML stays as it is: readable, with working links.
(notFound ? Promise.resolve({ data: null }) : loadPage(route.path, file ?? undefined)).then((page) => {
  const app = <App initial={{ route, page }} />;
  if (root.hasChildNodes()) hydrateRoot(root, app);
  else createRoot(root).render(app);
}).catch((error) => console.error("Page data unavailable; the page stays static", error));
