import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { MasterDataPage } from "@/features/master-data/MasterDataPage";

export const Route = createFileRoute("/vendors")({
  head: () => ({ meta: [{ title: "Vendors & Master Data | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="vendors" pageTitle="Vendors & Master Data">
      <MasterDataPage defaultTab="vendors" />
    </ProtectedRoute>
  ),
});
