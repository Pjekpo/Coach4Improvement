# Test plan: Project C test layer

**Author:** Praise Ekpo · **Date:** 4 December 2026 (updated 8 December 2026) · **Status:** Active

## 1. Purpose

Add an automated test layer to three live projects so that every change is checked before it ships, and record the defects found along the way.

| Product | Stack | What is tested |
|---|---|---|
| Coach4Improvement website (this repo) | React, TypeScript, Vite, Supabase, Formspree | Login, sign-up, consultation buttons, the Updates space, content and SEO |
| [Lead Generation Tool](https://github.com/Pjekpo/lead-generation-tool) | Node.js, Express, Apify | REST API (`/api/*`) |
| [Vinted Listing Assistant](https://github.com/Pjekpo/Vinted-Listing-assistant) | Python, FastAPI, OpenAI | REST API (`/health`, `/upload`, `/generate-description`) |

## 2. Scope

**In scope**

- Coach4Improvement: log in, log out, sign up, consultation buttons that open the contact form, content integrity (articles, sitemap, robots.txt), basic accessibility of the header and auth modal.
- Lead Generation Tool: health, sources, input validation for lead searches, saved results and CSV export, rate limiting.
- Vinted Listing Assistant: health and UI, description generation (upload and URL), SSRF guards, upload validation, token auth for remote callers, rate limiting, security headers.

**Out of scope**

- The real Supabase project, Apify actors and the OpenAI API. They are paid or hold client data, so tests use mocks or the built-in fallbacks instead.
- Load and performance testing beyond simple response-time checks.
- Cross-browser runs (Chromium only for now) and visual regression.

## 3. Approach

| Level | Tool | Where | What it covers |
|---|---|---|---|
| Static analysis | ESLint (typescript-eslint, react-hooks) | `npm run lint` | Unused code, hook mistakes, unsafe patterns |
| Unit | Vitest | `src/**/*.test.ts`, `tests/unit/` | Auth helpers, Updates helpers, content and SEO integrity |
| End to end | Playwright (TypeScript) | `tests/e2e/` | Real browser against a production build; Supabase mocked with `page.route` |
| API | Postman collections run by Newman | `postman/` in each API repo | Status codes, response bodies, headers, validation, auth, rate limits |
| Unit (existing) | pytest | Vinted repo `tests/` | Service and security functions |

Test design techniques used: equivalence partitioning and boundary values (`leadCount` 0, 1, 500, 501, decimals, text), negative testing (missing fields, wrong types, malformed JSON, wrong tokens), state-based testing (signed out, unverified, verified), and time-based tests with a fixed clock and the Europe/London time zone (GMT and BST).

## 4. Environments and test data

- **Coach4Improvement:** Playwright builds the site with a fake Supabase URL (`http://127.0.0.1:54321`) and serves it with `vite preview`. `tests/e2e/support/backend-mock.ts` stands in for Supabase auth and the Updates space, and records every request so tests can check exactly what the site sent. The browser clock is fixed per test so dates never drift.
- **Lead Generation Tool:** `postman/run-api-tests.js` starts throwaway servers with `APIFY_TOKEN` blank, so no paid scrape can start. A fixture (`postman/fixtures/last-run-results.json`) seeds saved results with four leads that cover each filtering rule.
- **Vinted Listing Assistant:** `postman/run_api_tests.py` starts throwaway servers with `OPENAI_API_KEY` blank (the app then returns its safe stub text), a temporary media folder and a test API token. Remote-access tests call the server on the machine's network address so token checks apply.

No real customer data is used anywhere.

## 5. Entry and exit criteria

**Entry:** code builds; dependencies install with `npm ci` / `pip install`.

**Exit (merge and deploy gate):**

- Lint has no errors.
- Every unit, E2E and API test passes.
- Every known-defect test still fails as expected (if one starts passing, the defect is fixed and the test must be turned into a normal test).
- New High severity defects are fixed or accepted by the site owner before release.

## 6. CI gates

| Repo | Workflow | Gate |
|---|---|---|
| Coach4Improvement | `.github/workflows/pages.yml` | `test` job (lint, Vitest, Playwright) must pass before `build` and `deploy` run. Pull requests run tests only. |
| Lead Generation Tool | `.github/workflows/ci.yml` | Newman suite on every push and pull request. `render.yaml` uses `autoDeployTrigger: checksPass`, so Render only deploys after it passes. |
| Vinted Listing Assistant | `.github/workflows/ci.yml`, `.github/workflows/deploy.yml` | pytest, then the Newman suite, on every push and pull request. The AWS deploy job needs both to pass. |

Each run uploads JUnit XML and the Playwright HTML report as build artifacts.

## 7. Defect management

Defects are logged as Bugs in the Jira project [QA](https://praiseekpo2.atlassian.net/jira/software/projects/QA/boards/34) (Kanban board), one issue per defect (QA-1 to QA-17 match DEF-01 to DEF-17), labelled by product, area and severity. A defect moves to Done only when its automated check passes in CI. Full write-ups, with Jira links, are in [`DEFECTS.md`](DEFECTS.md); [`jira-defects.csv`](jira-defects.csv) holds the same data as a Jira import file.

| Severity | Meaning |
|---|---|
| High | Wrong data saved, or a core journey (contact, login) breaks or misleads the user |
| Medium | A feature works incorrectly but there is a workaround, or a security weakness with limited impact |
| Low | Cosmetic, SEO, accessibility or hygiene issue that does not block a user |

**Known-defect convention:** every logged defect has a test that asserts the correct behaviour and is marked `it.fails` (Vitest), `test.fail` (Playwright), or sits in the Newman "Known defects" folder. The test name starts with the defect ID, so a fix shows up as a test that "unexpectedly passed".

## 8. Coverage at a glance

| Suite | Tests | Of which known defects |
|---|---|---|
| Coach4Improvement Vitest | 38 | 1 |
| Coach4Improvement Playwright | 38 | 3 |
| Lead Generation Tool Newman (CI) | 24 requests, 101 assertions | 3 requests in the defects folder |
| Vinted Listing Assistant Newman (CI) | 27 requests, 88 assertions | 1 request in the defects folder |

17 defects were found: 2 High, 6 Medium, 9 Low. 9 are open. DEF-07 and DEF-08 were fixed on 25 December 2026. DEF-01 to DEF-04 and DEF-11 were closed on 25 December 2026, when the unused booking page was removed. DEF-16 was fixed on 4 December 2026 by the Vinted AWS work and confirmed on 8 December, when its check moved into the regression suite. See [`DEFECTS.md`](DEFECTS.md).

## 9. Risks

- Mocks can drift from the real Supabase API. Mitigation: mocks follow the shapes supabase-js expects; a smoke test against a Supabase test project could be added later.
- Some checks depend on time zone. Mitigation: Vitest and Playwright both run in Europe/London with a fixed clock.

## 10. How to run locally

```bash
npm ci
npm run lint
npm test                      # Vitest
npx playwright install chromium
npm run test:e2e              # Playwright, then: npx playwright show-report
```

API suites: `npm run test:api` in the Lead Generation Tool repo, `python postman/run_api_tests.py` in the Vinted repo (add `--defects` / `test:api:defects` to check the known-defect folders).
