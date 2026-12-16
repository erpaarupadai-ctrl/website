import { createFileRoute } from "@tanstack/react-router";

function StitchingJobOrderPage() {
  return (
    <main className="h-screen min-h-screen w-full overflow-hidden">
      <iframe
        title="Aarupadai Exports Stitching Job Order"
        src="/aarupadai/stitching-job-order.html"
        className="block h-screen min-h-screen w-full border-0"
      />
    </main>
  );
}

export const Route = createFileRoute("/stitching/job-order")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Stitching Job Order" }] }),
  component: StitchingJobOrderPage,
});
