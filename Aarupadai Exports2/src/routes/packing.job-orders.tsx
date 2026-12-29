import { createFileRoute } from "@tanstack/react-router";
import { PackageCheck } from "lucide-react";
import { StandaloneDepartmentPanel } from "@frontend/components/layout/StandaloneDepartmentPanel";

function PackingJobOrdersPage() {
  return (
    <StandaloneDepartmentPanel
      title="Packing job orders"
      sectionLabel="Packing sheet"
      iframeTitle="Aarupadai Exports Packing Job Orders"
      src="/aarupadai/index.html?mode=packing"
      icon={PackageCheck}
    />
  );
}

export const Route = createFileRoute("/packing/job-orders")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Packing Job Orders" }] }),
  component: PackingJobOrdersPage,
});
