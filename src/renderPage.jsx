import React from "react";
import { renderToString } from "react-dom/server";
import App from "./App";
export { parseRoute } from "./router";
export const renderPage = (route, page) => renderToString(<App initial={{ route, page }} />);
