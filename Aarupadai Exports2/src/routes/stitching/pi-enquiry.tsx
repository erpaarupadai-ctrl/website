import { createFileRoute } from "@tanstack/react-router";
import { StitchingWorkspace } from "@frontend/features/stitching/StitchingWorkspace";
import type { StitchingSection } from "@frontend/features/stitching/config";

export const Route = createFileRoute("/stitching/pi-enquiry")({
  head: () => ({ meta: [{ title: "PI Enquiry | Stitching | Aarupadai Exports" }] }),
  component: StitchingPiEnquiryPage,
});

function StitchingPiEnquiryPage() {
  const navigate = Route.useNavigate();
  return (
    <StitchingWorkspace
      section="pi-enquiry"
      jobOrder=""
      onNavigate={(next: StitchingSection) => {
        if (next === "overview") void navigate({ to: "/stitching", search: { section: "", jobOrder: "" } });
        else if (next === "job-order") void navigate({ to: "/stitching/job-order" });
        else if (next === "delivery") void navigate({ to: "/stitching/issued" });
        else if (next === "received") void navigate({ to: "/stitching/received", search: { jobOrder: "" } });
        else if (next === "voucher") void navigate({ to: "/stitching/voucher", search: { jobOrder: "" } });
        else if (next === "inventory") void navigate({ to: "/stitching/inventory" });
        else if (next === "report") void navigate({ to: "/stitching", search: { section: "report", jobOrder: "" } });
      }}
    />
  );
}
