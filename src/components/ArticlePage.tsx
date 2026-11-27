import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Navigate, useParams } from "react-router-dom";
import { articles } from "@/content/articles";
import { articlePath, formatUpdateDate, updates } from "@/data/updates";
import { withBrand } from "./BrandName";

export function ArticlePage() {
  const { slug = "" } = useParams();
  const update = updates.find((item) => item.slug === slug);
  const article = update && articles[update.slug];

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [slug]);

  if (!update || !article) return <Navigate to="/resources" replace />;

  const url = `https://coach4improvement.co.uk${articlePath(update.slug)}`;

  return (
    <article className="c4i-article">
      <Helmet>
        <title>{article.metaTitle}</title>
        <meta name="description" content={article.metaDescription} />
        <link rel="canonical" href={url} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={article.metaTitle} />
        <meta property="og:description" content={article.metaDescription} />
        <meta property="og:url" content={url} />
        <meta property="article:published_time" content={update.date} />
      </Helmet>
      <header>
        <h1>{withBrand(update.title)}</h1>
        <time className="c4i-date" dateTime={update.date}>
          {formatUpdateDate(update.date)}
        </time>
      </header>
      <article.Body />
    </article>
  );
}
