import React from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Camera, Lock, QrCode, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BrandMark } from "@/components/layout/AppShell";
import { useAuth, defaultLandingPathForRoles } from "@/lib/auth";

export function LandingPage() {
  const { isAuthenticated, isPendingApproval, roles } = useAuth();

  return (
    <div className="app-backdrop min-h-screen flex flex-col justify-between p-4 sm:p-8">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between">
        <BrandMark />
        <div className="flex items-center gap-2">
          <Link to="/scan">
            <Button variant="outline" size="sm">
              <QrCode className="h-4 w-4 text-[#FF8A3D]" />
              Verify Sticker
            </Button>
          </Link>
          <Link
            to={
              isAuthenticated
                ? isPendingApproval
                  ? "/pending"
                  : defaultLandingPathForRoles(roles)
                : "/login"
            }
          >
            <Button size="sm">
              {isAuthenticated ? "Open Workspace" : "Sign In"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </header>

      <main className="animate-page-in mx-auto my-12 w-full max-w-5xl">
        <div className="glass p-7 sm:p-12 relative overflow-hidden">
          <div className="max-w-2xl space-y-6">
            <Badge>Karur, Tamil Nadu • Textile Job-Work ERP</Badge>
            <h1 className="text-4xl sm:text-6xl font-medium tracking-tight leading-[1.02] text-white">
              Zero-Typing AI Gatekeeper for{" "}
              <span className="text-[#FF8A3D]">Aarupadai Export</span>
            </h1>
            <p className="text-base sm:text-lg text-white/75 leading-relaxed">
              Photograph incoming yarn, weaving, dyeing, and printing challans. AI extracts every
              line item, audits against owner-approved Purchase Orders, tracks every meter across
              vendors, and locks payments until transit, acceptance, and QC all clear.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to={
                  isAuthenticated
                    ? isPendingApproval
                      ? "/pending"
                      : defaultLandingPathForRoles(roles)
                    : "/login"
                }
              >
                <Button size="lg">
                  {isAuthenticated ? "Enter ERP Workspace" : "Continue to Login"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/design">
                <Button variant="secondary" size="lg">
                  Preview Design System
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-orange p-4">
              <Camera className="h-5 w-5 text-[#FF8A3D]" />
              <div className="mt-3 text-sm font-medium text-white">Camera-First Receiving</div>
              <p className="mt-1 text-xs text-white/70">
                Up to 6 photos per bill. English & Tamil handwritten extraction.
              </p>
            </div>
            <div className="glass p-4">
              <ShieldCheck className="h-5 w-5 text-[#86EFAC]" />
              <div className="mt-3 text-sm font-medium text-white">Strict Deny-Only Gate</div>
              <p className="mt-1 text-xs text-white/70">
                Blocks PO, math, tolerance, or transit mismatches automatically.
              </p>
            </div>
            <div className="glass p-4">
              <Lock className="h-5 w-5 text-[#FF8A3D]" />
              <div className="mt-3 text-sm font-medium text-white">3-Stage Payment Lock</div>
              <p className="mt-1 text-xs text-white/70">
                Vendor payouts stay locked until Transit, Acceptance & QC pass.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-6xl text-center text-xs text-white/50">
        Aarupadai Export • Karur Textile Procurement & Verification System (IST / Asia/Kolkata)
      </footer>
    </div>
  );
}
