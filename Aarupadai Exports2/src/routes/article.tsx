import { createFileRoute } from "@tanstack/react-router";
import { ArticlesPanel } from "./stitching/-articles-panel";

export const Route = createFileRoute("/article")({
  head: () => ({ meta: [{ title: "Articles | Aarupadai Exports" }] }),
  component: ArticlesPanel,
});
