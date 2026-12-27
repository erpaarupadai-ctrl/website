import { createFileRoute } from "@tanstack/react-router";
import { ArticlesPanel } from "@frontend/features/articles/ArticlesPanel";

export const Route = createFileRoute("/articles/requirements")({
  head: () => ({ meta: [{ title: "Requirements | Aarupadai Exports" }] }),
  component: () => <ArticlesPanel table="requirements" />,
});
