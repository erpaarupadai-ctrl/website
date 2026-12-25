import { createFileRoute } from "@tanstack/react-router";
import { StitchingWorkspace } from "@frontend/features/stitching/StitchingWorkspace";
import type { StitchingSection } from "@frontend/features/stitching/config";

export const Route = createFileRoute("/stitching/received")({
  validateSearch: (search: Record<string, unknown>) => ({
    jobOrder: typeof search["jobOrder"] === "string" ? search["jobOrder"] : "",
  }),
  head: () => ({ meta: [{ title: "Stitching Received | Aarupadai Exports" }] }),
  component: StitchingReceivedPage,
});

function StitchingReceivedPage() {
  const { jobOrder } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <StitchingWorkspace
      section="received"
      jobOrder={jobOrder}
      onNavigate={(next: StitchingSection) => {
        if (next === "overview") void navigate({ to: "/stitching", search: { section: "", jobOrder: "" } });
        else if (next === "job-order") void navigate({ to: "/stitching/job-order" });
        else if (next === "pi-enquiry") void navigate({ to: "/stitching/pi-enquiry" });
        else if (next === "delivery") void navigate({ to: "/stitching/issued" });
        else if (next === "voucher") void navigate({ to: "/stitching/voucher", search: { jobOrder } });
        else if (next === "inventory") void navigate({ to: "/stitching/inventory" });
        else if (next === "report") void navigate({ to: "/stitching", search: { section: "report", jobOrder: "" } });
      }}
    />
  );
}
