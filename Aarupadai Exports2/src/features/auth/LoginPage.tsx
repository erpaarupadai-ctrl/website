import React, { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { KeyRound, Mail, Shield, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { defaultLandingPathForRoles, useAuth } from "@/lib/auth";
import { useErpStore } from "@/lib/store/erp-store";

export function LoginPage() {
  const {
    isAuthenticated,
    isPendingApproval,
    roles,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signInAsDemoUser,
  } = useAuth();
  const { state } = useErpStore();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      void navigate({
        to: isPendingApproval ? "/pending" : defaultLandingPathForRoles(roles),
        replace: true,
      });
    }
  }, [isAuthenticated, isPendingApproval, roles, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        mode === "signin"
          ? await signInWithEmail(email, password)
          : await signUpWithEmail(fullName, email, password);
      if (!res.ok) {
        setError(res.error ?? "Authentication failed");
        toast.error(res.error ?? "Authentication failed");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="app-backdrop min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-4 animate-page-in">
        <div className="glass-strong p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <BrandMark />
            <div>
              <h1 className="text-2xl font-medium text-white">Sign in to ERP Gatekeeper</h1>
              <p className="mt-1 text-xs text-white/65">
                Karur Job-Work, Receiving & Payment Control
              </p>
            </div>
          </div>

          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={() => void signInWithGoogle()}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1H12v3.2h5.35c-.25 1.5-1.7 4.4-5.35 4.4-3.22 0-5.85-2.67-5.85-5.95S8.78 6.8 12 6.8c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 4.25 14.54 3.3 12 3.3 7.03 3.3 3 7.33 3 12.3s4.03 9 9 9c5.2 0 8.65-3.65 8.65-8.8 0-.6-.06-1.05-.15-1.4Z"
              />
            </svg>
            Continue with Google
          </Button>
          <p className="text-[11px] text-center text-white/50 -mt-3">
            Google OAuth credentials placeholder — configure Google provider in Lovable Cloud Auth.
          </p>

          <div className="relative flex items-center justify-center">
            <div className="h-px w-full bg-white/12" />
            <span className="bg-[#101014] px-3 text-[11px] uppercase tracking-widest text-white/50">
              or email
            </span>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            {mode === "signup" && (
              <div className="space-y-1">
                <label className="text-xs text-white/75">Full Name</label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Karthik Sundaram"
                  required
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs text-white/75">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-white/45" />
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@aarupadaiexports.in"
                  className="pl-9"
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/75">Password</label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-white/45" />
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-9"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {error}
              </div>
            )}

            <Button type="submit" variant="secondary" className="w-full" disabled={submitting}>
              {mode === "signin" ? "Sign in with Email" : "Create Account"}
            </Button>

            <div className="text-center text-xs text-white/65">
              {mode === "signin" ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError(null);
                  }}
                  className="text-[#FF8A3D] hover:underline cursor-pointer"
                >
                  New staff member? Register for role approval
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError(null);
                  }}
                  className="text-[#FF8A3D] hover:underline cursor-pointer"
                >
                  Already have an account? Sign in
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Instant Role Switcher for Testing All 5 Roles */}
        <div className="glass p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-white/80">
              <Shield className="h-3.5 w-3.5 text-[#FF8A3D]" />
              Quick Role Access (Karur Demo Team)
            </span>
            <Badge variant="secondary">5 Roles</Badge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {state.users.map((u) => (
              <button
                key={u.id}
                type="button"
                disabled={!u.is_active}
                onClick={() => signInAsDemoUser(u.id)}
                className="flex flex-col items-start rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-left transition-colors hover:border-[#FF8A3D]/50 hover:bg-[#E65100]/15 cursor-pointer disabled:opacity-40"
              >
                <div className="flex items-center gap-1 text-xs font-medium text-white truncate w-full">
                  <UserCheck className="h-3 w-3 text-[#FF8A3D] shrink-0" />
                  <span className="truncate">{u.roles[0]?.toUpperCase() ?? "PENDING"}</span>
                </div>
                <span className="text-[11px] text-white/60 truncate w-full">{u.full_name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
