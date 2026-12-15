import React, { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Eye, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { formatDateIST, formatINR, formatMeters, sum2 } from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";
import { CreatePoSheet } from "./CreatePoSheet";

export function PurchaseOrdersPage() {
  const { user, hasRole } = useAuth();
  const { state, approvePurchaseOrder, rejectPurchaseOrder, submitPoForApproval } = useErpStore();

  const isOwner = hasRole("owner");
  const [createOpen, setCreateOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [vendorFilter, setVendorFilter] = useState("all");

  const [rejectPoId, setRejectPoId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const pendingQueue = useMemo(
    () => state.purchaseOrders.filter((po) => po.status === "pending_approval"),
    [state.purchaseOrders],
  );

  const filteredPos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.purchaseOrders.filter((po) => {
      if (statusFilter !== "all" && po.status !== statusFilter) return false;
      if (typeFilter !== "all" && po.po_type !== typeFilter) return false;
      if (vendorFilter !== "all" && po.vendor_id !== vendorFilter) return false;
      if (!q) return true;
      const vName = state.vendors.find((v) => v.id === po.vendor_id)?.name ?? "";
      const piNo = state.pis.find((p) => p.id === po.pi_id)?.pi_number ?? "";
      return (
        po.po_number.toLowerCase().includes(q) ||
        vName.toLowerCase().includes(q) ||
        piNo.toLowerCase().includes(q)
      );
    });
  }, [state.purchaseOrders, state.vendors, state.pis, search, statusFilter, typeFilter, vendorFilter]);

  const getPoProgress = (poId: string, orderedQty: number) => {
    const received = sum2(
      state.bills
        .filter(
          (b) =>
            b.po_id === poId &&
            (b.status === "accepted" || b.status === "override_approved"),
        )
        .map((b) => b.stated_total_meters ?? 0),
    );
    const pct = orderedQty > 0 ? Math.min(100, Math.round((received / orderedQty) * 100)) : 0;
    return { received, orderedQty, pct };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Procurement Control"
        title="Purchase Orders"
        subtitle="Only owner-approved Purchase Orders can pass the receiving verification gate."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New Purchase Order
          </Button>
        }
      />

      <Tabs defaultValue={isOwner && pendingQueue.length > 0 ? "pending" : "all"}>
        <TabsList>
          {isOwner && (
            <TabsTrigger value="pending">
              Pending Approval ({pendingQueue.length})
            </TabsTrigger>
          )}
          <TabsTrigger value="all">All Purchase Orders ({state.purchaseOrders.length})</TabsTrigger>
        </TabsList>

        {isOwner && (
          <TabsContent value="pending" className="space-y-3">
            {pendingQueue.length === 0 ? (
              <EmptyState
                title="No POs awaiting approval"
                description="All submitted Purchase Orders have been reviewed."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingQueue.map((po) => {
                  const vendor = state.vendors.find((v) => v.id === po.vendor_id);
                  const pi = state.pis.find((p) => p.id === po.pi_id);
                  return (
                    <Card key={po.id} className="glass-orange">
                      <CardContent className="pt-6 space-y-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-base font-medium text-[#FF8A3D]">
                              {po.po_number}
                            </div>
                            <div className="text-sm text-white">{vendor?.name}</div>
                            <div className="text-xs text-white/65">
                              {pi?.pi_number} • {po.po_type.replace("_", " ")}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-lg font-medium text-white">
                              {formatINR(po.total_amount)}
                            </div>
                            <div className="text-xs text-white/60">
                              {formatMeters(sum2(po.items.map((i) => i.ordered_qty)))}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            className="flex-1"
                            onClick={() => {
                              if (!user) return;
                              approvePurchaseOrder(user, po.id);
                              toast.success(`Approved ${po.po_number}`);
                            }}
                          >
                            <Check className="h-4 w-4" />
                            Approve PO
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="flex-1"
                            onClick={() => {
                              setRejectPoId(po.id);
                              setRejectReason("");
                            }}
                          >
                            <X className="h-4 w-4" />
                            Reject
                          </Button>
                          <Link to="/purchase-orders/$poId" params={{ poId: po.id }}>
                            <Button size="sm" variant="secondary">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        )}

        <TabsContent value="all" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search PO, vendor, PI..."
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="pending_approval">Pending Approval</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="PO Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="fabric_yarn">Fabric / Yarn</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
            <Select value={vendorFilter} onValueChange={setVendorFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Vendor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Vendors</SelectItem>
                {state.vendors.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>PO Number</TableHead>
                    <TableHead>Vendor / PI</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Received Progress</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPos.map((po) => {
                    const vendor = state.vendors.find((v) => v.id === po.vendor_id);
                    const pi = state.pis.find((p) => p.id === po.pi_id);
                    const ordered = sum2(po.items.map((i) => i.ordered_qty));
                    const prog = getPoProgress(po.id, ordered);
                    return (
                      <TableRow key={po.id}>
                        <TableCell>
                          <Link
                            to="/purchase-orders/$poId"
                            params={{ poId: po.id }}
                            className="font-medium text-[#FF8A3D] hover:underline"
                          >
                            {po.po_number}
                          </Link>
                          <div className="text-xs text-white/55">{formatDateIST(po.created_at)}</div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{vendor?.name}</div>
                          <div className="text-xs text-white/60">{pi?.pi_number}</div>
                        </TableCell>
                        <TableCell className="capitalize">{po.po_type.replace("_", " ")}</TableCell>
                        <TableCell className="min-w-[160px]">
                          <div className="flex justify-between text-xs mb-1">
                            <span>{formatMeters(prog.received)}</span>
                            <span className="text-white/60">{prog.pct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#E65100]"
                              style={{ width: `${prog.pct}%` }}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{formatINR(po.total_amount)}</TableCell>
                        <TableCell>
                          <StatusBadge status={po.status} />
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          {po.status === "draft" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                if (!user) return;
                                submitPoForApproval(user, po.id);
                                toast.success(`Submitted ${po.po_number}`);
                              }}
                            >
                              Submit
                            </Button>
                          )}
                          <Link to="/purchase-orders/$poId" params={{ poId: po.id }}>
                            <Button size="sm" variant="secondary">
                              Open
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <CreatePoSheet open={createOpen} onOpenChange={setCreateOpen} />

      <Dialog open={Boolean(rejectPoId)} onOpenChange={(o) => !o && setRejectPoId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Purchase Order</DialogTitle>
            <DialogDescription>Provide a mandatory rejection reason.</DialogDescription>
          </DialogHeader>
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejecting this PO..."
          />
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRejectPoId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!rejectReason.trim()}
              onClick={() => {
                if (!user || !rejectPoId) return;
                rejectPurchaseOrder(user, rejectPoId, rejectReason);
                toast.success("Purchase Order rejected");
                setRejectPoId(null);
              }}
            >
              Confirm Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
