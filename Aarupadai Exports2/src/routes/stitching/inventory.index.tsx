import { createFileRoute } from "@tanstack/react-router";
import { StitchingWorkspace } from "@frontend/features/stitching/StitchingWorkspace";
import type { StitchingSection } from "@frontend/features/stitching/config";

export const Route = createFileRoute("/stitching/inventory/")({
  head: () => ({ meta: [{ title: "Stitching Inventory | Aarupadai Exports" }] }),
  component: StitchingInventoryPage,
});

function StitchingInventoryPage() {
  const navigate = Route.useNavigate();
  return (
    <StitchingWorkspace
      section="inventory"
      jobOrder=""
      onNavigate={(next: StitchingSection) => {
        if (next === "overview") void navigate({ to: "/stitching", search: { section: "", jobOrder: "" } });
        else if (next === "pi-enquiry") void navigate({ to: "/stitching/pi-enquiry" });
        else if (next === "job-order") void navigate({ to: "/stitching/job-order" });
        else if (next === "delivery") void navigate({ to: "/stitching/issued" });
        else if (next === "received") void navigate({ to: "/stitching/received", search: { jobOrder: "" } });
        else if (next === "voucher") void navigate({ to: "/stitching/voucher", search: { jobOrder: "" } });
        else if (next === "report") void navigate({ to: "/stitching", search: { section: "report", jobOrder: "" } });
      }}
    />
  );
}
