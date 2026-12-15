import React, { useMemo, useState } from "react";
import { Download, Printer, Send, Truck } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { NumberStepper } from "@/components/common/NumberStepper";
import { QrCodeCanvas } from "@/components/common/QrCodeCanvas";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import {
  daysSince,
  exportRowsToCsv,
  formatDateIST,
  formatDateTimeIST,
  formatINR,
  formatMeters,
  round2,
  sub2,
  sum2,
} from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";
import type { FabricLot, FabricMovement, FabricStage, ShortageStatus } from "@/lib/types";

const PIPELINE_STAGES: Array<{ id: FabricStage; label: string }> = [
  { id: "yarn", label: "Yarn" },
  { id: "weaving", label: "Weaving" },
  { id: "processing", label: "Processing" },
  { id: "printing", label: "Printing" },
  { id: "stitching", label: "Stitching" },
  { id: "godown", label: "Godown" },
];

function agingBucketBadge(days: number) {
  if (days >= 40) return <Badge variant="destructive">40+ Days ({days}d)</Badge>;
  if (days >= 31) return <Badge variant="warning">31-40 Days ({days}d)</Badge>;
  if (days >= 11) return <Badge>11-30 Days ({days}d)</Badge>;
  return <Badge variant="success">0-10 Days ({days}d)</Badge>;
}

export function FabricTrackerPage() {
  const { user, hasRole } = useAuth();
  const { state, vendorBalances, dispatchLotToVendor, markMovementReceived, updateShortageStatus } =
    useErpStore();

  const canDispatch = hasRole(["owner", "admin", "store"]);
  const canEditShortage = hasRole(["owner", "admin"]);

  const [vendorFilter, setVendorFilter] = useState("all");
  const [piFilter, setPiFilter] = useState("all");
  const [agingFilter, setAgingFilter] = useState("all");

  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [selectedPoId, setSelectedPoId] = useState(
    state.purchaseOrders.find((p) => p.status === "approved" && p.po_type === "processing")?.id ??
      state.purchaseOrders.find((p) => p.status === "approved")?.id ??
      "",
  );
  const [selectedLotId, setSelectedLotId] = useState<string>("NEW");
  const [toLocationId, setToLocationId] = useState("loc-ramson");
  const [dispatchMeters, setDispatchMeters] = useState(1000);
  const [dispatchPieces, setDispatchPieces] = useState(10);
  const [dispatchGrade, setDispatchGrade] = useState("A");
  const [challanModal, setChallanModal] = useState<{
    movement: FabricMovement;
    lot: FabricLot;
  } | null>(null);

  const [detailLotId, setDetailLotId] = useState<string | null>(null);

  const approvedProcessingPos = useMemo(
    () =>
      state.purchaseOrders.filter(
        (p) => p.status === "approved" && (p.po_type === "processing" || p.po_type === "fabric_yarn"),
      ),
    [state.purchaseOrders],
  );

  const filteredLots = useMemo(() => {
    return state.fabricLots.filter((lot) => {
      if (piFilter !== "all" && lot.pi_id !== piFilter) return false;
      const loc = state.locations.find((l) => l.id === lot.current_location_id);
      if (vendorFilter !== "all" && loc?.vendor_id !== vendorFilter) return false;
      const age = daysSince(lot.updated_at);
      if (agingFilter === "40+" && age < 40) return false;
      if (agingFilter === "31-40" && (age < 31 || age > 40)) return false;
      if (agingFilter === "11-30" && (age < 11 || age > 30)) return false;
      if (agingFilter === "0-10" && age > 10) return false;
      return true;
    });
  }, [state.fabricLots, state.locations, piFilter, vendorFilter, agingFilter]);

  const detailLot = state.fabricLots.find((l) => l.id === detailLotId) ?? null;
  const detailMovements = useMemo(
    () =>
      detailLot
        ? state.fabricMovements
            .filter((m) => m.lot_id === detailLot.id)
            .sort((a, b) => a.dispatched_at.localeCompare(b.dispatched_at))
        : [],
    [detailLot, state.fabricMovements],
  );

  const handleDispatch = () => {
    if (!user) return;
    try {
      const res = dispatchLotToVendor(user, {
        poId: selectedPoId,
        lotId: selectedLotId,
        toLocationId,
        meters: dispatchMeters,
        pieces: dispatchPieces,
        grade: dispatchGrade,
      });
      toast.success(`Dispatched ${res.lot.lot_number} (${res.movement.challan_code})`);
      setDispatchOpen(false);
      setChallanModal(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Dispatch failed");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Job-Work Movement & Meter Loss"
        title="Fabric Tracker"
        subtitle="Track every lot across Yarn -> Weaving -> Processing -> Printing -> Stitching -> Godown."
        actions={
          canDispatch && (
            <Button onClick={() => setDispatchOpen(true)}>
              <Send className="h-4 w-4" />
              Dispatch to Vendor
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Select value={vendorFilter} onValueChange={setVendorFilter}>
          <SelectTrigger>
            <SelectValue placeholder="All Vendors" />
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
        <Select value={piFilter} onValueChange={setPiFilter}>
          <SelectTrigger>
            <SelectValue placeholder="All PIs" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All PIs</SelectItem>
            {state.pis.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.pi_number}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={agingFilter} onValueChange={setAgingFilter}>
          <SelectTrigger>
            <SelectValue placeholder="Aging Bucket" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Aging Buckets</SelectItem>
            <SelectItem value="0-10">0-10 Days</SelectItem>
            <SelectItem value="11-30">11-30 Days</SelectItem>
            <SelectItem value="31-40">31-40 Days</SelectItem>
            <SelectItem value="40+">40+ Days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="pipeline">
        <TabsList>
          <TabsTrigger value="pipeline">Pipeline View</TabsTrigger>
          <TabsTrigger value="table">Lots Table ({filteredLots.length})</TabsTrigger>
          <TabsTrigger value="ledger">Vendor Ledger ({vendorBalances.length})</TabsTrigger>
          <TabsTrigger value="shortages">Shortage Register ({state.shortages.length})</TabsTrigger>
        </TabsList>

        {/* KANBAN PIPELINE VIEW */}
        <TabsContent value="pipeline">
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {PIPELINE_STAGES.map((stage) => {
              const stageLots = filteredLots.filter((l) => l.current_stage === stage.id);
              return (
                <div key={stage.id} className="glass p-3 space-y-2.5 min-h-[240px]">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <span className="text-xs font-medium uppercase tracking-wider text-white/80">
                      {stage.label}
                    </span>
                    <Badge variant="secondary">{stageLots.length}</Badge>
                  </div>
                  <div className="space-y-2">
                    {stageLots.map((lot) => {
                      const loc = state.locations.find((l) => l.id === lot.current_location_id);
                      const age = daysSince(lot.updated_at);
                      return (
                        <button
                          key={lot.id}
                          type="button"
                          onClick={() => setDetailLotId(lot.id)}
                          className="w-full rounded-2xl border border-white/12 bg-white/[0.05] p-3 text-left transition-colors hover:border-[#FF8A3D]/50 hover:bg-[#E65100]/12 cursor-pointer space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#FF8A3D]">
                              {lot.lot_number}
                            </span>
                            <StatusBadge status={lot.status} />
                          </div>
                          <div className="text-sm font-medium text-white">
                            {formatMeters(lot.current_meters)}
                          </div>
                          <div className="text-xs text-white/65 truncate">{loc?.name ?? "—"}</div>
                          <div className="pt-1">{agingBucketBadge(age)}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        {/* TABLE VIEW */}
        <TabsContent value="table">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Lot</TableHead>
                    <TableHead>PI / Article</TableHead>
                    <TableHead>Current Location</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead>Current Meters</TableHead>
                    <TableHead>Age</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLots.map((lot) => {
                    const pi = state.pis.find((p) => p.id === lot.pi_id);
                    const art = state.articles.find((a) => a.id === lot.article_id);
                    const loc = state.locations.find((l) => l.id === lot.current_location_id);
                    return (
                      <TableRow key={lot.id}>
                        <TableCell className="font-medium text-[#FF8A3D]">
                          {lot.lot_number}
                        </TableCell>
                        <TableCell>
                          <div>{pi?.pi_number}</div>
                          <div className="text-xs text-white/60">{art?.article_number}</div>
                        </TableCell>
                        <TableCell>{loc?.name}</TableCell>
                        <TableCell className="capitalize">{lot.current_stage}</TableCell>
                        <TableCell>{formatMeters(lot.current_meters)}</TableCell>
                        <TableCell>{agingBucketBadge(daysSince(lot.updated_at))}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setDetailLotId(lot.id)}
                          >
                            Timeline
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* VENDOR LEDGER */}
        <TabsContent value="ledger" className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                exportRowsToCsv(
                  "aarupadai-vendor-fabric-ledger.csv",
                  [
                    "Vendor",
                    "Lot",
                    "Grade",
                    "Sent (m)",
                    "Received (m)",
                    "Rejected (m)",
                    "Pending (m)",
                    "Age (days)",
                    "Est Value (INR)",
                  ],
                  vendorBalances.map((r) => [
                    r.vendor_name,
                    r.lot_number,
                    r.grade,
                    r.meters_sent,
                    r.meters_received,
                    r.meters_rejected,
                    r.meters_pending,
                    r.age_days,
                    r.estimated_value,
                  ]),
                )
              }
            >
              <Download className="h-4 w-4" />
              Export Ledger CSV
            </Button>
          </div>
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Lot / Grade</TableHead>
                    <TableHead>Sent</TableHead>
                    <TableHead>Received</TableHead>
                    <TableHead>Pending</TableHead>
                    <TableHead>Est. Value</TableHead>
                    <TableHead>Aging</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendorBalances.map((row) => (
                    <TableRow key={`${row.vendor_id}-${row.lot_id}`}>
                      <TableCell className="font-medium">{row.vendor_name}</TableCell>
                      <TableCell>
                        {row.lot_number} • Grade {row.grade}
                      </TableCell>
                      <TableCell>{formatMeters(row.meters_sent)}</TableCell>
                      <TableCell>{formatMeters(row.meters_received)}</TableCell>
                      <TableCell className="font-medium text-[#FF8A3D]">
                        {formatMeters(row.meters_pending)}
                      </TableCell>
                      <TableCell>{formatINR(row.estimated_value)}</TableCell>
                      <TableCell>{agingBucketBadge(row.age_days)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SHORTAGE REGISTER */}
        <TabsContent value="shortages">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor / Lot</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Shortage</TableHead>
                    <TableHead>Claim Value</TableHead>
                    <TableHead>Debit Note</TableHead>
                    <TableHead>Status</TableHead>
                    {canEditShortage && <TableHead className="text-right">Update</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.shortages.map((s) => {
                    const vendor = state.vendors.find((v) => v.id === s.vendor_id);
                    const lot = state.fabricLots.find((l) => l.id === s.lot_id);
                    return (
                      <TableRow key={s.id}>
                        <TableCell>
                          <div className="font-medium">{vendor?.name}</div>
                          <div className="text-xs text-white/60">{lot?.lot_number}</div>
                        </TableCell>
                        <TableCell className="capitalize text-xs">
                          {s.source.replace(/_/g, " ")}
                        </TableCell>
                        <TableCell className="text-red-300 font-medium">
                          {formatMeters(s.short_meters)} ({s.short_percent}%)
                        </TableCell>
                        <TableCell>{formatINR(s.amount)}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {s.debit_note_no ?? "Pending DN"}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={s.status} />
                        </TableCell>
                        {canEditShortage && (
                          <TableCell className="text-right">
                            <Select
                              value={s.status}
                              onValueChange={(val) => {
                                if (!user) return;
                                updateShortageStatus(
                                  user,
                                  s.id,
                                  val as ShortageStatus,
                                  s.debit_note_no ?? `AE-DN-${Date.now().toString().slice(-4)}`,
                                  s.notes,
                                );
                                toast.success("Shortage register updated");
                              }}
                            >
                              <SelectTrigger className="h-8 w-32 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="open">Open</SelectItem>
                                <SelectItem value="claimed">Claimed</SelectItem>
                                <SelectItem value="settled">Settled</SelectItem>
                                <SelectItem value="written_off">Written Off</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dispatch to Vendor Dialog (Stepper-only, zero free-text typing) */}
      <Dialog open={dispatchOpen} onOpenChange={setDispatchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-[#FF8A3D]" />
              Dispatch Fabric to Vendor
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs text-white/70">Approved PO</label>
              <Select value={selectedPoId} onValueChange={setSelectedPoId}>
                <SelectTrigger className="h-12">
                  <SelectValue placeholder="Choose approved PO..." />
                </SelectTrigger>
                <SelectContent>
                  {approvedProcessingPos.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.po_number} ({state.vendors.find((v) => v.id === p.vendor_id)?.name})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/70">Fabric Lot</label>
              <Select value={selectedLotId} onValueChange={setSelectedLotId}>
                <SelectTrigger className="h-12">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NEW">Create New Lot (AE-L-...)</SelectItem>
                  {state.fabricLots.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.lot_number} ({formatMeters(l.current_meters)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/70">Destination Processor / Unit</label>
              <Select value={toLocationId} onValueChange={setToLocationId}>
                <SelectTrigger className="h-12">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {state.locations
                    .filter((l) => l.type !== "godown")
                    .map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        {l.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/70">Meters to Dispatch</label>
              <NumberStepper value={dispatchMeters} onChange={setDispatchMeters} step={50} unit="m" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-white/70">Pieces / Rolls</label>
                <NumberStepper value={dispatchPieces} onChange={setDispatchPieces} step={1} unit="pcs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-white/70">Grade</label>
                <Select value={dispatchGrade} onValueChange={setDispatchGrade}>
                  <SelectTrigger className="h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {state.fabricGrades.map((g) => (
                      <SelectItem key={g.id} value={g.code}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button size="touch" className="w-full" onClick={handleDispatch}>
              Create Dispatch & Generate Challan QR
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delivery Challan PDF / QR Modal */}
      <Dialog open={Boolean(challanModal)} onOpenChange={(o) => !o && setChallanModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delivery Challan Generated</DialogTitle>
          </DialogHeader>
          {challanModal && (
            <div className="print-sheet space-y-4 rounded-2xl bg-white p-5 text-black">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-bold text-[#E65100]">AARUPADAI EXPORT</div>
                  <div className="text-lg font-bold">{challanModal.movement.challan_code}</div>
                  <div className="text-xs">Lot: {challanModal.lot.lot_number}</div>
                </div>
                <QrCodeCanvas
                  value={`${challanModal.movement.challan_code}|${challanModal.lot.lot_number}`}
                  size={84}
                />
              </div>
              <div className="text-xs space-y-1 border-t border-black/15 pt-3">
                <div>
                  <strong>To:</strong>{" "}
                  {state.locations.find((l) => l.id === challanModal.movement.to_location_id)?.name}
                </div>
                <div>
                  <strong>Quantity:</strong> {formatMeters(challanModal.movement.meters)} (
                  {challanModal.movement.pieces} rolls)
                </div>
                <div>
                  <strong>Date:</strong> {formatDateIST(challanModal.movement.dispatched_at)}
                </div>
              </div>
              <Button className="no-print w-full" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print Delivery Challan
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Lot Detail Vertical Timeline & Meter Loss Sheet */}
      <Sheet open={Boolean(detailLot)} onOpenChange={(o) => !o && setDetailLotId(null)}>
        <SheetContent className="sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Lot Timeline: {detailLot?.lot_number}</SheetTitle>
          </SheetHeader>
          {detailLot && (
            <div className="mt-5 space-y-5">
              {(() => {
                const sentTotal = sum2(
                  detailMovements
                    .filter((m) => m.movement_type === "dispatch")
                    .map((m) => m.meters),
                );
                const recvTotal = sum2(
                  detailMovements
                    .filter((m) => m.movement_type === "receive" && m.from_location_id !== "loc-akana")
                    .map((m) => m.meters),
                );
                const loss = sentTotal > 0 && recvTotal > 0 ? sub2(sentTotal, recvTotal) : 0;
                const lossPct = sentTotal > 0 ? round2((loss / sentTotal) * 100) : 0;
                return (
                  <div className={loss > 0 ? "glass-danger p-4" : "glass-orange p-4"}>
                    <div className="text-xs uppercase tracking-wider text-white/75">
                      Running Meter Loss Summary
                    </div>
                    <div className="mt-1 text-lg font-medium text-white">
                      {sentTotal > 0 ? `Sent ${formatMeters(sentTotal)}` : `Initial ${formatMeters(detailLot.initial_meters)}`}
                      {recvTotal > 0 && ` → Received ${formatMeters(recvTotal)}`}
                    </div>
                    {loss > 0 && (
                      <div className="mt-1 text-sm font-semibold text-red-200">
                        Shortage: {formatMeters(loss)} ({lossPct}%)
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="space-y-3 border-l-2 border-[#E65100]/50 pl-4">
                {detailMovements.map((mov) => {
                  const fromName =
                    state.locations.find((l) => l.id === mov.from_location_id)?.name ??
                    mov.from_location_id;
                  const toName =
                    state.locations.find((l) => l.id === mov.to_location_id)?.name ??
                    mov.to_location_id;
                  return (
                    <div key={mov.id} className="glass p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase text-[#FF8A3D]">
                          {mov.movement_type} • {mov.challan_code ?? mov.id}
                        </span>
                        <StatusBadge status={mov.status} />
                      </div>
                      <div className="text-sm font-medium">
                        {fromName} → {toName} ({formatMeters(mov.meters)})
                      </div>
                      <div className="flex items-center justify-between text-xs text-white/60">
                        <span>{formatDateTimeIST(mov.dispatched_at)}</span>
                        {mov.status === "in_transit" && canDispatch && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              if (!user) return;
                              markMovementReceived(user, mov.id);
                              toast.success("Movement marked received");
                            }}
                          >
                            Mark Received
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
