import { Navigate, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Checking" }] }),
  component: () => <Navigate to="/checking" />,
});
