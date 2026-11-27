// Teasers for the home page "Latest Updates" section and the Resources article list.
// See README.md ("Adding a new teaser") before editing.

export interface Update {
  /** Last part of the article URL: /resources/<slug> */
  slug: string;
  title: string;
  /** Publication date as YYYY-MM-DD */
  date: string;
  /** One or two lines of text */
  excerpt: string;
  /** Optional image. Put the file in /public and give its path from the site root. */
  thumbnail?: { src: string; alt: string };
}

export const updates: Update[] = [
  {
    slug: "winter-preparedness-nursing-homes-domiciliary-care",
    title: "Winter Preparedness for Nursing Homes & Domiciliary Care: Protecting Safety & Compliance",
    date: "2026-11-27",
    excerpt:
      "Staying compliant and keeping people safe requires proactive, stress-tested contingency plans across four priority areas.",
  },
];

/** All updates, newest first. */
export const sortedUpdates = [...updates].sort((a, b) => b.date.localeCompare(a.date));

export const articlePath = (slug: string) => `/resources/${slug}`;

export const formatUpdateDate = (date: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
