import { createFileRoute } from "@tanstack/react-router";
import { StitchingWorkspace } from "@frontend/features/stitching/StitchingWorkspace";
import type { StitchingSection } from "@frontend/features/stitching/config";

export const Route = createFileRoute("/stitching/job-order")({
  validateSearch: (search: Record<string, unknown>) => ({
    piNumber: typeof search["piNumber"] === "string" ? search["piNumber"] : "",
    articleNumber: typeof search["articleNumber"] === "string" ? search["articleNumber"] : "",
    articleName: typeof search["articleName"] === "string" ? search["articleName"] : "",
    color: typeof search["color"] === "string" ? search["color"] : "",
    quantity: Number(search["quantity"]) || 0,
    maxQuantity: Number(search["maxQuantity"]) || 0,
    demo: search["demo"] === "1" || search["demo"] === true,
  }),
  head: () => ({ meta: [{ title: "Create Job Order | Stitching | Aarupadai Exports" }] }),
  component: StitchingJobOrderPage,
});

function StitchingJobOrderPage() {
  const navigate = Route.useNavigate();
  const prefill = Route.useSearch();
  return (
    <StitchingWorkspace
      section="job-order"
      jobOrder=""
      jobOrderPrefill={prefill.piNumber ? prefill : undefined}
      onNavigate={(next: StitchingSection) => {
        if (next === "overview") void navigate({ to: "/stitching", search: { section: "", jobOrder: "" } });
        else if (next === "pi-enquiry") void navigate({ to: "/stitching/pi-enquiry" });
        else if (next === "delivery") void navigate({ to: "/stitching/issued" });
        else if (next === "received") void navigate({ to: "/stitching/received", search: { jobOrder: "" } });
        else if (next === "voucher") void navigate({ to: "/stitching/voucher", search: { jobOrder: "" } });
        else if (next === "inventory") void navigate({ to: "/stitching/inventory" });
        else if (next === "report") void navigate({ to: "/stitching", search: { section: "report", jobOrder: "" } });
      }}
    />
  );
}
