import React, { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type AppRouteKey, defaultLandingPathForRoles, useAuth } from "@/lib/auth";
import { AppShell } from "./AppShell";

export function ProtectedRoute({
  routeKey,
  pageTitle,
  children,
}: {
  routeKey: AppRouteKey;
  pageTitle?: string;
  children: React.ReactNode;
}) {
  const { isAuthenticated, isPendingApproval, isLoading, canAccessRoute, roles } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      void navigate({ to: "/login", replace: true });
    } else if (isPendingApproval) {
      void navigate({ to: "/pending", replace: true });
    }
  }, [isLoading, isAuthenticated, isPendingApproval, navigate]);

  if (isLoading) {
    return (
      <div className="app-backdrop flex min-h-screen items-center justify-center p-6">
        <div className="glass p-6 text-sm text-white/75">Loading Aarupadai Export...</div>
      </div>
    );
  }

  if (!isAuthenticated || isPendingApproval) {
    return null;
  }

  if (!canAccessRoute(routeKey)) {
    return (
      <AppShell pageTitle="Access Restricted">
        <div className="glass-danger mx-auto max-w-lg p-8 text-center mt-8">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-300" />
          <h2 className="mt-4 text-xl font-medium text-white">Access Denied</h2>
          <p className="mt-2 text-sm text-white/75">
            Your current role ({roles.join(", ")}) does not have permission to open this module.
          </p>
          <Button
            className="mt-6"
            onClick={() => void navigate({ to: defaultLandingPathForRoles(roles) })}
          >
            Go to Your Workspace
          </Button>
        </div>
      </AppShell>
    );
  }

  return <AppShell {...(pageTitle !== undefined ? { pageTitle } : {})}>{children}</AppShell>;
}
