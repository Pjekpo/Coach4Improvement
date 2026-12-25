import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { HelmetProvider, type HelmetServerState } from "react-helmet-async";
import { AppProviders, RoutedApp } from "./App";

/** Renders one page to HTML at build time. Used by scripts/prerender.mjs, never in the browser. */
export function render(path: string) {
  const context: { helmet?: HelmetServerState } = {};
  const html = renderToString(
    <HelmetProvider context={context}>
      <AppProviders>
        <StaticRouter location={path}>
          <RoutedApp />
        </StaticRouter>
      </AppProviders>
    </HelmetProvider>
  );
  const { title, meta, link, script, style } = context.helmet!;
  return { html, title: title.toString(), head: [meta, link, script, style].map((tag) => tag.toString()).join("\n") };
}
