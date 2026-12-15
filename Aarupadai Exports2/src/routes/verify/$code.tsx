import { createFileRoute } from "@tanstack/react-router";
import { VerifyBillCodePage } from "@/features/bills/VerifyBillCodePage";

export const Route = createFileRoute("/verify/$code")({
  head: () => ({ meta: [{ title: "Verify Sticker | Aarupadai Export" }] }),
  component: function VerifyRoute() {
    const { code } = Route.useParams();
    return <VerifyBillCodePage code={code} />;
  },
});
