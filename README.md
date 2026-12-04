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

## Booking API (booking-api branch)

This branch can send sign-in and bookings to the .NET [Booking API](https://github.com/Pjekpo/booking-api) instead of Supabase. It only switches over when `VITE_BOOKING_API_URL` is set; without it the site behaves exactly like the live site.

1. Run the API locally (see its README): `docker compose up -d`, then `dotnet run --project src/BookingApi.Api --launch-profile http`.
2. Copy `.env.example` to `.env` and set `VITE_BOOKING_API_URL=http://localhost:5080`.
3. `npm install` and `npm run dev`, then open http://localhost:5173/booking.

What changes when it is on:

- `src/lib/bookingApi.ts` is a typed client for the API (JWT kept in local storage).
- `src/auth/AuthProvider.tsx` signs up, signs in and signs out through `/api/auth`, so the existing sign-in modal and header keep working.
- `/booking` renders `src/pages/ApiBookingPage.tsx`: services come from `/api/services`, free times from `/api/availability` (a T-SQL stored procedure), and bookings go to `/api/bookings`. A slot someone else has just taken returns a clear "no longer available" message and the calendar refreshes.
- The Formspree email is not sent in this mode, so testing never emails the coach.
