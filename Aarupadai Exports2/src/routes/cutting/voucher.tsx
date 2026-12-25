import { createFileRoute } from "@tanstack/react-router";
import { CuttingIssuedVoucherPage } from "@frontend/features/cutting/pages/CuttingIssuedVoucherPage";

export const Route = createFileRoute("/cutting/voucher")({
  validateSearch: (search: Record<string, unknown>) => ({
    jobOrder: typeof search["jobOrder"] === "string" ? search["jobOrder"] : "",
  }),
  head: () => ({ meta: [{ title: "Cutting Issued Voucher | Aarupadai Exports" }] }),
  component: CuttingVoucherRoute,
});

function CuttingVoucherRoute() {
  const { jobOrder } = Route.useSearch();
  return <CuttingIssuedVoucherPage requestedJobNo={jobOrder} />;
}
