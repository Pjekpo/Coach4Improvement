import { Link } from "react-router-dom";
import { articlePath } from "@/data/updates";

export function FeaturedResource() {
  return (
    <section className="c4i-featured" aria-labelledby="featured-resource-heading">
      <div className="container mx-auto px-4">
        <div className="c4i-featured-box">
          <h2 id="featured-resource-heading" className="c4i-featured-heading">
            Winter Preparedness: Safe Discharges &amp; CQC Compliance
          </h2>
          <p className="c4i-featured-text">
            Drawing on frontline experience as a former hospital discharge social worker and CQC inspector, we’ve
            published a practical winter readiness guide for nursing homes and domiciliary care providers—covering D2A
            pathways, pre-transfer equipment and infection checks, and protecting your{" "}
            <em>Safe systems, pathways and transitions</em> rating.
          </p>
          <Link
            className="c4i-button"
            to={articlePath("winter-preparedness-nursing-homes-domiciliary-care")}
            onClick={() => window.scrollTo({ top: 0 })}
          >
            <span>
              Read the Full Guide &amp; Download Our Free Discharge Checklist <span aria-hidden="true">→</span>
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
