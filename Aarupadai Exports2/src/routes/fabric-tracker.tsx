import React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { LazyRoute } from "@/components/common/LazyRouteWrapper";

const FabricTrackerPage = React.lazy(() =>
  import("@/features/fabric-tracker/FabricTrackerPage").then((m) => ({
    default: m.FabricTrackerPage,
  })),
);

export const Route = createFileRoute("/fabric-tracker")({
  head: () => ({ meta: [{ title: "Fabric Tracker | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="fabric_tracker" pageTitle="Fabric Tracker">
      <LazyRoute>
        <FabricTrackerPage />
      </LazyRoute>
    </ProtectedRoute>
  ),
});
