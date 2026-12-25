// Writes a real HTML file for every page in public/sitemap.xml, so GitHub Pages answers 200
// instead of 404 and search engines get each page's own title, description and text.
// Runs after `vite build`:  node scripts/prerender.mjs [build folder]
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const outDir = resolve(process.argv[2] ?? 'build');
const ssrDir = resolve('node_modules/.prerender');

await build({
  logLevel: 'warn',
  ssr: { noExternal: ['react-helmet-async'] },
  build: {
    ssr: 'src/entry-server.tsx',
    outDir: ssrDir,
    emptyOutDir: true,
    copyPublicDir: false,
    rollupOptions: { output: { entryFileNames: 'entry-server.mjs' } },
  },
});
const { render } = await import(pathToFileURL(join(ssrDir, 'entry-server.mjs')).href);

const shell = readFileSync(join(outDir, 'index.html'), 'utf8');
const paths = [...readFileSync('public/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (match) => new URL(match[1]).pathname
);

/** The page's own tags replace the site-wide defaults in index.html. */
function pageHtml(path) {
  const { html, title, head } = render(path);
  let page = shell;
  if (/<title[^>]*>[^<]+<\/title>/.test(title)) page = page.replace(/<title>[\s\S]*?<\/title>/, () => title);
  for (const [, attribute, name] of head.matchAll(/<meta[^>]*?\b(name|property)="([^"]+)"/g)) {
    page = page.replace(new RegExp(`[ \\t]*<meta ${attribute}="${name}"[^>]*>\\n?`), '');
  }
  page = page.replace('<meta property="og:url" content="https://coach4improvement.co.uk/" />', () => `<meta property="og:url" content="https://coach4improvement.co.uk${path}" />`);
  page = page.replace('</head>', () => `${head}\n    </head>`);
  page = page.replace('<div id="root"></div>', () => `<div id="root">${html}</div>`);

  const problems = [
    !/<h1[\s>]/.test(html) && 'no h1',
    !page.includes(`rel="canonical" href="https://coach4improvement.co.uk${path}"`) && 'wrong or missing canonical',
    (page.match(/<title/g) ?? []).length !== 1 && 'needs exactly one title',
    !page.includes(`<div id="root"><`) && 'empty page',
  ].filter(Boolean);
  if (problems.length) throw new Error(`Could not prerender ${path}: ${problems.join(', ')}`);
  return page;
}

const pages = paths.map((path) => [path, pageHtml(path)]);
for (const [path, page] of pages) {
  const file = join(outDir, path === '/' ? 'index.html' : `${path}.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, page);
}
// /resources is also a folder (articles, PDFs), so its address with a trailing slash needs a page too.
for (const [path, page] of pages) {
  if (path !== '/' && existsSync(join(outDir, path))) writeFileSync(join(outDir, path, 'index.html'), page);
}
// Everything else (sign-in links, old addresses) still loads the app through the 404 page.
writeFileSync(join(outDir, '404.html'), shell);
rmSync(ssrDir, { recursive: true, force: true });
console.log(`Prerendered ${pages.length} pages:\n${paths.join('\n')}`);
process.exit(0);
