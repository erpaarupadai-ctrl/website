import { createFileRoute } from "@tanstack/react-router";
import { Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/history")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | History" }] }),
  component: () => <Navigate to="/checking/history" replace />,
});
