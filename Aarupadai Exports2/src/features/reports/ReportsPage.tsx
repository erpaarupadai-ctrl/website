import React, { useState } from "react";
import { Download, Printer } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { exportRowsToCsv, formatDateIST, formatINR, formatMeters, sum2 } from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";

export function ReportsPage() {
  const { state, vendorBalances } = useErpStore();
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const inRange = (iso: string | null) => {
    if (!iso) return true;
    const day = iso.slice(0, 10);
    if (fromDate && day < fromDate) return false;
    if (toDate && day > toDate) return false;
    return true;
  };

  const deniedBills = state.bills.filter(
    (b) => (b.status === "denied" || b.status === "verified_fail") && inRange(b.received_at),
  );
  const overrideLogs = state.auditLog.filter(
    (a) => (a.action.includes("override") || a.details.override) && inRange(a.created_at),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audit & Analytics"
        title="Reports"
        subtitle="6 operational reports with date filtering, CSV download, and print-ready PDF output."
        actions={
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print / PDF
          </Button>
        }
      />

      <div className="no-print flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-xs text-white/70">
          <span>From</span>
          <Input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-40"
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-white/70">
          <span>To</span>
          <Input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-40"
          />
        </div>
      </div>

      <Tabs defaultValue="shortage">
        <TabsList>
          <TabsTrigger value="shortage">1. Vendor Shortage</TabsTrigger>
          <TabsTrigger value="aging">2. Pending Fabric Aging</TabsTrigger>
          <TabsTrigger value="denied">3. Denied Bills</TabsTrigger>
          <TabsTrigger value="overrides">4. Overrides Log</TabsTrigger>
          <TabsTrigger value="po">5. PO Fulfilment</TabsTrigger>
          <TabsTrigger value="payments">6. Payments Released</TabsTrigger>
        </TabsList>

        <TabsContent value="shortage" className="space-y-3">
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                exportRowsToCsv(
                  "report-vendor-shortages.csv",
                  ["Vendor", "Short Meters", "Short %", "Claim Amount", "Status"],
                  state.shortages.map((s) => [
                    state.vendors.find((v) => v.id === s.vendor_id)?.name ?? s.vendor_id,
                    s.short_meters,
                    s.short_percent,
                    s.amount,
                    s.status,
                  ]),
                )
              }
            >
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Shortage</TableHead>
                    <TableHead>Value</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.shortages.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>
                        {state.vendors.find((v) => v.id === s.vendor_id)?.name}
                      </TableCell>
                      <TableCell className="text-red-300">
                        {formatMeters(s.short_meters)} ({s.short_percent}%)
                      </TableCell>
                      <TableCell>{formatINR(s.amount)}</TableCell>
                      <TableCell>
                        <StatusBadge status={s.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="aging">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Lot</TableHead>
                    <TableHead>Pending (m)</TableHead>
                    <TableHead>Age (days)</TableHead>
                    <TableHead>Est. Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendorBalances.map((r) => (
                    <TableRow key={`${r.vendor_id}-${r.lot_id}`}>
                      <TableCell>{r.vendor_name}</TableCell>
                      <TableCell>{r.lot_number}</TableCell>
                      <TableCell>{formatMeters(r.meters_pending)}</TableCell>
                      <TableCell>{r.age_days} days</TableCell>
                      <TableCell>{formatINR(r.estimated_value)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="denied">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Reasons</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deniedBills.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell>{b.invoice_number ?? b.id}</TableCell>
                      <TableCell>{b.supplier_name_raw}</TableCell>
                      <TableCell>{formatDateIST(b.received_at)}</TableCell>
                      <TableCell className="text-xs text-red-200">
                        {b.checks
                          .filter((c) => c.result === "fail")
                          .map((c) => c.message_en)
                          .join("; ")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="overrides">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Bill / Entity</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overrideLogs.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>{a.user_name}</TableCell>
                      <TableCell>{a.action}</TableCell>
                      <TableCell>{a.entity_id}</TableCell>
                      <TableCell className="text-xs">{a.details.reason ?? a.details.summary}</TableCell>
                      <TableCell>{formatDateIST(a.created_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="po">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>PO</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Ordered (m)</TableHead>
                    <TableHead>Received (m)</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.purchaseOrders.map((po) => {
                    const ordered = sum2(po.items.map((i) => i.ordered_qty));
                    const rec = sum2(
                      state.bills
                        .filter((b) => b.po_id === po.id && (b.status === "accepted" || b.status === "override_approved"))
                        .map((b) => b.stated_total_meters ?? 0),
                    );
                    return (
                      <TableRow key={po.id}>
                        <TableCell>{po.po_number}</TableCell>
                        <TableCell>{state.vendors.find((v) => v.id === po.vendor_id)?.name}</TableCell>
                        <TableCell>{formatMeters(ordered)}</TableCell>
                        <TableCell>{formatMeters(rec)}</TableCell>
                        <TableCell>
                          <StatusBadge status={po.status} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Net Paid</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.paymentRequests.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{p.reference_no}</TableCell>
                      <TableCell>{state.vendors.find((v) => v.id === p.vendor_id)?.name}</TableCell>
                      <TableCell>{formatINR(p.net_paid_amount)}</TableCell>
                      <TableCell>{formatDateIST(p.released_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
