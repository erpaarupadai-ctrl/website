import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { NotificationsPage } from "@/features/notifications/NotificationsPage";

export const Route = createFileRoute("/notifications")({
  head: () => ({ meta: [{ title: "Notifications | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="notifications" pageTitle="Notifications">
      <NotificationsPage />
    </ProtectedRoute>
  ),
});
