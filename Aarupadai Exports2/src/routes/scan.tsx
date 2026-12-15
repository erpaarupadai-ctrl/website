import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { QrScannerPage } from "@/features/bills/QrScannerPage";

export const Route = createFileRoute("/scan")({
  head: () => ({ meta: [{ title: "Scan QR Sticker | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="scan" pageTitle="Scan QR Sticker">
      <QrScannerPage />
    </ProtectedRoute>
  ),
});
