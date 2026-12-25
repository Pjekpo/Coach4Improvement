# Defect log

Defects found while building the Project C test layer (4 December 2026). Each one is reproduced by an automated test that asserts the correct behaviour and is marked as an expected failure, so CI stays green and the test flags itself the moment the defect is fixed. Every defect is logged as a Bug in the Jira project [QA](https://praiseekpo2.atlassian.net/jira/software/projects/QA/boards/34). `jira-defects.csv` holds the same data as a Jira import file.

| ID | Jira | Product | Area | Severity | Priority | Status | Summary |
|---|---|---|---|---|---|---|---|
| DEF-01 | [QA-1](https://praiseekpo2.atlassian.net/browse/QA-1) | Coach4Improvement | Booking | High | High | Closed | Bookings made during British Summer Time are saved against the previous day |
| DEF-02 | [QA-2](https://praiseekpo2.atlassian.net/browse/QA-2) | Coach4Improvement | Booking | High | High | Closed | Double-clicking Book consultation sends two bookings |
| DEF-03 | [QA-3](https://praiseekpo2.atlassian.net/browse/QA-3) | Coach4Improvement | Booking | Medium | High | Closed | Time slots that have already passed can still be booked for today |
| DEF-04 | [QA-4](https://praiseekpo2.atlassian.net/browse/QA-4) | Coach4Improvement | Booking | Medium | Medium | Closed | Booking form accepts blank or meaningless contact details |
| DEF-05 | [QA-5](https://praiseekpo2.atlassian.net/browse/QA-5) | Coach4Improvement | Sign up | Medium | Medium | Open | A successful sign-up shows an error when email confirmation is on |
| DEF-06 | [QA-6](https://praiseekpo2.atlassian.net/browse/QA-6) | Coach4Improvement | Accessibility | Low | Medium | Open | Mobile menu button has no accessible name |
| DEF-07 | [QA-7](https://praiseekpo2.atlassian.net/browse/QA-7) | Coach4Improvement | SEO | Low | Medium | Fixed | Deployed sitemap.xml is missing the About and Resources pages |
| DEF-08 | [QA-8](https://praiseekpo2.atlassian.net/browse/QA-8) | Coach4Improvement | SEO | Low | Medium | Fixed | robots.txt is not deployed |
| DEF-09 | [QA-9](https://praiseekpo2.atlassian.net/browse/QA-9) | Coach4Improvement | SEO | Low | Low | Open | Winter preparedness article meta title and description are too long for search results |
| DEF-10 | [QA-10](https://praiseekpo2.atlassian.net/browse/QA-10) | Coach4Improvement | Accessibility | Low | Low | Open | Sign up / Log in switch is marked as a tab list but has no tabs |
| DEF-11 | [QA-11](https://praiseekpo2.atlassian.net/browse/QA-11) | Coach4Improvement | Booking | Medium | High | Closed | Fully booked days are never greyed out in the calendar |
| DEF-12 | [QA-12](https://praiseekpo2.atlassian.net/browse/QA-12) | Coach4Improvement | Repository | Low | Low | Open | Build output is committed to the repository |
| DEF-13 | [QA-13](https://praiseekpo2.atlassian.net/browse/QA-13) | Lead Generation Tool | API | Medium | High | Open | Malformed JSON returns an HTML error page with a stack trace and server paths |
| DEF-14 | [QA-14](https://praiseekpo2.atlassian.net/browse/QA-14) | Lead Generation Tool | API | Medium | High | Open | Rate limit can be bypassed by changing the X-Forwarded-For header |
| DEF-15 | [QA-15](https://praiseekpo2.atlassian.net/browse/QA-15) | Lead Generation Tool | API | Low | Low | Open | leadCount accepts true and treats it as 1 |
| DEF-16 | [QA-16](https://praiseekpo2.atlassian.net/browse/QA-16) | Vinted Listing Assistant | API | Low | Medium | Fixed | Upload response reveals absolute file paths on the server |
| DEF-17 | [QA-17](https://praiseekpo2.atlassian.net/browse/QA-17) | Vinted Listing Assistant | API | Low | Low | Open | Unknown Host header gets a plain-text error instead of JSON |

Severity is impact on the user or business. Priority is how soon to fix it.

## DEF-01: Bookings made during British Summer Time are saved against the previous day

**Product:** Coach4Improvement (Booking)  
**Severity:** High  **Priority:** High  **Status:** Closed (booking page removed 25 December 2026)  **Jira:** [QA-1](https://praiseekpo2.atlassian.net/browse/QA-1)  
**Environment:** Chrome, Europe/London time zone, any date from late March to late October

**Steps to reproduce**

1. Sign in as a verified user
2. Open /booking
3. Pick 15 June 2027 and 10:00
4. Fill in the details and click Book consultation

**Expected:** The booking is stored for 15 June 2027.

**Actual:** The insert sends date 2027-06-14T23:00:00.000Z. dateKey() and buildBookingPayload() use toISOString(), which converts local midnight in BST to 23:00 UTC the day before. Anyone reading the bookings table by date sees 14 June, while the Formspree email to the coach says 15 Jun.

**Suggested fix:** Build the key from local date parts (for example date-fns format(date, 'yyyy-MM-dd')) and store that plain date string instead of toISOString().

**Automated check:** Vitest: src/lib/booking.test.ts (DEF-01). Playwright: booking.spec.ts > Known defects > DEF-01.

## DEF-02: Double-clicking Book consultation sends two bookings

**Product:** Coach4Improvement (Booking)  
**Severity:** High  **Priority:** High  **Status:** Closed (booking page removed 25 December 2026)  **Jira:** [QA-2](https://praiseekpo2.atlassian.net/browse/QA-2)  
**Environment:** Chrome, any network speed (easier to hit on slow mobile data)

**Steps to reproduce**

1. Sign in, pick a date and slot, fill in the form
2. Double-click Book consultation

**Expected:** One booking request is sent and the button is disabled while it is in progress.

**Actual:** Two identical inserts are sent to the bookings table. With a unique index the customer sees "Booking confirmed!" and "That time slot was just booked" at the same time; without one, a duplicate booking is saved.

**Suggested fix:** Add a submitting state (as AuthModal already has) and disable the button until the request finishes.

**Automated check:** Playwright: booking.spec.ts > Known defects > DEF-02 (2 inserts recorded).

## DEF-03: Time slots that have already passed can still be booked for today

**Product:** Coach4Improvement (Booking)  
**Severity:** Medium  **Priority:** High  **Status:** Closed (booking page removed 25 December 2026)  **Jira:** [QA-3](https://praiseekpo2.atlassian.net/browse/QA-3)  
**Environment:** Chrome, Europe/London

**Steps to reproduce**

1. At 15:30 on any day, sign in and open /booking
2. Pick today's date

**Expected:** 09:00 to 15:00 are disabled because they are in the past.

**Actual:** Every slot from 09:00 is enabled. Only the date is checked against today, not the time.

**Suggested fix:** When the chosen date is today, filter out slots whose start time is earlier than now.

**Automated check:** Playwright: booking.spec.ts > Known defects > DEF-03.

## DEF-04: Booking form accepts blank or meaningless contact details

**Product:** Coach4Improvement (Booking)  
**Severity:** Medium  **Priority:** Medium  **Status:** Closed (booking page removed 25 December 2026)  **Jira:** [QA-4](https://praiseekpo2.atlassian.net/browse/QA-4)  
**Environment:** Any browser

**Steps to reproduce**

1. Sign in and open /booking
2. Enter three spaces as the name and "call me" as the phone number
3. Complete the rest and submit

**Expected:** The form asks for a real name and a valid phone number.

**Actual:** The booking is saved. z.string().min(1) counts spaces, and the phone field has no format check, so the coach can receive a booking she cannot follow up.

**Suggested fix:** Use z.string().trim().min(1) for text fields and a UK phone number pattern for phone.

**Automated check:** Vitest: src/lib/booking.test.ts (DEF-04, two tests).

## DEF-05: A successful sign-up shows an error when email confirmation is on

**Product:** Coach4Improvement (Sign up)  
**Severity:** Medium  **Priority:** Medium  **Status:** Open  **Jira:** [QA-5](https://praiseekpo2.atlassian.net/browse/QA-5)  
**Environment:** Supabase "Confirm email" on (the booking page requires a confirmed email)

**Steps to reproduce**

1. Click Sign Up in the header
2. Fill in a new name, email and matching passwords
3. Click Sign Up

**Expected:** A success message such as "Account created. Check your inbox to confirm your email."

**Actual:** The account is created, then the automatic log-in fails with "Email not confirmed", so a red "Confirm your email" error toast appears and the modal stays open. Users think sign-up failed.

**Suggested fix:** Only call signInWithEmail when signUp returns a session; otherwise show a success toast and close.

**Automated check:** Playwright: auth.spec.ts > Sign up > DEF-05.

## DEF-06: Mobile menu button has no accessible name

**Product:** Coach4Improvement (Accessibility)  
**Severity:** Low  **Priority:** Medium  **Status:** Open  **Jira:** [QA-6](https://praiseekpo2.atlassian.net/browse/QA-6)  
**Environment:** Viewport under 1024 px wide, any screen reader

**Steps to reproduce**

1. Open the site on a phone
2. Move a screen reader to the menu button

**Expected:** The button is announced as "Open menu" (WCAG 2.2, 4.1.2 Name, Role, Value).

**Actual:** The button only contains an icon, so it is announced as "button" with no name.

**Suggested fix:** Add aria-label ("Open menu" / "Close menu") and aria-expanded to the button in Header.tsx.

**Automated check:** Playwright: auth.spec.ts > Accessibility > on a phone > DEF-06.

## DEF-07: Deployed sitemap.xml is missing the About and Resources pages

**Product:** Coach4Improvement (SEO)  
**Severity:** Low  **Priority:** Medium  **Status:** Fixed (25 December 2026)  **Jira:** [QA-7](https://praiseekpo2.atlassian.net/browse/QA-7)  
**Environment:** https://coach4improvement.co.uk/sitemap.xml (built from public/sitemap.xml)

**Steps to reproduce**

1. Open public/sitemap.xml
2. Compare it with the routes in src/App.tsx

**Expected:** Every public page is listed.

**Actual:** /about and /resources are missing. A second sitemap.xml in the repo root has /about but is never deployed and is out of sync.

**Suggested fix:** Add both URLs to public/sitemap.xml and delete the root copy.

**Automated check:** Vitest: tests/unit/content.test.tsx (DEF-07).

## DEF-08: robots.txt is not deployed

**Product:** Coach4Improvement (SEO)  
**Severity:** Low  **Priority:** Medium  **Status:** Fixed (25 December 2026)  **Jira:** [QA-8](https://praiseekpo2.atlassian.net/browse/QA-8)  
**Environment:** https://coach4improvement.co.uk/robots.txt

**Steps to reproduce**

1. Run npm run build
2. Look for robots.txt in build/
3. Request /robots.txt on the live site

**Expected:** robots.txt is served and points crawlers at the sitemap.

**Actual:** robots.txt sits in the repo root, and Vite only copies public/, so it is not in the build. Fetching the live URL on 4 Dec 2026 returned a client error.

**Suggested fix:** Move robots.txt into public/.

**Automated check:** Vitest: tests/unit/content.test.tsx (DEF-08).

## DEF-09: Winter preparedness article meta title and description are too long for search results

**Product:** Coach4Improvement (SEO)  
**Severity:** Low  **Priority:** Low  **Status:** Open  **Jira:** [QA-9](https://praiseekpo2.atlassian.net/browse/QA-9)  
**Environment:** /resources/winter-preparedness-nursing-homes-domiciliary-care

**Steps to reproduce**

1. Open src/content/articles/winter-preparedness.tsx
2. Count the metaTitle and metaDescription

**Expected:** Title up to about 60 characters and description up to about 160, so Google shows them in full.

**Actual:** The title is 88 characters and the description is 331, so both are cut off in results.

**Suggested fix:** Write a shorter title and a one-sentence summary for the description.

**Automated check:** Vitest: tests/unit/content.test.tsx (DEF-09).

## DEF-10: Sign up / Log in switch is marked as a tab list but has no tabs

**Product:** Coach4Improvement (Accessibility)  
**Severity:** Low  **Priority:** Low  **Status:** Open  **Jira:** [QA-10](https://praiseekpo2.atlassian.net/browse/QA-10)  
**Environment:** Any screen reader

**Steps to reproduce**

1. Open the Sign Up modal
2. Inspect the Sign up / Log in switch

**Expected:** The two options are role="tab" with aria-selected, inside role="tablist".

**Actual:** role="tablist" contains plain buttons, so screen readers announce an empty tab list (axe rule aria-required-children).

**Suggested fix:** Add role="tab" and aria-selected to both buttons, or remove role="tablist".

**Automated check:** Playwright: auth.spec.ts > Accessibility > DEF-10.

## DEF-11: Fully booked days are never greyed out in the calendar

**Product:** Coach4Improvement (Booking)  
**Severity:** Medium  **Priority:** High  **Status:** Closed (booking page removed 25 December 2026)  **Jira:** [QA-11](https://praiseekpo2.atlassian.net/browse/QA-11)  
**Environment:** Any browser

**Steps to reproduce**

1. Book all nine slots on one day (or block the day with an empty time slot)
2. Sign in as another user and open /booking

**Expected:** The fully booked day is disabled in the calendar.

**Actual:** The day can still be picked; only after picking it do all slots show as booked. The page passes disabled={{ before, dates }}, but react-day-picker v8 has no "dates" matcher, so that key is ignored and only past days are disabled.

**Suggested fix:** Pass disabled={[{ before: new Date() }, ...fullyBookedDates]} so each date is its own matcher.

**Automated check:** Playwright: booking.spec.ts > Known defects > DEF-11.

## DEF-12: Build output is committed to the repository

**Product:** Coach4Improvement (Repository)  
**Severity:** Low  **Priority:** Low  **Status:** Open  **Jira:** [QA-12](https://praiseekpo2.atlassian.net/browse/QA-12)  
**Environment:** GitHub repo Pjekpo/Coach4Improvement

**Steps to reproduce**

1. Run git ls-files build .vite

**Expected:** Only source files are tracked; CI builds the site on every deploy.

**Actual:** build/ (an old bundle with hashed assets) and .vite/ are tracked. They go stale on every change and make diffs noisy.

**Suggested fix:** git rm -r --cached build .vite and add both to .gitignore.

**Automated check:** Found in code review (no automated test).

## DEF-13: Malformed JSON returns an HTML error page with a stack trace and server paths

**Product:** Lead Generation Tool (API)  
**Severity:** Medium  **Priority:** High  **Status:** Open  **Jira:** [QA-13](https://praiseekpo2.atlassian.net/browse/QA-13)  
**Environment:** POST /api/leads, NODE_ENV not set to production

**Steps to reproduce**

1. POST /api/leads with Content-Type: application/json and body {"leadCount": 5, "location": 

**Expected:** 400 with a JSON body such as {"error": "Request body must be valid JSON."}

**Actual:** 400 with an HTML page showing the SyntaxError stack trace, including absolute paths into node_modules on the server (OWASP A05 Security Misconfiguration).

**Suggested fix:** Add an Express error handler that returns JSON for body-parser errors, and set NODE_ENV=production.

**Automated check:** Newman: Known defects > DEF-13 (npm run test:api:defects).

## DEF-14: Rate limit can be bypassed by changing the X-Forwarded-For header

**Product:** Lead Generation Tool (API)  
**Severity:** Medium  **Priority:** High  **Status:** Open  **Jira:** [QA-14](https://praiseekpo2.atlassian.net/browse/QA-14)  
**Environment:** POST /api/leads

**Steps to reproduce**

1. Send requests until the API returns 429
2. Send the same request with a new X-Forwarded-For value

**Expected:** Still 429, because it is the same client.

**Actual:** The request goes through. extractClientIp() trusts X-Forwarded-For from any caller, so every fake IP gets a fresh allowance and paid Apify runs can be triggered without limit.

**Suggested fix:** app.set('trust proxy', 1) for Render's single proxy and key the limiter on req.ip.

**Automated check:** Newman: Known defects > DEF-14.

## DEF-15: leadCount accepts true and treats it as 1

**Product:** Lead Generation Tool (API)  
**Severity:** Low  **Priority:** Low  **Status:** Open  **Jira:** [QA-15](https://praiseekpo2.atlassian.net/browse/QA-15)  
**Environment:** POST /api/leads

**Steps to reproduce**

1. POST {"leadCount": true, "serviceNeed": "care homes", "location": "Preston"}

**Expected:** 400: leadCount must be an integer between 1 and 500.

**Actual:** Number(true) is 1, so validation passes and a scrape would start.

**Suggested fix:** Check typeof value is number (or a numeric string) before converting.

**Automated check:** Newman: Known defects > DEF-15.

## DEF-16: Upload response reveals absolute file paths on the server

**Product:** Vinted Listing Assistant (API)  
**Severity:** Low  **Priority:** Medium  **Status:** Fixed  **Jira:** [QA-16](https://praiseekpo2.atlassian.net/browse/QA-16)  
**Environment:** POST /upload

**Steps to reproduce**

1. Upload a valid PNG to /upload

**Expected:** The response returns stored file names or IDs.

**Actual:** It returns full server paths such as /tmp/.../media/black-puffer_jacket-2e17fe1e4149.png, which exposes the server's folder layout.

**Suggested fix:** Return path.name (or a media ID) instead of str(path).

**Automated check:** Newman: Upload > Upload response gives file names, not server paths (DEF-16, fixed).

**Resolution:** Fixed on main by the AWS deployment work (Vinted PR #2): /upload now returns stored file names. Confirmed on 8 December 2026 when main was merged into the test branch; the check moved from Known defects into the Upload regression folder.

## DEF-17: Unknown Host header gets a plain-text error instead of JSON

**Product:** Vinted Listing Assistant (API)  
**Severity:** Low  **Priority:** Low  **Status:** Open  **Jira:** [QA-17](https://praiseekpo2.atlassian.net/browse/QA-17)  
**Environment:** Any endpoint

**Steps to reproduce**

1. GET /health with the header Host: evil.example.com

**Expected:** 400 with a JSON body and the usual security headers, like every other error.

**Actual:** 400 with plain text "Invalid host header" and none of the security headers, because TrustedHostMiddleware answers before the app's own error handling.

**Suggested fix:** Handle disallowed hosts inside security_middleware and reply with _json_error(400, ...).

**Automated check:** Newman: Known defects > DEF-17.
