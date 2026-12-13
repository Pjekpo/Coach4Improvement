import { Link } from "react-router-dom";
import { sortedUpdates } from "@/data/updates";
import { useUpdates } from "@/features/updates/UpdatesProvider";
import { UPDATES_PATH, buildFeed, publishedPosts } from "@/lib/siteUpdates";
import { UpdateCard } from "./UpdateCard";

/** Home page: the 3 newest items across articles and posts from the Updates space. */
export function LatestUpdates() {
  const { posts } = useUpdates();
  const latest = buildFeed(sortedUpdates, posts).slice(0, 3);
  if (!latest.length) return null;

  const hasPosts = publishedPosts(posts).length > 0;

  return (
    <section className="c4i-latest" aria-labelledby="latest-updates-heading">
      <div className="container mx-auto px-4">
        <h2 id="latest-updates-heading" className="c4i-latest-heading">
          Latest Updates
        </h2>
        <div className="c4i-card-grid">
          {latest.map((item) => (
            <UpdateCard key={item.key} item={item} headingLevel="h3" />
          ))}
        </div>
        {hasPosts && (
          <p className="c4i-latest-more">
            <Link className="c4i-read-more" to={UPDATES_PATH} onClick={() => window.scrollTo({ top: 0 })}>
              View all updates
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}
