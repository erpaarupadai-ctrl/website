import { createFileRoute } from "@tanstack/react-router";
import { ArticlesPanel } from "@frontend/features/articles/ArticlesPanel";

export const Route = createFileRoute("/articles/stock")({
  head: () => ({ meta: [{ title: "Stocks | Aarupadai Exports" }] }),
  component: () => <ArticlesPanel table="stock" />,
});
