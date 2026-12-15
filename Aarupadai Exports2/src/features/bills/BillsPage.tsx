import React, { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Camera, QrCode, Search } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { formatDateIST, formatINR, formatMeters } from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";

export function BillsPage() {
  const { user, roles, hasRole } = useAuth();
  const { state } = useErpStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const isStoreOnly =
    roles.includes("store") && !roles.includes("owner") && !roles.includes("admin");

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.bills.filter((b) => {
      if (isStoreOnly && user && b.received_by !== user.id) return false;
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (b.invoice_number ?? "").toLowerCase().includes(q) ||
        b.supplier_name_raw.toLowerCase().includes(q) ||
        (b.po_number_raw ?? "").toLowerCase().includes(q) ||
        (b.verification_code ?? "").toLowerCase().includes(q)
      );
    });
  }, [state.bills, isStoreOnly, user, statusFilter, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Invoice & Challan Registry"
        title="Bills"
        subtitle="Search by invoice number, vendor, PO number, or QR verification code."
        actions={
          <>
            <Link to="/scan">
              <Button variant="secondary">
                <QrCode className="h-4 w-4 text-[#FF8A3D]" />
                Scan QR
              </Button>
            </Link>
            {hasRole(["owner", "admin", "store"]) && (
              <Link to="/receive">
                <Button>
                  <Camera className="h-4 w-4" />
                  Receive Bill
                </Button>
              </Link>
            )}
          </>
        }
      />

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice, vendor, PO, QR code (e.g. AE-B-000101)..."
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-52">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="accepted">Accepted</SelectItem>
            <SelectItem value="denied">Denied</SelectItem>
            <SelectItem value="override_requested">Override Requested</SelectItem>
            <SelectItem value="override_approved">Override Approved</SelectItem>
            <SelectItem value="verified_pass">Verified Pass</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice / QR Code</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>PO Number</TableHead>
                <TableHead>Meters</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Gate Status</TableHead>
                <TableHead>QC</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredBills.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>
                    <Link
                      to="/bills/$billId"
                      params={{ billId: b.id }}
                      className="font-medium text-[#FF8A3D] hover:underline"
                    >
                      {b.invoice_number ?? b.id}
                    </Link>
                    <div className="text-xs text-white/55">
                      {b.verification_code ?? "No QR"} • {formatDateIST(b.received_at)}
                    </div>
                  </TableCell>
                  <TableCell>{b.supplier_name_raw}</TableCell>
                  <TableCell className="text-xs">{b.po_number_raw ?? "—"}</TableCell>
                  <TableCell>{formatMeters(b.stated_total_meters ?? 0)}</TableCell>
                  <TableCell>{b.amount != null ? formatINR(b.amount) : "—"}</TableCell>
                  <TableCell>
                    <StatusBadge status={b.status} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={b.qc_status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Link to="/bills/$billId" params={{ billId: b.id }}>
                      <Button size="sm" variant="secondary">
                        Inspect
                      </Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
