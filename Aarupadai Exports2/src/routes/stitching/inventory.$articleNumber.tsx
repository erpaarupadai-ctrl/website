import { createFileRoute } from "@tanstack/react-router";
import { StitchingInventoryDetail } from "@frontend/features/stitching/StitchingInventory";

export const Route = createFileRoute("/stitching/inventory/$articleNumber")({
  head: () => ({ meta: [{ title: "Article Inventory Details | Aarupadai Exports" }] }),
  component: StitchingInventoryDetailPage,
});

function StitchingInventoryDetailPage() {
  const { articleNumber } = Route.useParams();
  return <StitchingInventoryDetail articleNumber={articleNumber} />;
}
