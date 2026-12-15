import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  Lock,
  Printer,
  ShieldAlert,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import {
  exportRowsToCsv,
  formatDateIST,
  formatINR,
  formatMeters,
  sum2,
} from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";
import { isBillPayable } from "@/lib/store/verification";
import type { Bill, PaymentRequest } from "@/lib/types";

function GateChip({ label, state }: { label: string; state: "green" | "orange" | "red" }) {
  const variant =
    state === "green" ? "success" : state === "orange" ? "warning" : "destructive";
  return <Badge variant={variant}>{label}</Badge>;
}

export function PaymentsPage() {
  const { user, hasRole } = useAuth();
  const { state, vendorBalances, releasePayment } = useErpStore();

  const isOwner = hasRole("owner");
  const [selectedVendorId, setSelectedVendorId] = useState<string>(
    state.vendors.find((v) => state.bills.some((b) => b.vendor_id === v.id))?.id ??
      state.vendors[0]?.id ??
      "",
  );
  const [selectedBillIds, setSelectedBillIds] = useState<string[]>([]);
  const [pendingPopupOpen, setPendingPopupOpen] = useState(false);
  const [pendingReviewed, setPendingReviewed] = useState(false);
  const [holdBackAmount, setHoldBackAmount] = useState(0);
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [advicePayment, setAdvicePayment] = useState<PaymentRequest | null>(null);

  const vendorSummaries = useMemo(() => {
    return state.vendors.map((v) => {
      const unpaidBills = state.bills.filter((b) => b.vendor_id === v.id && !b.paid_at);
      const payableBills = unpaidBills.filter((b) => isBillPayable(b).payable);
      const lockedBills = unpaidBills.filter((b) => !isBillPayable(b).payable);
      const outstanding = sum2(unpaidBills.map((b) => b.amount ?? 0));
      const pendingFab = vendorBalances.filter((r) => r.vendor_id === v.id && r.meters_pending > 0);
      return {
        vendor: v,
        unpaidBills,
        payableBills,
        lockedBills,
        outstanding,
        pendingMeters: sum2(pendingFab.map((r) => r.meters_pending)),
        pendingValue: sum2(pendingFab.map((r) => r.estimated_value)),
      };
    });
  }, [state.vendors, state.bills, vendorBalances]);

  const activeSummary = vendorSummaries.find((s) => s.vendor.id === selectedVendorId) ?? vendorSummaries[0];
  const vendorPendingRows = useMemo(
    () => vendorBalances.filter((r) => r.vendor_id === selectedVendorId && r.meters_pending > 0),
    [vendorBalances, selectedVendorId],
  );
  const vendorOpenShortages = useMemo(
    () =>
      state.shortages.filter(
        (s) => s.vendor_id === selectedVendorId && (s.status === "open" || s.status === "claimed"),
      ),
    [state.shortages, selectedVendorId],
  );

  const openVendorAccount = (vendorId: string) => {
    setSelectedVendorId(vendorId);
    setSelectedBillIds([]);
    setPendingReviewed(false);
    const hasPending = vendorBalances.some(
      (r) => r.vendor_id === vendorId && r.meters_pending > 0,
    );
    const suggestedHold = sum2([
      ...vendorBalances
        .filter((r) => r.vendor_id === vendorId && r.meters_pending > 0)
        .map((r) => r.estimated_value),
      ...state.shortages
        .filter((s) => s.vendor_id === vendorId && s.status === "open")
        .map((s) => s.amount),
    ]);
    setHoldBackAmount(suggestedHold > 0 ? suggestedHold : 0);
    if (hasPending) {
      setPendingPopupOpen(true);
    }
  };

  const selectedBillsTotal = sum2(
    (activeSummary?.unpaidBills ?? [])
      .filter((b) => selectedBillIds.includes(b.id))
      .map((b) => b.amount ?? 0),
  );

  const lockReason = useMemo(() => {
    if (!isOwner) return "View-only: Only Owner can release payments";
    if (!activeSummary || activeSummary.payableBills.length === 0) {
      const firstLocked = activeSummary?.lockedBills[0];
      if (!firstLocked) return "No unpaid bills for this vendor";
      return `${isBillPayable(firstLocked).missingGates.join(", ")} on ${activeSummary.lockedBills.length} bill(s)`;
    }
    if (selectedBillIds.length === 0) return "Select at least one cleared bill";
    return null;
  }, [isOwner, activeSummary, selectedBillIds.length]);

  const handleRelease = () => {
    if (!user || !activeSummary) return;
    if (vendorPendingRows.length > 0 && !pendingReviewed) {
      setPendingPopupOpen(true);
      return;
    }
    try {
      const payment = releasePayment(user, {
        vendorId: activeSummary.vendor.id,
        billIds: selectedBillIds,
        heldBackAmount: holdBackAmount,
        pendingFabricReviewed: pendingReviewed || vendorPendingRows.length === 0,
        referenceNo,
        notes,
      });
      toast.success(`Payment ${payment.reference_no} released!`);
      setSelectedBillIds([]);
      setPendingPopupOpen(false);
      setAdvicePayment(payment);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Payment release blocked");
    }
  };

  const renderGateChips = (bill: Bill) => {
    const tState = bill.transit_status === "cleared" ? "green" : "orange";
    const aState =
      bill.acceptance_status === "accepted" || bill.acceptance_status === "override_approved"
        ? "green"
        : bill.acceptance_status === "denied"
          ? "red"
          : "orange";
    const qState =
      bill.qc_status === "approved"
        ? "green"
        : bill.qc_status === "rejected"
          ? "red"
          : "orange";
    return (
      <div className="flex flex-wrap gap-1">
        <GateChip label={`Transit: ${bill.transit_status}`} state={tState} />
        <GateChip label={`Accept: ${bill.acceptance_status}`} state={aState} />
        <GateChip label={`QC: ${bill.qc_status}`} state={qState} />
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="3-Stage Payment Lock"
        title="Payments & Vendor Release Gate"
        subtitle="Bills unlock for payment ONLY when Transit, Acceptance, and QC all pass."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Unpaid Bills"
          value={formatINR(sum2(vendorSummaries.map((s) => s.outstanding)))}
          icon={CreditCard}
          highlight="orange"
        />
        <StatCard
          label="Ready to Release"
          value={vendorSummaries.reduce((acc, s) => acc + s.payableBills.length, 0)}
          sublabel="All 3 gates cleared"
          icon={Unlock}
          highlight="success"
        />
        <StatCard
          label="Locked by Gate"
          value={vendorSummaries.reduce((acc, s) => acc + s.lockedBills.length, 0)}
          sublabel="Blocked by Transit / Accept / QC"
          icon={Lock}
          highlight="danger"
        />
      </div>

      <Tabs defaultValue="gate">
        <TabsList>
          <TabsTrigger value="gate">Payment Gate</TabsTrigger>
          <TabsTrigger value="history">
            Payment History ({state.paymentRequests.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="gate" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Vendor List */}
          <Card>
            <CardHeader>
              <CardTitle>Vendors</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {vendorSummaries.map((s) => {
                const active = s.vendor.id === activeSummary?.vendor.id;
                return (
                  <button
                    key={s.vendor.id}
                    type="button"
                    onClick={() => openVendorAccount(s.vendor.id)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#FF8A3D] bg-[#E65100]/20"
                        : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm text-white truncate">
                        {s.vendor.name}
                      </span>
                      <span className="text-xs font-medium text-[#FF8A3D]">
                        {formatINR(s.outstanding)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-white/60">
                      <span>
                        {s.payableBills.length} cleared / {s.lockedBills.length} locked
                      </span>
                      {s.pendingMeters > 0 && (
                        <span className="text-amber-300">
                          {formatMeters(s.pendingMeters)} pending
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Vendor Bills & Release Panel */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>{activeSummary?.vendor.name}</CardTitle>
                  <p className="text-xs text-white/65 mt-1">
                    {vendorPendingRows.length > 0
                      ? `Pending fabric with vendor: ${formatMeters(activeSummary?.pendingMeters ?? 0)} (${formatINR(activeSummary?.pendingValue ?? 0)})`
                      : "No unreturned fabric pending with this vendor"}
                  </p>
                </div>
                {vendorPendingRows.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPendingPopupOpen(true)}
                  >
                    <AlertTriangle className="h-4 w-4 text-amber-300" />
                    Inspect Pending Fabric
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Select</TableHead>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>3-Stage Gate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(activeSummary?.unpaidBills ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-white/60 py-8">
                        No unpaid bills for this vendor.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (activeSummary?.unpaidBills ?? []).map((b) => {
                      const gate = isBillPayable(b);
                      const checked = selectedBillIds.includes(b.id);
                      return (
                        <TableRow key={b.id} className={!gate.payable ? "opacity-75" : ""}>
                          <TableCell>
                            {gate.payable ? (
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedBillIds((prev) =>
                                    prev.includes(b.id)
                                      ? prev.filter((x) => x !== b.id)
                                      : [...prev, b.id],
                                  )
                                }
                                className="h-4 w-4 accent-[#E65100] cursor-pointer"
                              />
                            ) : (
                              <span title={gate.missingGates.join(", ")}>
                                <Lock className="h-4 w-4 text-red-300" />
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{b.invoice_number ?? b.id}</div>
                            <div className="text-xs text-white/55">
                              {b.verification_code ?? "Unverified"} • {formatDateIST(b.received_at)}
                            </div>
                          </TableCell>
                          <TableCell className="font-medium">
                            {b.amount != null ? formatINR(b.amount) : "—"}
                          </TableCell>
                          <TableCell>{renderGateChips(b)}</TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>

              <div className="glass-orange p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-white/75">Selected Cleared Bills</div>
                  <div className="text-2xl font-medium text-[#FF8A3D]">
                    {formatINR(selectedBillsTotal)}
                  </div>
                  {lockReason && (
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-amber-200">
                      <Lock className="h-3.5 w-3.5" />
                      <span>{lockReason}</span>
                    </div>
                  )}
                </div>

                <Button
                  size="lg"
                  disabled={Boolean(lockReason)}
                  title={lockReason ?? "Release payment"}
                  onClick={() => {
                    if (vendorPendingRows.length > 0 && !pendingReviewed) {
                      setPendingPopupOpen(true);
                    } else {
                      handleRelease();
                    }
                  }}
                >
                  {lockReason ? <Lock className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                  Release Payment
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PAYMENT HISTORY TAB */}
        <TabsContent value="history" className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                exportRowsToCsv(
                  "aarupadai-payment-history.csv",
                  ["Reference", "Vendor", "Gross (INR)", "Held Back (INR)", "Net Paid (INR)", "Date"],
                  state.paymentRequests.map((p) => [
                    p.reference_no,
                    state.vendors.find((v) => v.id === p.vendor_id)?.name ?? p.vendor_id,
                    p.total_amount,
                    p.held_back_amount,
                    p.net_paid_amount,
                    formatDateIST(p.released_at),
                  ]),
                )
              }
            >
              <Download className="h-4 w-4" />
              Export History CSV
            </Button>
          </div>
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Gross</TableHead>
                    <TableHead>Held Back</TableHead>
                    <TableHead>Net Paid</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Advice</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.paymentRequests.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono font-medium text-[#FF8A3D]">
                        {p.reference_no}
                      </TableCell>
                      <TableCell>
                        {state.vendors.find((v) => v.id === p.vendor_id)?.name ?? p.vendor_id}
                      </TableCell>
                      <TableCell>{formatINR(p.total_amount)}</TableCell>
                      <TableCell>{formatINR(p.held_back_amount)}</TableCell>
                      <TableCell className="font-medium text-[#86EFAC]">
                        {formatINR(p.net_paid_amount)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={p.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="secondary" onClick={() => setAdvicePayment(p)}>
                          <Printer className="h-3.5 w-3.5" />
                          Advice
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* PENDING FABRIC POP-UP MODAL */}
      <Dialog open={pendingPopupOpen} onOpenChange={setPendingPopupOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-200">
              <ShieldAlert className="h-5 w-5 text-[#FF8A3D]" />
              Pending Fabric Alert — {activeSummary?.vendor.name}
            </DialogTitle>
            <DialogDescription>
              {formatINR(activeSummary?.pendingValue ?? 0)} of fabric is still pending with this
              vendor. Review before releasing payment.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 max-h-60 overflow-y-auto">
            {vendorPendingRows.map((row) => (
              <div
                key={`${row.vendor_id}-${row.lot_id}`}
                className="flex items-center justify-between rounded-xl border border-white/12 bg-white/[0.04] p-3 text-xs"
              >
                <div>
                  <div className="font-medium text-white">
                    {row.lot_number} • Grade {row.grade}
                  </div>
                  <div className="text-white/60">
                    Oldest pending: {formatDateIST(row.oldest_pending_date)}
                  </div>
                </div>
                <div className="text-right space-y-1">
                  <div className="font-medium text-[#FF8A3D]">
                    {formatMeters(row.meters_pending)} ({formatINR(row.estimated_value)})
                  </div>
                  <Badge
                    variant={
                      row.age_days >= 40
                        ? "destructive"
                        : row.age_days >= 30
                          ? "warning"
                          : "default"
                    }
                  >
                    {row.age_days >= 40
                      ? `40-day+ (${row.age_days}d)`
                      : row.age_days >= 30
                        ? `30-day (${row.age_days}d)`
                        : `10-day (${row.age_days}d)`}
                  </Badge>
                </div>
              </div>
            ))}
            {vendorOpenShortages.length > 0 && (
              <div className="glass-danger p-3 text-xs">
                Open shortages for this vendor:{" "}
                {formatINR(sum2(vendorOpenShortages.map((s) => s.amount)))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="space-y-1">
              <label className="text-xs text-white/70">Hold back amount (INR)</label>
              <Input
                type="number"
                value={holdBackAmount}
                onChange={(e) => setHoldBackAmount(Number(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/70">UTR / Reference No</label>
              <Input
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="Optional UTR / NEFT ref"
              />
            </div>
          </div>

          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Payment advice note"
          />

          <label className="flex items-center gap-2.5 rounded-xl border border-[#FF8A3D]/40 bg-[#E65100]/15 p-3 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={pendingReviewed}
              onChange={(e) => setPendingReviewed(e.target.checked)}
              className="h-4 w-4 accent-[#E65100]"
            />
            <span>I have reviewed pending fabric and shortage exposure with this vendor</span>
          </label>

          <DialogFooter>
            <Button variant="secondary" onClick={() => setPendingPopupOpen(false)}>
              Close
            </Button>
            {isOwner && selectedBillIds.length > 0 && (
              <Button disabled={!pendingReviewed} onClick={handleRelease}>
                Confirm & Release {formatINR(Math.max(0, selectedBillsTotal - holdBackAmount))}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Branded White Payment Advice PDF Modal */}
      <Dialog open={Boolean(advicePayment)} onOpenChange={(o) => !o && setAdvicePayment(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Payment Advice</DialogTitle>
          </DialogHeader>
          {advicePayment && (
            <div className="print-sheet space-y-4 rounded-2xl bg-white p-6 text-black text-sm">
              <div className="flex items-start justify-between border-b border-black/15 pb-3">
                <div>
                  <div className="text-xs font-bold text-[#E65100]">
                    {state.companyProfile.legal_name}
                  </div>
                  <div className="text-lg font-bold">PAYMENT ADVICE</div>
                  <div className="text-xs">Ref: {advicePayment.reference_no}</div>
                </div>
                <div className="text-right text-xs">
                  <div>Date: {formatDateIST(advicePayment.released_at)}</div>
                  <div>GSTIN: {state.companyProfile.gstin}</div>
                </div>
              </div>
              <div className="space-y-1 text-xs">
                <div>
                  <strong>Payee:</strong>{" "}
                  {state.vendors.find((v) => v.id === advicePayment.vendor_id)?.name}
                </div>
                <div>
                  <strong>Gross Bill Total:</strong> {formatINR(advicePayment.total_amount)}
                </div>
                <div>
                  <strong>Amount Held Back:</strong> {formatINR(advicePayment.held_back_amount)}
                </div>
                <div className="text-base font-bold pt-1">
                  Net Released: {formatINR(advicePayment.net_paid_amount)}
                </div>
              </div>
              <Button className="no-print w-full" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print / Save Payment Advice PDF
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
