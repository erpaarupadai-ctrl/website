import { createFileRoute } from "@tanstack/react-router";
import { ArticleDetailPage } from "@frontend/features/articles/ArticleDetailPage";

export const Route = createFileRoute("/articles/view/$articleNumber")({
  head: () => ({ meta: [{ title: "Article details | Aarupadai Exports" }] }),
  component: () => {
    const { articleNumber } = Route.useParams();
    return <ArticleDetailPage articleNumber={articleNumber} />;
  },
});
