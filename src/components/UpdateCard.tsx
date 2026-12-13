import { Link } from "react-router-dom";
import { formatUpdateDate } from "@/data/updates";
import type { FeedItem } from "@/lib/siteUpdates";
import { withBrand } from "./BrandName";

/** One teaser card: an article from src/data/updates.ts or a post from the Updates space. */
export function UpdateCard({ item, headingLevel: Heading }: { item: FeedItem; headingLevel: "h2" | "h3" }) {
  const toTop = () => window.scrollTo({ top: 0 });

  return (
    <article className="c4i-card">
      {item.thumbnail && (
        <img className="c4i-card-image" src={item.thumbnail.src} alt={item.thumbnail.alt} loading="lazy" />
      )}
      <div className="c4i-card-body">
        <Heading className="c4i-card-title">{withBrand(item.title)}</Heading>
        <time className="c4i-date" dateTime={item.date}>
          {formatUpdateDate(item.date)}
        </time>
        <p className="c4i-excerpt">{withBrand(item.excerpt)}</p>
        <Link className="c4i-read-more" to={item.to} onClick={toTop}>
          Read more<span className="c4i-visually-hidden"> about {item.title}</span>
        </Link>
      </div>
    </article>
  );
}
