import { Navigate, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/stitching/job-order-issue-status")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Stitching Delivery" }] }),
  component: () => <Navigate to="/stitching/" search={{ section: "delivery", jobOrder: "" }} />,
});
