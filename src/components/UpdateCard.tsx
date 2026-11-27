import { Link } from "react-router-dom";
import { articlePath, formatUpdateDate, type Update } from "@/data/updates";
import { withBrand } from "./BrandName";

export function UpdateCard({ update, headingLevel: Heading }: { update: Update; headingLevel: "h2" | "h3" }) {
  const path = articlePath(update.slug);
  const toTop = () => window.scrollTo({ top: 0 });

  return (
    <article className="c4i-card">
      {update.thumbnail && (
        <img className="c4i-card-image" src={update.thumbnail.src} alt={update.thumbnail.alt} loading="lazy" />
      )}
      <div className="c4i-card-body">
        <Heading className="c4i-card-title">{withBrand(update.title)}</Heading>
        <time className="c4i-date" dateTime={update.date}>
          {formatUpdateDate(update.date)}
        </time>
        <p className="c4i-excerpt">{withBrand(update.excerpt)}</p>
        <Link className="c4i-read-more" to={path} onClick={toTop}>
          Read more<span className="c4i-visually-hidden"> about {update.title}</span>
        </Link>
      </div>
    </article>
  );
}
