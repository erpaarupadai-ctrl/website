import { createFileRoute } from "@tanstack/react-router";
import { ClipboardCheck } from "lucide-react";
import { StandaloneDepartmentPanel } from "@frontend/components/layout/StandaloneDepartmentPanel";

function CheckingJobOrdersPage() {
  return (
    <StandaloneDepartmentPanel
      title="Checking job orders"
      sectionLabel="Checking sheet"
      iframeTitle="Aarupadai Exports Checking Job Orders"
      src="/aarupadai/index.html?mode=checking"
      icon={ClipboardCheck}
    />
  );
}

export const Route = createFileRoute("/checking-job-orders")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Checking Job Orders" }] }),
  component: CheckingJobOrdersPage,
});
