import { createFileRoute } from "@tanstack/react-router";
import { DepartmentHistory } from "@frontend/features/departments/DepartmentHistory";

export const Route = createFileRoute("/checking/history/$reportId")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Checking Report" }] }),
  component: () => {
    const { reportId } = Route.useParams();
    return <DepartmentHistory department="checking" reportId={reportId} />;
  },
});
