import { createFileRoute } from "@tanstack/react-router";

function StitchingPieceIssuedVoucherPage() {
  const { jobOrder } = Route.useSearch();
  const src = `/aarupadai/stitching-piece-issued-voucher.html${jobOrder ? `?jobOrder=${encodeURIComponent(jobOrder)}` : ""}`;

  return (
    <main className="h-screen min-h-screen w-full overflow-hidden">
      <iframe
        title="Aarupadai Exports Stitching Piece Issued Voucher"
        src={src}
        className="block h-screen min-h-screen w-full border-0"
      />
    </main>
  );
}

export const Route = createFileRoute("/stitching/stitching")({
  validateSearch: (search: Record<string, unknown>) => ({
    jobOrder: typeof search.jobOrder === "string" ? search.jobOrder : "",
  }),
  head: () => ({ meta: [{ title: "Aarupadai Exports | Stitching Piece Issued Voucher" }] }),
  component: StitchingPieceIssuedVoucherPage,
});
