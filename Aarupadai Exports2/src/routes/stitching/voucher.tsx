import { createFileRoute } from "@tanstack/react-router";
import { StitchingWorkspace } from "@frontend/features/stitching/StitchingWorkspace";
import type { StitchingSection } from "@frontend/features/stitching/config";

export const Route = createFileRoute("/stitching/voucher")({
  validateSearch: (search: Record<string, unknown>) => ({
    jobOrder: typeof search["jobOrder"] === "string" ? search["jobOrder"] : "",
  }),
  head: () => ({ meta: [{ title: "Piece Issued Voucher | Stitching | Aarupadai Exports" }] }),
  component: StitchingVoucherPage,
});

function StitchingVoucherPage() {
  const { jobOrder } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <StitchingWorkspace
      section="voucher"
      jobOrder={jobOrder}
      onNavigate={(next: StitchingSection) => {
        if (next === "overview") void navigate({ to: "/stitching", search: { section: "", jobOrder: "" } });
        else if (next === "pi-enquiry") void navigate({ to: "/stitching/pi-enquiry" });
        else if (next === "job-order") void navigate({ to: "/stitching/job-order" });
        else if (next === "delivery") void navigate({ to: "/stitching/issued" });
        else if (next === "received") void navigate({ to: "/stitching/received", search: { jobOrder: "" } });
        else if (next === "inventory") void navigate({ to: "/stitching/inventory" });
        else if (next === "report") void navigate({ to: "/stitching", search: { section: "report", jobOrder: "" } });
      }}
    />
  );
}
