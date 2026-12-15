import React from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Printer } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { formatDateIST, formatDateTimeIST, formatINR, formatMeters } from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";

export function PurchaseOrderDetailPage({ poId }: { poId: string }) {
  const { user, hasRole } = useAuth();
  const { state, approvePurchaseOrder, cancelPurchaseOrder } = useErpStore();

  const po = state.purchaseOrders.find((p) => p.id === poId);
  if (!po) {
    return <EmptyState title="Purchase Order Not Found" description={`No PO with id "${poId}"`} />;
  }

  const vendor = state.vendors.find((v) => v.id === po.vendor_id);
  const pi = state.pis.find((p) => p.id === po.pi_id);
  const article = state.articles.find((a) => a.id === po.article_id);
  const linkedBills = state.bills.filter((b) => b.po_id === po.id);
  const linkedMovements = state.fabricMovements.filter((m) => m.po_id === po.id);

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          eyebrow={`Purchase Order • ${po.po_type.replace("_", " ")}`}
          title={po.po_number}
          subtitle={`${vendor?.name ?? "Vendor"} • ${pi?.pi_number ?? ""} ${article ? `• ${article.article_number}` : ""}`}
          actions={
            <>
              <Link to="/purchase-orders">
                <Button variant="secondary">
                  <ArrowLeft className="h-4 w-4" />
                  All POs
                </Button>
              </Link>
              {hasRole("owner") && po.status === "pending_approval" && (
                <Button
                  onClick={() => {
                    if (!user) return;
                    approvePurchaseOrder(user, po.id);
                    toast.success(`Approved ${po.po_number}`);
                  }}
                >
                  <Check className="h-4 w-4" />
                  Approve PO
                </Button>
              )}
              {hasRole(["owner", "admin"]) && po.status !== "cancelled" && (
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (!user) return;
                    cancelPurchaseOrder(user, po.id, "Cancelled from PO Detail");
                    toast.info(`Cancelled ${po.po_number}`);
                  }}
                >
                  Cancel PO
                </Button>
              )}
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print / PDF
              </Button>
            </>
          }
        />
      </div>

      {/* Printable PO Document */}
      <div className="print-sheet glass p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/12 pb-4">
          <div>
            <div className="text-lg font-medium">{state.companyProfile.legal_name}</div>
            <div className="text-xs opacity-75">
              {state.companyProfile.address}, {state.companyProfile.city}
            </div>
            <div className="text-xs opacity-75">GSTIN: {state.companyProfile.gstin}</div>
          </div>
          <div className="text-right space-y-1">
            <div className="text-xl font-semibold">{po.po_number}</div>
            <StatusBadge status={po.status} />
            <div className="text-xs opacity-75">Expected: {formatDateIST(po.expected_delivery)}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div>
            <div className="text-xs uppercase opacity-60">Vendor</div>
            <div className="font-medium">{vendor?.name}</div>
            <div className="text-xs opacity-75">GSTIN: {vendor?.gstin}</div>
          </div>
          <div>
            <div className="text-xs uppercase opacity-60">Proforma / Article</div>
            <div className="font-medium">{pi?.pi_number}</div>
            <div className="text-xs opacity-75">
              {article ? `${article.article_number} (${article.color})` : "General"}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase opacity-60">Approval Timeline</div>
            <div className="text-xs">Created: {formatDateTimeIST(po.created_at)}</div>
            {po.approved_at && (
              <div className="text-xs text-[#86EFAC]">Approved: {formatDateTimeIST(po.approved_at)}</div>
            )}
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Description</TableHead>
              <TableHead>Ordered Qty</TableHead>
              <TableHead>Rate</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {po.items.map((it) => (
              <TableRow key={it.id}>
                <TableCell className="font-medium">{it.description}</TableCell>
                <TableCell>{formatMeters(it.ordered_qty)}</TableCell>
                <TableCell>{formatINR(it.rate)}</TableCell>
                <TableCell className="text-right font-medium">{formatINR(it.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="flex justify-end text-sm">
          <div className="w-64 space-y-1">
            <div className="flex justify-between opacity-75">
              <span>Subtotal</span>
              <span>{formatINR(po.subtotal)}</span>
            </div>
            <div className="flex justify-between opacity-75">
              <span>GST ({po.gst_percent}%)</span>
              <span>{formatINR(po.gst_amount)}</span>
            </div>
            <div className="flex justify-between border-t border-white/15 pt-2 text-base font-semibold">
              <span>Grand Total</span>
              <span className="text-[#FF8A3D]">{formatINR(po.total_amount)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Linked Bills & Movements */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Linked Bills ({linkedBills.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {linkedBills.length === 0 ? (
              <p className="text-xs text-white/60">No bills received against this PO yet.</p>
            ) : (
              linkedBills.map((b) => (
                <Link
                  key={b.id}
                  to="/bills/$billId"
                  params={{ billId: b.id }}
                  className="flex items-center justify-between rounded-xl bg-white/[0.04] p-3 hover:bg-white/[0.08]"
                >
                  <div>
                    <div className="text-sm font-medium text-white">
                      {b.invoice_number ?? b.id}
                    </div>
                    <div className="text-xs text-white/60">
                      {formatMeters(b.stated_total_meters ?? 0)} • {formatDateIST(b.received_at)}
                    </div>
                  </div>
                  <StatusBadge status={b.status} />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Linked Fabric Movements ({linkedMovements.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {linkedMovements.length === 0 ? (
              <p className="text-xs text-white/60">No movements recorded yet.</p>
            ) : (
              linkedMovements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-xl bg-white/[0.04] p-3"
                >
                  <div>
                    <div className="text-sm font-medium capitalize">
                      {m.movement_type} • {m.challan_code ?? m.id}
                    </div>
                    <div className="text-xs text-white/60">
                      {formatMeters(m.meters)} • {formatDateIST(m.dispatched_at)}
                    </div>
                  </div>
                  <StatusBadge status={m.status} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
