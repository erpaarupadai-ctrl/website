import { createFileRoute } from "@tanstack/react-router";

function StitchingJobOrderIssueStatusPage() {
  return (
    <main className="h-screen min-h-screen w-full overflow-hidden">
      <iframe
        title="Aarupadai Exports Stitching Job Order Issue Status"
        src="/aarupadai/stitching-job-order-issue-status.html"
        className="block h-screen min-h-screen w-full border-0"
      />
    </main>
  );
}

export const Route = createFileRoute("/stitching/job-order-issue-status")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Job Order Issue Status" }] }),
  component: StitchingJobOrderIssueStatusPage,
});
