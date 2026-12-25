import { createFileRoute } from "@tanstack/react-router";
import { ViewJobsPage } from "@frontend/features/cutting/pages/ViewJobsPage";

export const Route = createFileRoute("/cutting/jobs")({
  validateSearch: (search: Record<string, unknown>) => ({
    jobOrder: typeof search["jobOrder"] === "string" ? search["jobOrder"] : "",
  }),
  head: () => ({ meta: [{ title: "View Cutting Jobs | Aarupadai Exports" }] }),
  component: CuttingJobsRoute,
});

function CuttingJobsRoute() {
  const { jobOrder } = Route.useSearch();
  return <ViewJobsPage requestedJobNo={jobOrder} />;
}
