import { sortedUpdates } from "@/data/updates";
import { UpdateCard } from "./UpdateCard";

/** Public list of articles shown at the top of the Resources page. */
export function ResourceArticleList() {
  if (!sortedUpdates.length) return null;

  return (
    <div className="c4i-resource-list">
      <h1 className="c4i-resource-list-heading">Resources</h1>
      <div className="c4i-card-grid">
        {sortedUpdates.map((update) => (
          <UpdateCard key={update.slug} update={update} headingLevel="h2" />
        ))}
      </div>
    </div>
  );
}
