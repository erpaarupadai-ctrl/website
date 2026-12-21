import { Navigate, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/stitching/job-order")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Stitching Job Order" }] }),
  component: () => <Navigate to="/stitching/" search={{ section: "job-order", jobOrder: "" }} />,
});
