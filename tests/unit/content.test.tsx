// Content and SEO integrity checks: catch broken teasers, links and sitemap gaps before deploy.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { articles } from '@/content/articles';
import { articlePath, formatUpdateDate, sortedUpdates, updates } from '@/data/updates';

const root = resolve(__dirname, '../..');
const publicDir = resolve(root, 'public');
const SITE = 'https://coach4improvement.co.uk';

// Routes a visitor can land on, from src/App.tsx (auth and booking pages are excluded on purpose).
const PUBLIC_PAGES = ['/', '/about', '/services', '/resources', '/contact', '/privacy-policy', '/terms-of-service'];

const sitemapUrls = () =>
  [...readFileSync(resolve(publicDir, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

const renderBody = (slug: string) => {
  const { Body } = articles[slug];
  return renderToStaticMarkup(
    <MemoryRouter>
      <Body />
    </MemoryRouter>
  );
};

describe('updates feed', () => {
  it('has a unique slug for every teaser', () => {
    const slugs = updates.map((u) => u.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('uses YYYY-MM-DD dates that are real calendar dates', () => {
    for (const { date } of updates) {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(new Date(date).getTime())).toBe(false);
    }
  });

  it('lists the newest update first', () => {
    const dates = sortedUpdates.map((u) => u.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('formats dates in UK style', () => {
    expect(formatUpdateDate('2026-11-27')).toBe('27 November 2026');
  });

  it('builds article paths under /resources', () => {
    expect(articlePath('my-post')).toBe('/resources/my-post');
  });
});

describe('articles', () => {
  it('has a full article registered for every teaser', () => {
    for (const { slug } of updates) {
      expect(articles[slug], `no article registered for "${slug}"`).toBeDefined();
    }
  });

  it.each(Object.keys(articles))('"%s" has a meta title and description', (slug) => {
    const { metaTitle, metaDescription } = articles[slug];
    expect(metaTitle.trim().length).toBeGreaterThan(0);
    expect(metaDescription.trim().length).toBeGreaterThan(50);
  });

  // DEF-09: Google cuts titles at about 60 characters and descriptions at about 160.
  it.fails('DEF-09: keeps meta titles within 60 and descriptions within 160 characters', () => {
    for (const { metaTitle, metaDescription } of Object.values(articles)) {
      expect(metaTitle.length).toBeLessThanOrEqual(60);
      expect(metaDescription.length).toBeLessThanOrEqual(160);
    }
  });

  it.each(Object.keys(articles))('"%s" only links to files that exist in public/', (slug) => {
    const hrefs = [...renderBody(slug).matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    const files = hrefs.filter((h) => h.startsWith('/') && /\.[a-z0-9]+$/i.test(h));
    for (const file of files) {
      expect(existsSync(resolve(publicDir, `.${file}`)), `${file} is linked but missing from public/`).toBe(true);
    }
  });
});

describe('sitemap.xml (deployed copy in public/)', () => {
  it('lists every published article', () => {
    const urls = sitemapUrls();
    for (const slug of Object.keys(articles)) {
      expect(urls).toContain(`${SITE}${articlePath(slug)}`);
    }
  });

  // DEF-07: /about and /resources are missing from the copy that ships.
  it.fails('DEF-07: lists every public page', () => {
    const urls = sitemapUrls();
    for (const page of PUBLIC_PAGES) {
      expect(urls).toContain(page === '/' ? `${SITE}/` : `${SITE}${page}`);
    }
  });
});

describe('robots.txt', () => {
  // DEF-08: robots.txt sits in the repo root, so Vite never copies it into the build.
  it.fails('DEF-08: ships with the site', () => {
    expect(existsSync(resolve(publicDir, 'robots.txt'))).toBe(true);
  });
});
