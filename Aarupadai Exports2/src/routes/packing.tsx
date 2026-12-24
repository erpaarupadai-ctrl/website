import { createFileRoute } from "@tanstack/react-router";
import { PackageCheck } from "lucide-react";
import { StandaloneDepartmentPanel } from "@frontend/components/layout/StandaloneDepartmentPanel";

function PackingPage() {
  return (
    <StandaloneDepartmentPanel
      title="Packing"
      sectionLabel="Packing sheet"
      iframeTitle="Aarupadai Exports Packing"
      src="/aarupadai/index.html?mode=packing"
      icon={PackageCheck}
    />
  );
}

export const Route = createFileRoute("/packing")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Packing" }] }),
  component: PackingPage,
});
