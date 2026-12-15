import React from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { BrandMark } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { formatDateIST, formatMeters } from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";

export function VerifyBillCodePage({ code }: { code: string }) {
  const { isAuthenticated } = useAuth();
  const { state } = useErpStore();

  const bill = state.bills.find(
    (b) => b.verification_code?.toUpperCase() === code.trim().toUpperCase(),
  );

  return (
    <div className="app-backdrop min-h-screen flex items-center justify-center p-4">
      <div className="glass-strong max-w-md w-full p-6 sm:p-8 space-y-5 animate-page-in">
        <div className="flex justify-center">
          <BrandMark />
        </div>

        {!bill ? (
          <div className="text-center space-y-3">
            <ShieldAlert className="mx-auto h-12 w-12 text-red-300" />
            <h1 className="text-xl font-medium text-white">Verification Code Not Found</h1>
            <p className="text-sm text-white/70">
              No accepted bill matches QR code <span className="font-mono text-white">{code}</span>.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-center gap-2 text-[#86EFAC]">
              <CheckCircle2 className="h-6 w-6" />
              <span className="text-lg font-medium">Verified by Aarupadai Export</span>
            </div>
            <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-white/60">Sticker Code</span>
                <span className="font-mono font-bold text-[#FF8A3D]">
                  {bill.verification_code}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Vendor</span>
                <span className="font-medium text-right">{bill.supplier_name_raw}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Invoice No</span>
                <span>{bill.invoice_number ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Date</span>
                <span>{formatDateIST(bill.accepted_at ?? bill.received_at)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Status</span>
                <StatusBadge status={bill.status} />
              </div>
              {/* Prices are strictly hidden for anonymous QR scans; staff see full details inside ERP */}
              {isAuthenticated && (
                <div className="flex justify-between border-t border-white/10 pt-2">
                  <span className="text-white/60">Meters</span>
                  <span>{formatMeters(bill.stated_total_meters ?? 0)}</span>
                </div>
              )}
            </div>
            {isAuthenticated ? (
              <Link to="/bills/$billId" params={{ billId: bill.id }} className="block">
                <Button className="w-full">Open Full Bill Details</Button>
              </Link>
            ) : (
              <Link to="/login" className="block">
                <Button variant="secondary" className="w-full">
                  Staff Sign In for Full Record
                </Button>
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
