import React, { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  Database,
  Download,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import {
  daysSince,
  exportRowsToCsv,
  formatDateTimeIST,
  formatMeters,
  round2,
  sub2,
} from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";
import { APP_ROLES, type AppRole, type ToleranceScope } from "@/lib/types";

export function AdminPage({ defaultTab = "users" }: { defaultTab?: string }) {
  const { user, hasRole } = useAuth();
  const {
    state,
    assignUserRoles,
    toggleUserActive,
    inviteUserByEmail,
    upsertTolerance,
    updateVerificationSettings,
    updateNumberingSettings,
    updateCompanyProfile,
    loadDemoData,
    clearDemoOperationalData,
  } = useErpStore();

  const isOwner = hasRole("owner");

  // Users & Roles state
  const [roleDialogUserId, setRoleDialogUserId] = useState<string | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<AppRole[]>([]);
  const [roleReason, setRoleReason] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<AppRole>("store");

  // Tolerance Calculator
  const [calcSent, setCalcSent] = useState(10000);
  const [calcRecv, setCalcRecv] = useState(9900);
  const [newTolScope, setNewTolScope] = useState<ToleranceScope>("vendor");
  const [newTolVendorId, setNewTolVendorId] = useState(state.vendors[0]?.id ?? "");
  const [newTolPct, setNewTolPct] = useState(1.0);
  const [newTolMeters, setNewTolMeters] = useState(30);

  // Audit filter
  const [auditSearch, setAuditSearch] = useState("");
  const [diffEntryId, setDiffEntryId] = useState<string | null>(null);

  // Company & Numbering local state
  const [verSettings, setVerSettings] = useState(state.verificationSettings);
  const [numSettings, setNumSettings] = useState(state.numberingSettings);
  const [company, setCompany] = useState(state.companyProfile);

  const deniedBills = state.bills.filter(
    (b) => b.status === "denied" || b.status === "verified_fail",
  );
  const overrideBills = state.bills.filter((b) => b.status === "override_requested");

  const globalTol =
    state.toleranceSettings.find((t) => t.scope === "global") ?? state.toleranceSettings[0];
  const calcDiff = Math.abs(sub2(calcRecv, calcSent));
  const calcPct = calcSent > 0 ? round2((calcDiff / calcSent) * 100) : 0;
  const calcPasses =
    globalTol != null &&
    (globalTol.rule_mode === "both"
      ? calcPct <= globalTol.percent_tolerance && calcDiff <= globalTol.meter_tolerance
      : calcPct <= globalTol.percent_tolerance || calcDiff <= globalTol.meter_tolerance);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return state.auditLog;
    return state.auditLog.filter(
      (a) =>
        a.user_name.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.entity_id.toLowerCase().includes(q),
    );
  }, [state.auditLog, auditSearch]);

  const diffEntry = state.auditLog.find((a) => a.id === diffEntryId) ?? null;

  const successRate =
    state.systemHealth.extraction_attempts_7d > 0
      ? round2(
          (state.systemHealth.extraction_success_7d / state.systemHealth.extraction_attempts_7d) *
            100,
        )
      : 100;

  const downloadBackupBundle = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aarupadai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Full JSON backup downloaded");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration & Governance"
        title="Admin Control Panel"
        subtitle="Users, tolerance rules, gate settings, denied bill queues, immutable audit log, and system health."
      />

      {/* System Health Card */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="AI Extraction Success (7d)"
          value={`${successRate}%`}
          sublabel={`${state.systemHealth.extraction_success_7d} of ${state.systemHealth.extraction_attempts_7d} extractions`}
          icon={Activity}
          highlight="success"
        />
        <StatCard
          label="Avg Processing Time"
          value={`${state.systemHealth.avg_processing_ms} ms`}
          sublabel="Image upload -> 4-check gate"
          icon={RefreshCw}
          highlight="orange"
        />
        <StatCard
          label="Failed Extractions (7d)"
          value={state.systemHealth.failed_extractions_7d}
          sublabel="Blurry / timeout / retries"
          icon={ShieldAlert}
          highlight={state.systemHealth.failed_extractions_7d > 0 ? "warning" : "default"}
        />
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          <TabsTrigger value="users">Users & Roles ({state.users.length})</TabsTrigger>
          <TabsTrigger value="denied">
            Denied Bills <Badge variant="destructive">{deniedBills.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="overrides">
            Overrides <Badge variant="warning">{overrideBills.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="master">Master Data</TabsTrigger>
          <TabsTrigger value="tolerance">Tolerance Rules</TabsTrigger>
          <TabsTrigger value="verification">Verification</TabsTrigger>
          <TabsTrigger value="numbering">Numbering</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
          <TabsTrigger value="company">Company</TabsTrigger>
          <TabsTrigger value="data">Data Tools</TabsTrigger>
        </TabsList>

        {/* 1. USERS & ROLES */}
        <TabsContent value="users" className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Invite User by Email
            </Button>
          </div>
          <Card>
            <CardContent className="pt-6 space-y-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Member</TableHead>
                    <TableHead>Roles</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Login / Activity</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="font-medium">{u.full_name}</div>
                        <div className="text-xs text-white/60">{u.email}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {u.roles.length === 0 ? (
                            <Badge variant="warning">Pending Approval</Badge>
                          ) : (
                            u.roles.map((r) => (
                              <Badge key={r} className="uppercase">
                                {r}
                              </Badge>
                            ))
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={u.is_active ? "active" : "cancelled"}
                          label={u.is_active ? "Active" : "Deactivated"}
                        />
                      </TableCell>
                      <TableCell className="text-xs text-white/70">
                        {formatDateTimeIST(u.last_login_at)}
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setRoleDialogUserId(u.id);
                            setSelectedRoles(u.roles);
                            setRoleReason("");
                          }}
                        >
                          Roles
                        </Button>
                        <Button
                          size="sm"
                          variant={u.is_active ? "destructive" : "outline"}
                          disabled={u.id === user?.id}
                          onClick={() => {
                            if (!user) return;
                            toggleUserActive(user, u.id, !u.is_active);
                            toast.success(
                              u.is_active ? "User deactivated and blocked" : "User activated",
                            );
                          }}
                        >
                          {u.is_active ? "Deactivate" : "Activate"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="space-y-2 border-t border-white/10 pt-4">
                <div className="text-xs font-medium uppercase tracking-wider text-white/65">
                  Role Change History
                </div>
                {state.roleHistory.slice(0, 6).map((rh) => (
                  <div
                    key={rh.id}
                    className="flex flex-wrap justify-between rounded-xl bg-white/[0.03] px-3 py-2 text-xs"
                  >
                    <span>
                      <strong>{rh.changed_by}</strong> updated{" "}
                      {state.users.find((u) => u.id === rh.user_id)?.full_name ?? rh.user_id}: [
                      {rh.previous_roles.join(",") || "none"}] → [
                      {rh.new_roles.join(",") || "none"}]
                    </span>
                    <span className="text-white/55">{formatDateTimeIST(rh.created_at)}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 7a. DENIED BILLS QUEUE */}
        <TabsContent value="denied">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Age</TableHead>
                    <TableHead>Failed Reasons</TableHead>
                    <TableHead className="text-right">Fix</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deniedBills.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-medium">{b.invoice_number ?? b.id}</TableCell>
                      <TableCell>{b.supplier_name_raw}</TableCell>
                      <TableCell>{daysSince(b.received_at)}d</TableCell>
                      <TableCell className="text-xs text-red-200">
                        {b.checks
                          .filter((c) => c.result === "fail")
                          .map((c) => c.message_en)
                          .join("; ")}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link to="/bills/$billId" params={{ billId: b.id }}>
                          <Button size="sm">Fix Root Cause</Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 7b. OVERRIDE REQUESTS QUEUE */}
        <TabsContent value="overrides">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Admin Reason</TableHead>
                    <TableHead className="text-right">Owner Decision</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overrideBills.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-medium text-[#FF8A3D]">
                        {b.invoice_number ?? b.id}
                      </TableCell>
                      <TableCell>{b.supplier_name_raw}</TableCell>
                      <TableCell className="text-xs">{b.override_request_reason}</TableCell>
                      <TableCell className="text-right">
                        <Link to="/bills/$billId" params={{ billId: b.id }}>
                          <Button size="sm" variant={isOwner ? "default" : "secondary"}>
                            {isOwner ? "Review Override" : "View"}
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. MASTER DATA */}
        <TabsContent value="master">
          <Card>
            <CardContent className="pt-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-medium">Master Data Directory</h3>
                <p className="text-xs text-white/65">
                  {state.vendors.length} vendors • {state.locations.length} locations •{" "}
                  {state.items.length} items • {state.pis.length} PIs • {state.articles.length}{" "}
                  articles
                </p>
              </div>
              <Link to="/vendors">
                <Button>Open Master Data Manager</Button>
              </Link>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. TOLERANCE RULES */}
        <TabsContent value="tolerance" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Active Tolerance Rules</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {state.toleranceSettings.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl bg-white/[0.04] p-3 text-xs"
                >
                  <div>
                    <div className="font-medium uppercase text-[#FF8A3D]">{t.scope}</div>
                    <div className="text-white/70">
                      {t.vendor_id
                        ? state.vendors.find((v) => v.id === t.vendor_id)?.name
                        : "All Vendors & Items"}
                    </div>
                  </div>
                  <div className="text-right font-medium">
                    ±{t.percent_tolerance}% / ±{t.meter_tolerance} m ({t.rule_mode})
                  </div>
                </div>
              ))}
              {isOwner && (
                <div className="border-t border-white/10 pt-3 space-y-2">
                  <div className="text-xs font-medium">Add / Override Tolerance</div>
                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      value={newTolScope}
                      onValueChange={(v) => setNewTolScope(v as ToleranceScope)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="global">Global</SelectItem>
                        <SelectItem value="vendor">Vendor</SelectItem>
                      </SelectContent>
                    </Select>
                    {newTolScope === "vendor" && (
                      <Select value={newTolVendorId} onValueChange={setNewTolVendorId}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {state.vendors.map((v) => (
                            <SelectItem key={v.id} value={v.id}>
                              {v.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <Input
                      type="number"
                      step="0.1"
                      value={newTolPct}
                      onChange={(e) => setNewTolPct(Number(e.target.value))}
                      placeholder="%"
                    />
                    <Input
                      type="number"
                      value={newTolMeters}
                      onChange={(e) => setNewTolMeters(Number(e.target.value))}
                      placeholder="Meters"
                    />
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      if (!user) return;
                      upsertTolerance(user, {
                        scope: newTolScope,
                        vendor_id: newTolScope === "vendor" ? newTolVendorId : null,
                        item_id: null,
                        percent_tolerance: newTolPct,
                        meter_tolerance: newTolMeters,
                        rule_mode: "either",
                        active: true,
                      });
                      toast.success("Tolerance rule saved");
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Save Tolerance Rule
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="glass-orange">
            <CardHeader>
              <CardTitle>Live Tolerance Calculator</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-white/75">Sent (m)</label>
                  <Input
                    type="number"
                    value={calcSent}
                    onChange={(e) => setCalcSent(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-white/75">Received (m)</label>
                  <Input
                    type="number"
                    value={calcRecv}
                    onChange={(e) => setCalcRecv(Number(e.target.value) || 0)}
                  />
                </div>
              </div>
              <div className={calcPasses ? "glass-success p-4" : "glass-danger p-4"}>
                <div className="text-sm font-medium">
                  Sent {formatMeters(calcSent)}, received {formatMeters(calcRecv)}:{" "}
                  <strong>{calcPasses ? "PASS" : "FAIL"}</strong> at {calcPct}% ({formatMeters(calcDiff)})
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. VERIFICATION SETTINGS (Owner-only) */}
        <TabsContent value="verification">
          <Card>
            <CardHeader>
              <CardTitle>Verification Gate Controls (Owner-Only)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isOwner && (
                <div className="glass-warning p-3 text-xs">
                  View-only: Only the Owner can disable or tune automated gate checks.
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                {(
                  [
                    ["check_po_authorization", "Check 1: PO & Authorization"],
                    ["check_math_tally", "Check 2: Math & Handwritten Tally"],
                    ["check_tolerance", "Check 3: Quantity Tolerance"],
                    ["check_location_transit", "Check 4: Location / Transit"],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between rounded-xl border border-white/12 bg-white/[0.04] p-3 cursor-pointer"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      disabled={!isOwner}
                      checked={verSettings[key]}
                      onChange={(e) =>
                        setVerSettings({ ...verSettings, [key]: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#E65100]"
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-white/75">
                    Confidence Threshold ({Math.round(verSettings.confidence_threshold * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="0.95"
                    step="0.05"
                    disabled={!isOwner}
                    value={verSettings.confidence_threshold}
                    onChange={(e) =>
                      setVerSettings({
                        ...verSettings,
                        confidence_threshold: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#E65100]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-white/75">Minimum Photos Required</label>
                  <Input
                    type="number"
                    min={1}
                    max={6}
                    disabled={!isOwner}
                    value={verSettings.min_photos_required}
                    onChange={(e) =>
                      setVerSettings({
                        ...verSettings,
                        min_photos_required: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                  />
                </div>
              </div>
              {isOwner && (
                <Button
                  onClick={() => {
                    if (!user) return;
                    updateVerificationSettings(user, verSettings);
                    toast.success("Verification gate settings saved");
                  }}
                >
                  Save Gate Settings
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 5. NUMBERING SETTINGS */}
        <TabsContent value="numbering">
          <Card>
            <CardContent className="pt-6 space-y-4 max-w-md">
              <div className="space-y-1">
                <label className="text-xs text-white/75">PO Prefix</label>
                <Input
                  value={numSettings.po_prefix}
                  onChange={(e) =>
                    setNumSettings({ ...numSettings, po_prefix: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-white/75">Financial Year Start Month (4 = April)</label>
                <Input
                  type="number"
                  min={1}
                  max={12}
                  value={numSettings.fy_start_month}
                  onChange={(e) =>
                    setNumSettings({
                      ...numSettings,
                      fy_start_month: Number(e.target.value) || 4,
                    })
                  }
                />
              </div>
              <Button
                onClick={() => {
                  if (!user) return;
                  updateNumberingSettings(user, numSettings);
                  toast.success("Numbering settings saved");
                }}
              >
                Save Numbering
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 6. IMMUTABLE AUDIT LOG */}
        <TabsContent value="audit" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Input
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Search user, action, entity..."
              className="max-w-sm"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                exportRowsToCsv(
                  "aarupadai-audit-log.csv",
                  ["Time", "User", "Action", "Entity Type", "Entity", "Summary"],
                  filteredAudit.map((a) => [
                    a.created_at,
                    a.user_name,
                    a.action,
                    a.entity_type,
                    a.entity_id,
                    a.details.summary ?? "",
                  ]),
                )
              }
            >
              <Download className="h-4 w-4" />
              Export Audit CSV
            </Button>
          </div>
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Entity</TableHead>
                    <TableHead>Summary</TableHead>
                    <TableHead className="text-right">Diff</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAudit.slice(0, 40).map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="text-xs text-white/65">
                        {formatDateTimeIST(a.created_at)}
                      </TableCell>
                      <TableCell className="font-medium">{a.user_name}</TableCell>
                      <TableCell>
                        <Badge variant={a.details.override ? "warning" : "secondary"}>
                          {a.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{a.entity_id}</TableCell>
                      <TableCell className="text-xs text-white/75">
                        {a.details.summary ?? "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {(a.details.before !== undefined || a.details.after !== undefined) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setDiffEntryId(a.id)}
                          >
                            JSON Diff
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 8. COMPANY PROFILE */}
        <TabsContent value="company">
          <Card>
            <CardContent className="pt-6 space-y-3 max-w-lg">
              <Input
                value={company.legal_name}
                onChange={(e) => setCompany({ ...company, legal_name: e.target.value })}
                placeholder="Legal Company Name"
              />
              <Input
                value={company.gstin}
                onChange={(e) => setCompany({ ...company, gstin: e.target.value.toUpperCase() })}
                placeholder="Company GSTIN"
              />
              <Input
                value={company.address}
                onChange={(e) => setCompany({ ...company, address: e.target.value })}
                placeholder="Address"
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={company.city}
                  onChange={(e) => setCompany({ ...company, city: e.target.value })}
                  placeholder="City"
                />
                <Input
                  value={company.state}
                  onChange={(e) => setCompany({ ...company, state: e.target.value })}
                  placeholder="State"
                />
              </div>
              <Button
                onClick={() => {
                  if (!user) return;
                  updateCompanyProfile(user, company);
                  toast.success("Company profile updated");
                }}
              >
                Save Company Profile
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 9. DATA TOOLS */}
        <TabsContent value="data">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (!user) return;
                    loadDemoData(user);
                    toast.success("Karur textile demo dataset loaded");
                  }}
                >
                  <Database className="h-4 w-4" />
                  Load Demo Data
                </Button>
                {isOwner && (
                  <>
                    <Button
                      variant="destructive"
                      onClick={() => {
                        if (!user) return;
                        clearDemoOperationalData(user);
                        toast.info("Cleared operational demo data");
                      }}
                    >
                      Clear Operational Demo Data
                    </Button>
                    <Button variant="outline" onClick={downloadBackupBundle}>
                      <Download className="h-4 w-4" />
                      Download Full JSON Backup
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Role Assignment Dialog */}
      <Dialog open={Boolean(roleDialogUserId)} onOpenChange={(o) => !o && setRoleDialogUserId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Roles</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {APP_ROLES.map((r) => {
                const active = selectedRoles.includes(r);
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() =>
                      setSelectedRoles((prev) =>
                        prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
                      )
                    }
                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium uppercase cursor-pointer ${
                      active
                        ? "border-[#FF8A3D] bg-[#E65100]/30 text-white"
                        : "border-white/15 bg-white/[0.04] text-white/70"
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
            <Input
              value={roleReason}
              onChange={(e) => setRoleReason(e.target.value)}
              placeholder="Reason for role update"
            />
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRoleDialogUserId(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!user || !roleDialogUserId) return;
                assignUserRoles(user, roleDialogUserId, selectedRoles, roleReason);
                toast.success("Roles updated and logged");
                setRoleDialogUserId(null);
              }}
            >
              Save Roles
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite User Dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite User by Email</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Full Name"
            />
            <Input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="staff@aarupadaiexports.in"
            />
            <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as AppRole)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {APP_ROLES.map((r) => (
                  <SelectItem key={r} value={r} className="uppercase">
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!user || !inviteName.trim() || !inviteEmail.trim()) return;
                try {
                  inviteUserByEmail(user, inviteName, inviteEmail, [inviteRole]);
                  toast.success(`Invited ${inviteEmail}`);
                  setInviteOpen(false);
                  setInviteName("");
                  setInviteEmail("");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Invite failed");
                }
              }}
            >
              Send Invite
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Audit JSON Diff Modal */}
      <Dialog open={Boolean(diffEntry)} onOpenChange={(o) => !o && setDiffEntryId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Audit JSON Diff — {diffEntry?.action}</DialogTitle>
          </DialogHeader>
          {diffEntry && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="rounded-xl bg-black/50 p-3 overflow-auto max-h-60">
                <div className="text-white/55 mb-1">BEFORE</div>
                <pre>{JSON.stringify(diffEntry.details.before ?? null, null, 2)}</pre>
              </div>
              <div className="rounded-xl bg-black/50 p-3 overflow-auto max-h-60">
                <div className="text-[#FF8A3D] mb-1">AFTER</div>
                <pre>{JSON.stringify(diffEntry.details.after ?? null, null, 2)}</pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
