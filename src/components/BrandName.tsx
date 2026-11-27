import { Fragment, type ReactNode } from "react";

const BRAND_PATTERN = /(coach4improvement)/i;

/** The brand word with its "4" in brand red. Keeps whatever capitalisation it is given. */
export function BrandName({ name = "Coach4improvement" }: { name?: string }) {
  const [before, after] = name.split("4");
  return (
    <>
      {before}
      <span className="c4i-brand-four">4</span>
      {after}
    </>
  );
}

/** Styles every occurrence of the brand word inside a plain string (titles, excerpts). */
export function withBrand(text: string): ReactNode {
  return text
    .split(BRAND_PATTERN)
    .map((part, index) =>
      BRAND_PATTERN.test(part) ? <BrandName key={index} name={part} /> : <Fragment key={index}>{part}</Fragment>
    );
}
