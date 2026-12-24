import { Navigate, createFileRoute } from "@tanstack/react-router";

function LegacyStitchingVoucherRedirect() {
  const { jobOrder } = Route.useSearch();
  return <Navigate to="/stitching/voucher" search={{ jobOrder }} replace />;
}

export const Route = createFileRoute("/stitching/stitching")({
  validateSearch: (search: Record<string, unknown>) => ({
    jobOrder: typeof search["jobOrder"] === "string" ? search["jobOrder"] : "",
  }),
  head: () => ({ meta: [{ title: "Piece Issued Voucher | Stitching | Aarupadai Exports" }] }),
  component: LegacyStitchingVoucherRedirect,
});
