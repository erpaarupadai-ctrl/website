import { createFileRoute } from "@tanstack/react-router";
import { ArticlesPanel } from "@frontend/features/articles/ArticlesPanel";

export const Route = createFileRoute("/articles")({
  head: () => ({ meta: [{ title: "Articles | Aarupadai Exports" }] }),
  component: () => <ArticlesPanel table="articles" />,
});
