import React from "react";
import { useNavigate } from "@tanstack/react-router";
import { Bell, CheckCheck } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { formatDateTimeIST } from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";

export function NotificationsPage() {
  const { user, roles } = useAuth();
  const { state, markNotificationRead, markAllNotificationsRead } = useErpStore();
  const navigate = useNavigate();

  const items = state.notifications.filter((n) => {
    if (n.user_id === user?.id) return true;
    if (n.user_id === "all_owners" && roles.includes("owner")) return true;
    if (n.user_id === "all_admins" && (roles.includes("admin") || roles.includes("owner")))
      return true;
    if (n.user_id === "all_qc" && (roles.includes("qc") || roles.includes("owner"))) return true;
    if (n.user_id === "all_accounts" && (roles.includes("accounts") || roles.includes("owner")))
      return true;
    return false;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Alert Center"
        title="Notifications"
        subtitle="Real-time alerts for PO approvals, denied bills, override decisions, QC results, and aging fabric."
        actions={
          <Button variant="secondary" onClick={markAllNotificationsRead}>
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </Button>
        }
      />

      {items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="Everything is up to date." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card
              key={n.id}
              className={!n.read_at ? "glass-orange" : ""}
            >
              <CardContent className="py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-white">{n.title}</div>
                  <div className="text-xs text-white/75">{n.body}</div>
                  <div className="mt-1 text-[11px] text-white/50">
                    {formatDateTimeIST(n.created_at)}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    markNotificationRead(n.id);
                    void navigate({ to: n.link });
                  }}
                >
                  Open
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
