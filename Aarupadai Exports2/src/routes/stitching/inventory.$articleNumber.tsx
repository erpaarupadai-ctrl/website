import { createFileRoute } from "@tanstack/react-router";
import { StitchingInventoryDetail } from "@frontend/features/stitching/StitchingInventory";

export const Route = createFileRoute("/stitching/inventory/$articleNumber")({
  validateSearch: (search: Record<string, unknown>) => ({
    jobOrder: typeof search["jobOrder"] === "string" ? search["jobOrder"] : "",
  }),
  head: () => ({ meta: [{ title: "Article Inventory Details | Aarupadai Exports" }] }),
  component: StitchingInventoryDetailPage,
});

function StitchingInventoryDetailPage() {
  const { articleNumber } = Route.useParams();
  const { jobOrder } = Route.useSearch();
  return <StitchingInventoryDetail articleNumber={articleNumber} jobOrder={jobOrder} />;
}
