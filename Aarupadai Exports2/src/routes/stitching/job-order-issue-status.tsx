import { Navigate, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/stitching/job-order-issue-status")({
  head: () => ({ meta: [{ title: "Stitching Issued | Aarupadai Exports" }] }),
  component: () => <Navigate to="/stitching/issued" replace />,
});
