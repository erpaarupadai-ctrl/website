import React, { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Printer, ShieldAlert, Wrench, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { QrCodeCanvas } from "@/components/common/QrCodeCanvas";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { formatDateIST, formatDateTimeIST, formatINR, formatMeters } from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";
import { canAcceptBill } from "@/lib/store/verification";

export function BillDetailPage({ billId }: { billId: string }) {
  const { user, hasRole } = useAuth();
  const {
    state,
    acceptBill,
    adminFixAndReverifyBill,
    requestBillOverride,
    decideBillOverride,
  } = useErpStore();

  const bill = state.bills.find((b) => b.id === billId);
  const [fixPoId, setFixPoId] = useState(bill?.po_id ?? "");
  const [fixVendorId, setFixVendorId] = useState(bill?.vendor_id ?? "");
  const [fixReason, setFixReason] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [ownerComment, setOwnerComment] = useState("");

  if (!bill) {
    return <EmptyState title="Bill Not Found" description={`No bill found for "${billId}".`} />;
  }

  const isAdminOrOwner = hasRole(["admin", "owner"]);
  const isOwner = hasRole("owner");
  const maxRun = Math.max(...bill.checks.map((c) => c.run_no), 0);
  const latestChecks = bill.checks.filter((c) => c.run_no === maxRun);
  const canAccept = canAcceptBill(bill);
  const billAudit = state.auditLog.filter(
    (a) => a.entity_id === bill.invoice_number || a.entity_id === bill.verification_code || a.entity_id === bill.id,
  );

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          eyebrow={`Bill Audit • ${bill.document_type.replace(/_/g, " ")}`}
          title={bill.invoice_number ?? bill.id}
          subtitle={`${bill.supplier_name_raw} • Received ${formatDateTimeIST(bill.received_at)}`}
          actions={
            <>
              <Link to="/bills">
                <Button variant="secondary">
                  <ArrowLeft className="h-4 w-4" />
                  All Bills
                </Button>
              </Link>
              {bill.verification_code && (
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  Print Sticker
                </Button>
              )}
              {isAdminOrOwner && canAccept && bill.status === "verified_pass" && (
                <Button
                  onClick={() => {
                    if (!user) return;
                    acceptBill(user, bill.id);
                    toast.success("Bill accepted and QR sticker generated");
                  }}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Accept & Generate Sticker
                </Button>
              )}
            </>
          }
        />
      </div>

      {/* Side-by-side Image & Extracted Data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Captured Bill Photos ({bill.images.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {bill.images.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-8 text-center text-xs text-white/60">
                Sample seed bill (no camera image attached). Capture a photo on Receive Bill to see
                zoomable bill pages.
              </div>
            ) : (
              <div className="space-y-3">
                {bill.images.map((im) => (
                  <img
                    key={im.id}
                    src={im.data_url}
                    alt={`Bill page ${im.page_no}`}
                    className="w-full max-h-[460px] rounded-xl object-contain bg-black/50"
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Extracted Data & 3-Stage Gate</CardTitle>
                <StatusBadge status={bill.status} />
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-xs text-white/55">Vendor</div>
                <div className="font-medium">{bill.supplier_name_raw}</div>
              </div>
              <div>
                <div className="text-xs text-white/55">PO Number</div>
                <div className="font-medium text-[#FF8A3D]">{bill.po_number_raw ?? "Missing"}</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Stated Meters</div>
                <div className="font-medium">{formatMeters(bill.stated_total_meters ?? 0)}</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Rate / Amount</div>
                <div className="font-medium">
                  {bill.rate != null ? formatINR(bill.rate) : "—"} •{" "}
                  {bill.amount != null ? formatINR(bill.amount) : "—"}
                </div>
              </div>
              <div className="col-span-2 flex flex-wrap gap-2 pt-2 border-t border-white/10">
                <Badge variant={bill.transit_status === "cleared" ? "success" : "warning"}>
                  Transit: {bill.transit_status}
                </Badge>
                <Badge
                  variant={
                    bill.acceptance_status === "accepted" ||
                    bill.acceptance_status === "override_approved"
                      ? "success"
                      : "destructive"
                  }
                >
                  Acceptance: {bill.acceptance_status}
                </Badge>
                <Badge variant={bill.qc_status === "approved" ? "success" : "warning"}>
                  QC: {bill.qc_status}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Latest Verification Checks */}
          <Card>
            <CardHeader>
              <CardTitle>Automated Verification Checks (Run #{maxRun || 1})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {latestChecks.map((chk) => (
                <div
                  key={chk.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
                >
                  <div className="flex items-start gap-2.5">
                    {chk.result === "pass" ? (
                      <CheckCircle2 className="h-4 w-4 text-[#86EFAC] mt-0.5 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-[#FCA5A5] mt-0.5 shrink-0" />
                    )}
                    <div>
                      <div className="text-xs font-medium uppercase text-white/80">
                        {chk.check_type.replace(/_/g, " ")}
                      </div>
                      <div className="text-xs text-white/75">{chk.message_en}</div>
                    </div>
                  </div>
                  <StatusBadge status={chk.result} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Admin Root-Cause Fix & Owner Override Panels */}
      {isAdminOrOwner && (bill.status === "denied" || bill.status === "verified_fail" || bill.status === "override_requested") && (
        <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-[#FF8A3D]" />
                Admin Root-Cause Fix & Re-verify
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Select value={fixPoId} onValueChange={setFixPoId}>
                <SelectTrigger>
                  <SelectValue placeholder="Link to Approved PO..." />
                </SelectTrigger>
                <SelectContent>
                  {state.purchaseOrders.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.po_number} ({p.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={fixVendorId} onValueChange={setFixVendorId}>
                <SelectTrigger>
                  <SelectValue placeholder="Link to Vendor..." />
                </SelectTrigger>
                <SelectContent>
                  {state.vendors.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                value={fixReason}
                onChange={(e) => setFixReason(e.target.value)}
                placeholder="Mandatory reason for versioned correction..."
              />
              <Button
                className="w-full"
                disabled={!fixReason.trim()}
                onClick={() => {
                  if (!user) return;
                  const updated = adminFixAndReverifyBill(
                    user,
                    bill.id,
                    { po_id: fixPoId || null, vendor_id: fixVendorId || null },
                    fixReason,
                  );
                  toast.success(
                    updated.status === "verified_pass"
                      ? "Re-verify PASSED — ready to accept!"
                      : "Re-verified — checks still failing",
                  );
                  setFixReason("");
                }}
              >
                Save Fix & Re-verify
              </Button>
            </CardContent>
          </Card>

          <Card className="glass-orange">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#FF8A3D]" />
                Owner Override Flow
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {bill.status !== "override_requested" ? (
                <>
                  <Textarea
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Explain why Owner override is needed (e.g. genuine processor shrinkage agreed)..."
                  />
                  <Button
                    variant="secondary"
                    className="w-full"
                    disabled={!overrideReason.trim()}
                    onClick={() => {
                      if (!user) return;
                      requestBillOverride(user, bill.id, overrideReason);
                      toast.success("Override request sent to Owner");
                    }}
                  >
                    Request Owner Override
                  </Button>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl bg-black/30 p-3 text-xs text-white/85">
                    <strong>Admin Reason:</strong> {bill.override_request_reason}
                  </div>
                  {isOwner ? (
                    <>
                      <Textarea
                        value={ownerComment}
                        onChange={(e) => setOwnerComment(e.target.value)}
                        placeholder="Mandatory Owner decision comment..."
                      />
                      <div className="flex gap-2">
                        <Button
                          className="flex-1"
                          disabled={!ownerComment.trim()}
                          onClick={() => {
                            if (!user) return;
                            decideBillOverride(user, bill.id, true, ownerComment);
                            toast.success("Owner Override Approved — Bill accepted & logged");
                          }}
                        >
                          Approve Override
                        </Button>
                        <Button
                          variant="destructive"
                          className="flex-1"
                          disabled={!ownerComment.trim()}
                          onClick={() => {
                            if (!user) return;
                            decideBillOverride(user, bill.id, false, ownerComment);
                            toast.info("Override rejected — Bill remains denied");
                          }}
                        >
                          Reject Override
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-amber-200">
                      Awaiting Owner decision. Admin and Store staff cannot override alone.
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* QR Sticker & Audit Trail */}
      {bill.verification_code && (
        <div className="print-sticker-50x30 glass p-5 flex items-center gap-4 max-w-md">
          <QrCodeCanvas
            value={`${typeof window !== "undefined" ? window.location.origin : ""}/verify/${bill.verification_code}`}
            size={96}
          />
          <div className="text-xs space-y-0.5">
            <div className="font-bold text-[#FF8A3D]">AARUPADAI EXPORT</div>
            <div className="text-base font-mono font-bold">{bill.verification_code}</div>
            <div>{bill.supplier_name_raw}</div>
            <div>
              {bill.invoice_number} • {formatMeters(bill.stated_total_meters ?? 0)}
            </div>
            <div>{formatDateIST(bill.accepted_at ?? bill.received_at)}</div>
          </div>
        </div>
      )}

      <Card className="no-print">
        <CardHeader>
          <CardTitle>Versioned Corrections & Audit Trail</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {bill.corrections.map((c) => (
            <div key={c.id} className="rounded-xl bg-white/[0.04] p-3">
              <div className="font-medium text-[#FF8A3D]">
                Correction by {c.corrected_by} • {formatDateTimeIST(c.created_at)}
              </div>
              <div className="text-white/80">Reason: {c.reason}</div>
            </div>
          ))}
          {billAudit.map((a) => (
            <div key={a.id} className="flex justify-between rounded-xl bg-white/[0.03] px-3 py-2">
              <span>
                <strong>{a.action}</strong> — {a.details.summary ?? ""}
              </span>
              <span className="text-white/55">{formatDateTimeIST(a.created_at)}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
