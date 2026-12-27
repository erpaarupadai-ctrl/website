import { createFileRoute, Navigate } from "@tanstack/react-router";
import { ArticleCreatePage } from "@frontend/features/articles/ArticleCreatePage";
import { isArticleTableKey } from "@shared/articles";

export const Route = createFileRoute("/articles/create/$table")({
  head: () => ({ meta: [{ title: "Add rows | Aarupadai Exports" }] }),
  component: CreateArticleRows,
});

function CreateArticleRows() {
  const { table } = Route.useParams();
  return isArticleTableKey(table) ? <ArticleCreatePage table={table} /> : <Navigate to="/articles" replace />;
}
