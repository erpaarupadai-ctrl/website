import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { getSupabaseClient, isCloudConfigured } from "./cloud/supabase-client";
import { useErpStore } from "./store/erp-store";
import type { AppRole, UserProfile } from "./types";

const SESSION_USER_KEY = "ae_erp_session_user_id_v1";

export type AppRouteKey =
  | "dashboard"
  | "purchase_orders"
  | "stitching"
  | "receive"
  | "bills"
  | "fabric_tracker"
  | "qc"
  | "payments"
  | "vendors"
  | "reports"
  | "admin"
  | "notifications"
  | "scan";

export const ROUTE_ROLE_MATRIX: Record<AppRouteKey, AppRole[]> = {
  dashboard: ["owner", "admin", "store", "qc", "accounts"],
  purchase_orders: ["owner", "admin", "store"],
  stitching: ["owner", "admin", "store"],
  receive: ["owner", "admin", "store"],
  bills: ["owner", "admin", "store", "qc", "accounts"],
  fabric_tracker: ["owner", "admin", "store", "qc", "accounts"],
  qc: ["owner", "qc"],
  payments: ["owner", "accounts"],
  vendors: ["owner", "admin"],
  reports: ["owner", "admin", "accounts"],
  admin: ["owner", "admin"],
  notifications: ["owner", "admin", "store", "qc", "accounts"],
  scan: ["owner", "admin", "store", "qc"],
};

export function canRolesAccessRoute(roles: AppRole[], route: AppRouteKey): boolean {
  const allowed = ROUTE_ROLE_MATRIX[route];
  return roles.some((r) => allowed.includes(r));
}

export function defaultLandingPathForRoles(roles: AppRole[]): string {
  if (roles.length === 0) return "/pending";
  if (roles.includes("store") && !roles.includes("owner") && !roles.includes("admin")) {
    return "/receive";
  }
  if (roles.includes("qc") && !roles.includes("owner")) {
    return "/qc";
  }
  return "/dashboard";
}

interface AuthContextValue {
  user: UserProfile | null;
  roles: AppRole[];
  isAuthenticated: boolean;
  isPendingApproval: boolean;
  isLoading: boolean;
  hasRole: (role: AppRole | AppRole[]) => boolean;
  canAccessRoute: (route: AppRouteKey) => boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmail: (
    fullName: string,
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  signInAsDemoUser: (userId: string) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { state, isHydrated, registerNewUser, recordLoginEvent } = useErpStore();
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SESSION_USER_KEY);
      if (stored) setSessionUserId(stored);
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }, []);

  const currentUser = useMemo(() => {
    if (!sessionUserId) return null;
    return state.users.find((u) => u.id === sessionUserId) ?? null;
  }, [sessionUserId, state.users]);

  // Immediately sign out deactivated users
  useEffect(() => {
    if (!isHydrated) return;
    if (currentUser && !currentUser.is_active) {
      setSessionUserId(null);
      try {
        window.localStorage.removeItem(SESSION_USER_KEY);
      } catch {
        // ignore
      }
      toast.error("Your account has been deactivated by an Admin/Owner. You have been signed out.");
    }
  }, [currentUser, isHydrated]);

  const setSession = useCallback((userId: string | null) => {
    setSessionUserId(userId);
    try {
      if (userId) {
        window.localStorage.setItem(SESSION_USER_KEY, userId);
      } else {
        window.localStorage.removeItem(SESSION_USER_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const client = getSupabaseClient();
    const googlePlaceholderConfigured = Boolean(
      import.meta.env["VITE_GOOGLE_CLIENT_ID"] &&
        !String(import.meta.env["VITE_GOOGLE_CLIENT_ID"]).includes("PLACEHOLDER"),
    );

    if (client && isCloudConfigured && googlePlaceholderConfigured) {
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/dashboard" },
      });
      if (error) {
        toast.error(error.message);
      }
      return;
    }

    toast.info(
      "Google OAuth credentials are using a placeholder. Configure Google Provider in Lovable Cloud Auth Settings — or use the Demo Role / Email sign-in below.",
    );
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || password.length < 4) {
        return { ok: false, error: "Enter your email and password (min 4 characters)." };
      }

      const client = getSupabaseClient();
      if (client && isCloudConfigured) {
        const { error } = await client.auth.signInWithPassword({ email: normalized, password });
        if (error) return { ok: false, error: error.message };
      }

      const found = state.users.find((u) => u.email.toLowerCase() === normalized);
      if (!found) {
        return { ok: false, error: "Account not found. Use Sign Up or select a demo account." };
      }
      if (!found.is_active) {
        return { ok: false, error: "This account is deactivated. Contact your Owner or Admin." };
      }
      setSession(found.id);
      recordLoginEvent(found);
      toast.success(`Welcome back, ${found.full_name}`);
      return { ok: true };
    },
    [state.users, setSession, recordLoginEvent],
  );

  const signUpWithEmail = useCallback(
    async (fullName: string, email: string, password: string) => {
      const normalized = email.trim().toLowerCase();
      if (!fullName.trim() || !normalized || password.length < 6) {
        return { ok: false, error: "Name, valid email, and password (min 6 chars) are required." };
      }
      const existing = state.users.find((u) => u.email.toLowerCase() === normalized);
      if (existing) {
        return { ok: false, error: "An account with this email already exists. Please sign in." };
      }
      const user = registerNewUser(fullName, normalized);
      setSession(user.id);
      recordLoginEvent(user);
      toast.success(
        user.roles.includes("owner")
          ? "Account created! You are the first user and have been assigned Owner."
          : "Account created! Waiting for Owner/Admin role approval.",
      );
      return { ok: true };
    },
    [state.users, registerNewUser, setSession, recordLoginEvent],
  );

  const signInAsDemoUser = useCallback(
    (userId: string) => {
      const found = state.users.find((u) => u.id === userId);
      if (!found) {
        toast.error("Demo user not found");
        return;
      }
      if (!found.is_active) {
        toast.error("This user is deactivated.");
        return;
      }
      setSession(found.id);
      recordLoginEvent(found);
      toast.success(`Signed in as ${found.full_name} (${found.roles.join(", ") || "Pending"})`);
    },
    [state.users, setSession, recordLoginEvent],
  );

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    if (client && isCloudConfigured) {
      await client.auth.signOut();
    }
    setSession(null);
    toast.success("Signed out");
  }, [setSession]);

  const roles = currentUser?.roles ?? [];

  const hasRole = useCallback(
    (role: AppRole | AppRole[]) => {
      if (!currentUser || !currentUser.is_active) return false;
      const list = Array.isArray(role) ? role : [role];
      return list.some((r) => currentUser.roles.includes(r));
    },
    [currentUser],
  );

  const canAccessRoute = useCallback(
    (route: AppRouteKey) => {
      if (!currentUser || !currentUser.is_active || currentUser.roles.length === 0) return false;
      return canRolesAccessRoute(currentUser.roles, route);
    },
    [currentUser],
  );

  return (
    <AuthContext.Provider
      value={{
        user: currentUser,
        roles,
        isAuthenticated: Boolean(currentUser && currentUser.is_active),
        isPendingApproval: Boolean(currentUser && currentUser.is_active && currentUser.roles.length === 0),
        isLoading: isLoading || !isHydrated,
        hasRole,
        canAccessRoute,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        signInAsDemoUser,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}

export function RoleGate({
  roles,
  fallback = null,
  children,
}: {
  roles: AppRole[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { hasRole } = useAuth();
  if (!hasRole(roles)) return <>{fallback}</>;
  return <>{children}</>;
}
