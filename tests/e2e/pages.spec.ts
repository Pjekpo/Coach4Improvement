import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// What a search engine receives before any JavaScript runs.
const paths = [...readFileSync('public/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (match) => new URL(match[1]).pathname
);

test.describe('Pages for search engines', () => {
  for (const path of paths) {
    test(`${path} is a real page with its own text`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      const html = await response.text();
      expect(html).toContain(`rel="canonical" href="https://coach4improvement.co.uk${path}"`);
      expect(html).toMatch(/<h1[\s>]/);
      expect(html.match(/<title/g)).toHaveLength(1);
    });
  }

  test('every page has a different title', async ({ request }) => {
    const titles = await Promise.all(
      paths.map(async (path) => (await (await request.get(path)).text()).match(/<title[^>]*>([^<]+)</)?.[1])
    );
    expect(new Set(titles).size).toBe(paths.length);
  });
});
