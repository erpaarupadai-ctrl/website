import { createFileRoute } from "@tanstack/react-router";
import { ClipboardCheck } from "lucide-react";
import { StandaloneDepartmentPanel } from "@frontend/components/layout/StandaloneDepartmentPanel";

function CheckingPage() {
  return (
    <StandaloneDepartmentPanel
      title="Checking"
      sectionLabel="Checking sheet"
      iframeTitle="Aarupadai Exports Checking Sheets"
      src="/aarupadai/index.html?mode=checking"
      icon={ClipboardCheck}
    />
  );
}

export const Route = createFileRoute("/checking")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Checking Sheets" }] }),
  component: CheckingPage,
});
