import { sortedUpdates } from "@/data/updates";
import { UpdateCard } from "./UpdateCard";

export function LatestUpdates() {
  const latest = sortedUpdates.slice(0, 3);
  if (!latest.length) return null;

  return (
    <section className="c4i-latest" aria-labelledby="latest-updates-heading">
      <div className="container mx-auto px-4">
        <h2 id="latest-updates-heading" className="c4i-latest-heading">
          Latest Updates
        </h2>
        <div className="c4i-card-grid">
          {latest.map((update) => (
            <UpdateCard key={update.slug} update={update} headingLevel="h3" />
          ))}
        </div>
      </div>
    </section>
  );
}
