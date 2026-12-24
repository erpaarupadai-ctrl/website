import { Navigate, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/article")({
  head: () => ({ meta: [{ title: "Articles | Aarupadai Exports" }] }),
  component: () => <Navigate to="/articles" replace />,
});
