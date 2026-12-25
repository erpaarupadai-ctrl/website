import { Navigate, createFileRoute } from "@tanstack/react-router";
import { StitchingWorkspace } from "@frontend/features/stitching/StitchingWorkspace";
import type { StitchingSection } from "@frontend/features/stitching/config";

export const Route = createFileRoute("/stitching/")({
  validateSearch: (search: Record<string, unknown>) => ({
    section:
      search["section"] === "job-order" ||
      search["section"] === "delivery" ||
      search["section"] === "issued" ||
      search["section"] === "received" ||
      search["section"] === "voucher" ||
      search["section"] === "report"
        ? (search["section"] as string)
        : "",
    jobOrder: typeof search["jobOrder"] === "string" ? search["jobOrder"] : "",
  }),
  head: () => ({ meta: [{ title: "Stitching | Aarupadai Exports" }] }),
  component: StitchingIndexPage,
});

function StitchingIndexPage() {
  const { section, jobOrder } = Route.useSearch();
  const navigate = Route.useNavigate();

  // Preserve backward compatibility with old ?section= URLs by redirecting to clean paths.
  if (section === "job-order") return <Navigate to="/stitching/job-order" replace />;
  if (section === "delivery" || section === "issued") {
    return <Navigate to="/stitching/issued" replace />;
  }
  if (section === "received") {
    return <Navigate to="/stitching/received" search={{ jobOrder }} replace />;
  }
  if (section === "voucher") {
    return <Navigate to="/stitching/voucher" search={{ jobOrder }} replace />;
  }

  return (
    <StitchingWorkspace
      section={section === "report" ? "report" : "overview"}
      jobOrder={jobOrder}
      onNavigate={(next: StitchingSection) => {
        if (next === "job-order") void navigate({ to: "/stitching/job-order" });
        else if (next === "delivery") void navigate({ to: "/stitching/issued" });
        else if (next === "pi-enquiry") void navigate({ to: "/stitching/pi-enquiry" });
        else if (next === "received") {
          void navigate({ to: "/stitching/received", search: { jobOrder: "" } });
        } else if (next === "voucher") {
          void navigate({ to: "/stitching/voucher", search: { jobOrder } });
        } else if (next === "inventory") void navigate({ to: "/stitching/inventory" });
        else if (next === "report") void navigate({ to: "/stitching", search: { section: "report", jobOrder: "" } });
        else void navigate({ to: "/stitching", search: { section: "", jobOrder: "" } });
      }}
    />
  );
}
