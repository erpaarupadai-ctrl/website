import { createFileRoute } from "@tanstack/react-router";
import { CuttingJobOrderPage } from "@frontend/features/cutting/pages/CuttingJobOrderPage";

export const Route = createFileRoute("/cutting/create")({
  validateSearch: (search: Record<string, unknown>) => ({
    edit: typeof search["edit"] === "string" ? search["edit"] : "",
  }),
  head: () => ({ meta: [{ title: "Create Cutting Job | Aarupadai Exports" }] }),
  component: CuttingCreateRoute,
});

function CuttingCreateRoute() {
  const { edit } = Route.useSearch();
  return <CuttingJobOrderPage editJobNo={edit} />;
}
