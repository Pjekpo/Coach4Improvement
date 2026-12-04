Contact me for any info


## Adding a new teaser

The home page "Latest Updates" section shows the 3 newest items in `src/data/updates.ts`. The Resources page lists all of them. No layout code needs to change.

1. Write the full post. Copy `src/content/articles/winter-preparedness.tsx` to a new file in the same folder, then change the text, meta title, meta description and export name.
2. Register it in `src/content/articles/index.ts` under its slug, for example `"my-new-post"`.
3. Add an entry to the `updates` list in `src/data/updates.ts`:

```ts
{
  slug: "my-new-post",          // must match step 2
  title: "My new post",
  date: "2027-01-15",           // YYYY-MM-DD, newest shows first
  excerpt: "One or two lines.",
  thumbnail: { src: "/images/my-new-post.jpg", alt: "Describe the image" }, // optional; file goes in public/images/
},
```

4. Add the new URL to `public/sitemap.xml`.

A teaser without a registered post sends "Read more" back to the Resources page.

To style the brand name with a red "4", use `<BrandName />` from `src/components/BrandName.tsx` in article text. Titles and excerpts are styled automatically.

## Checklist PDF

Save the file as `public/resources/hospital_discharge_checklist.pdf`.

## Testing

Every push to `main` runs lint, unit tests and end-to-end tests before the site is built and deployed (see `.github/workflows/pages.yml`). Pull requests run the tests only.

```bash
npm run lint        # ESLint
npm test            # Vitest unit and content checks
npm run test:e2e    # Playwright: login and booking in a real browser, Supabase and Formspree mocked
```

Run `npx playwright install chromium` once before the first E2E run. The test plan is in [docs/TEST-PLAN.md](docs/TEST-PLAN.md) and the defects found are in [docs/DEFECTS.md](docs/DEFECTS.md). Tests named `DEF-xx` describe the correct behaviour for a known defect and are expected to fail until it is fixed.
