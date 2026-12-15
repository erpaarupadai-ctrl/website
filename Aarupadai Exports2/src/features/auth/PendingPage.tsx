import React, { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Clock, LogOut } from "lucide-react";
import { BrandMark } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { defaultLandingPathForRoles, useAuth } from "@/lib/auth";

export function PendingPage() {
  const { user, roles, isAuthenticated, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      void navigate({ to: "/login", replace: true });
    } else if (roles.length > 0) {
      void navigate({ to: defaultLandingPathForRoles(roles), replace: true });
    }
  }, [isAuthenticated, roles, navigate]);

  return (
    <div className="app-backdrop min-h-screen flex items-center justify-center p-4">
      <div className="glass-strong max-w-md w-full p-8 text-center space-y-5 animate-page-in">
        <div className="flex justify-center">
          <BrandMark />
        </div>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E65100]/20 border border-[#FF8A3D]/40 text-[#FF8A3D]">
          <Clock className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-medium text-white">Waiting for Role Approval</h1>
          <p className="text-sm text-white/70">
            Signed in as <span className="text-white font-medium">{user?.email}</span>. New
            accounts start with no permissions. Ask the Owner or Admin to assign your role in{" "}
            <span className="text-[#FF8A3D]">Admin → Users</span>.
          </p>
        </div>
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => {
            void signOut();
            void navigate({ to: "/login" });
          }}
        >
          <LogOut className="h-4 w-4" />
          Sign Out & Switch Account
        </Button>
      </div>
    </div>
  );
}
