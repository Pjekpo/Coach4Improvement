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

4. Add the new URL to `public/sitemap.xml`. The build creates a page for every URL in that file.

A teaser without a registered post sends "Read more" back to the Resources page.

To style the brand name with a red "4", use `<BrandName />` from `src/components/BrandName.tsx` in article text. Titles and excerpts are styled automatically.

## How pages are built for Google

`npm run build` runs `vite build`, then `scripts/prerender.mjs`. The script writes a real HTML file for every URL in `public/sitemap.xml`, with that page's own title, description and text. Without it, GitHub Pages answers 404 for every page except the home page and Google cannot index them.

When you add a public page, add its route in `src/App.tsx` and its URL in `public/sitemap.xml`. The page needs an `<h1>` and a canonical link, or the build stops with a message.

## Updates space

The `/updates` page holds short posts that are written on the site itself, with no code change. Approved accounts sign in, open **Updates** in the menu and use the "Post an update" box. They can also edit and delete posts there.

- A post has a title and text. A blank line starts a new paragraph and web links become clickable.
- Unticking "Show on the website" saves a draft that only approved accounts can see.
- The newest posts also appear in the home page "Latest Updates" section, next to the article teasers.
- Visitors see the Updates link in the menu once the first post is live.

Who may post is decided by the database, not by the page. The `update_editors` table in Supabase lists the approved accounts, and row level security refuses changes from everyone else. To give or remove access, run one of these in the Supabase SQL editor:

```sql
-- Give access (the person must already have an account on the site)
insert into public.update_editors (user_id, note)
select id, 'Their name' from auth.users where lower(email) = 'person@example.com';

-- Remove access
delete from public.update_editors
where user_id = (select id from auth.users where lower(email) = 'person@example.com');
```

The tables and rules are in [docs/updates-space.sql](docs/updates-space.sql).

## Checklist PDF

Save the file as `public/resources/hospital_discharge_checklist.pdf`.

## Testing

Every push to `main` runs lint, unit tests and end-to-end tests before the site is built and deployed (see `.github/workflows/pages.yml`). Pull requests run the tests only.

```bash
npm run lint        # ESLint
npm test            # Vitest unit and content checks
npm run test:e2e    # Playwright: login, consultation buttons and the Updates space in a real browser, Supabase mocked
```

Run `npx playwright install chromium` once before the first E2E run. The test plan is in [docs/TEST-PLAN.md](docs/TEST-PLAN.md) and the defects found are in [docs/DEFECTS.md](docs/DEFECTS.md). Tests named `DEF-xx` describe the correct behaviour for a known defect and are expected to fail until it is fixed.
