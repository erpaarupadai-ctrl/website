import { createFileRoute } from "@tanstack/react-router";
import { DepartmentHistory } from "@frontend/features/departments/DepartmentHistory";

export const Route = createFileRoute("/packing/history/$reportId")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Packing Report" }] }),
  component: () => {
    const { reportId } = Route.useParams();
    return <DepartmentHistory department="packing" reportId={reportId} />;
  },
});
