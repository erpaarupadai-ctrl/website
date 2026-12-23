import { Navigate, createFileRoute } from "@tanstack/react-router";

function StitchingPieceIssuedVoucherPage() {
  const { jobOrder } = Route.useSearch();
  return <Navigate to="/stitching" search={{ section: "voucher", jobOrder }} />;
}

export const Route = createFileRoute("/stitching/stitching")({
  validateSearch: (search: Record<string, unknown>) => ({
    jobOrder: typeof search["jobOrder"] === "string" ? search["jobOrder"] : "",
  }),
  head: () => ({ meta: [{ title: "Aarupadai Exports | Stitching Piece Issued Voucher" }] }),
  component: StitchingPieceIssuedVoucherPage,
});
