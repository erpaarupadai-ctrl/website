import React, { useMemo, useRef, useState } from "react";
import { Camera, CheckCircle2, ClipboardCheck, ShieldAlert, XCircle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { NumberStepper } from "@/components/common/NumberStepper";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import {
  add2,
  compressImageFile,
  daysSince,
  formatDateIST,
  formatMeters,
  round2,
  sub2,
} from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useErpStore } from "@/lib/store/erp-store";
import type { QcInspection, QcStatus } from "@/lib/types";

const DEFECT_CHIPS = [
  "stain",
  "hole",
  "shade_variation",
  "gsm_issue",
  "width_issue",
  "print_misalignment",
  "selvedge_loose",
] as const;

export function QcPage() {
  const { user, hasRole } = useAuth();
  const { state, submitQcInspection } = useErpStore();
  const { t } = useI18n();
  const defectPhotoRef = useRef<HTMLInputElement>(null);

  const [activeQc, setActiveQc] = useState<QcInspection | null>(null);
  const [gradedA, setGradedA] = useState(0);
  const [gradedB, setGradedB] = useState(0);
  const [gradedReject, setGradedReject] = useState(0);
  const [defects, setDefects] = useState<string[]>([]);
  const [remarks, setRemarks] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);

  const queue = useMemo(() => {
    return [...state.qcInspections].sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (a.status !== "pending" && b.status === "pending") return 1;
      return a.created_at.localeCompare(b.created_at);
    });
  }, [state.qcInspections]);

  const pendingCount = state.qcInspections.filter((q) => q.status === "pending").length;
  const approvedToday = state.qcInspections.filter(
    (q) =>
      q.status === "approved" &&
      q.inspected_at &&
      formatDateIST(q.inspected_at) === formatDateIST(new Date()),
  ).length;

  const rejectionChartData = useMemo(() => {
    return state.vendors.slice(0, 5).map((v) => {
      const list = state.qcInspections.filter((q) => q.vendor_id === v.id && q.status !== "pending");
      const rec = list.reduce((acc, q) => acc + q.received_meters, 0);
      const rej = list.reduce((acc, q) => acc + q.graded_meters_reject, 0);
      return {
        vendor: v.name.split(" ")[0] ?? v.name,
        rejectionPct: rec > 0 ? round2((rej / rec) * 100) : 0,
      };
    });
  }, [state.vendors, state.qcInspections]);

  const openInspector = (qc: QcInspection) => {
    setActiveQc(qc);
    setGradedA(qc.graded_meters_a || qc.received_meters);
    setGradedB(qc.graded_meters_b || 0);
    setGradedReject(qc.graded_meters_reject || 0);
    setDefects(qc.defects);
    setRemarks(qc.remarks);
    setPhotos(qc.photos);
  };

  const sumTotal = add2(gradedA, add2(gradedB, gradedReject));
  const sumMatches = activeQc ? Math.abs(sub2(sumTotal, activeQc.received_meters)) <= 0.05 : false;

  const handleDecision = (decision: Extract<QcStatus, "approved" | "partial" | "rejected">) => {
    if (!user || !activeQc) return;
    try {
      submitQcInspection(user, {
        qcId: activeQc.id,
        decision,
        gradedA,
        gradedB,
        gradedReject,
        defects,
        remarks,
        photos,
        ownerOverride: activeQc.status === "approved" && hasRole("owner"),
      });
      toast.success(`QC ${decision.toUpperCase()} recorded & Payment Gate updated`);
      setActiveQc(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "QC submission failed");
    }
  };

  const addDefectPhoto = async (files: FileList | null) => {
    if (!files?.[0]) return;
    const comp = await compressImageFile(files[0], 1200, 0.75);
    setPhotos((prev) => [...prev, comp.dataUrl]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Floor Quality Gate"
        title={t("qc.title")}
        subtitle="Touch-first tablet grading. Payments stay locked until QC clears the lot."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Pending QC Queue"
          value={pendingCount}
          sublabel="Sorted oldest first"
          icon={ClipboardCheck}
          highlight="orange"
        />
        <StatCard
          label="Approved Today"
          value={approvedToday}
          sublabel="Cleared for payment gate"
          icon={CheckCircle2}
          highlight="success"
        />
        <Card className="p-4">
          <div className="text-xs uppercase tracking-wider text-white/65 mb-2">
            Rejection % by Vendor (30d)
          </div>
          <div className="h-24 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rejectionChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="vendor" tick={{ fill: "#fff", fontSize: 10 }} />
                <YAxis tick={{ fill: "#fff", fontSize: 10 }} width={28} />
                <Tooltip
                  contentStyle={{
                    background: "rgba(16,16,20,0.92)",
                    border: "1px solid rgba(255,255,255,0.16)",
                    borderRadius: 12,
                  }}
                />
                <Bar dataKey="rejectionPct" fill="#E65100" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* QC Queue Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {queue.length === 0 ? (
          <EmptyState title="QC queue is empty" description="Accepted bills appear here automatically." />
        ) : (
          queue.map((qc) => {
            const bill = state.bills.find((b) => b.id === qc.bill_id);
            const vendor = state.vendors.find((v) => v.id === qc.vendor_id);
            const lot = state.fabricLots.find((l) => l.id === qc.lot_id);
            const age = daysSince(qc.created_at);
            const isPriority = qc.status === "pending" && age > 2;
            return (
              <Card
                key={qc.id}
                className={isPriority ? "glass-orange" : ""}
              >
                <CardContent className="pt-6 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-medium text-[#FF8A3D]">
                          {bill?.verification_code ?? bill?.invoice_number ?? qc.id}
                        </span>
                        {isPriority && <Badge variant="destructive">Priority {age}d</Badge>}
                      </div>
                      <div className="text-sm text-white">{vendor?.name ?? bill?.supplier_name_raw}</div>
                      <div className="text-xs text-white/60">
                        Lot {lot?.lot_number ?? "—"} • {formatDateIST(qc.created_at)}
                      </div>
                    </div>
                    <StatusBadge status={qc.status} />
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-4 py-3">
                    <span className="text-xs text-white/65">Received Meters</span>
                    <span className="text-lg font-medium text-white">
                      {formatMeters(qc.received_meters)}
                    </span>
                  </div>

                  <Button
                    size="touch"
                    variant={qc.status === "pending" ? "default" : "secondary"}
                    className="w-full"
                    onClick={() => openInspector(qc)}
                  >
                    {qc.status === "pending" ? "Start Floor Inspection" : "View Inspection"}
                  </Button>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Tablet-Friendly Inspection Sheet */}
      <Sheet open={Boolean(activeQc)} onOpenChange={(o) => !o && setActiveQc(null)}>
        <SheetContent className="sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>QC Inspection</SheetTitle>
          </SheetHeader>
          {activeQc && (
            <div className="mt-5 space-y-5">
              <div className="glass-orange p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-white/75">Target Received Meters</div>
                  <div className="text-2xl font-medium text-[#FF8A3D]">
                    {formatMeters(activeQc.received_meters)}
                  </div>
                </div>
                <StatusBadge status={activeQc.status} />
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-white/75">{t("qc.grade_a")}</label>
                  <NumberStepper value={gradedA} onChange={setGradedA} step={10} unit="m" />
                </div>
                <div>
                  <label className="text-xs text-white/75">{t("qc.grade_b")}</label>
                  <NumberStepper value={gradedB} onChange={setGradedB} step={5} unit="m" />
                </div>
                <div>
                  <label className="text-xs text-white/75">{t("qc.grade_reject")}</label>
                  <NumberStepper value={gradedReject} onChange={setGradedReject} step={5} unit="m" />
                </div>
              </div>

              {!sumMatches && (
                <div className="glass-danger p-3 text-xs text-red-200 flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>
                    {t("qc.sum_mismatch")} (Current sum: {formatMeters(sumTotal)})
                  </span>
                </div>
              )}

              {/* Tappable Defect Chips */}
              <div className="space-y-2">
                <div className="text-xs uppercase tracking-wider text-white/70">{t("qc.defects")}</div>
                <div className="flex flex-wrap gap-2">
                  {DEFECT_CHIPS.map((tag) => {
                    const active = defects.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setDefects((prev) =>
                            prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag],
                          )
                        }
                        className={`min-h-[40px] rounded-full border px-3.5 text-xs font-medium capitalize cursor-pointer transition-colors ${
                          active
                            ? "border-[#FF8A3D] bg-[#E65100]/30 text-white"
                            : "border-white/15 bg-white/[0.04] text-white/75"
                        }`}
                      >
                        {tag.replace(/_/g, " ")}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <input
                  ref={defectPhotoRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => void addDefectPhoto(e.target.files)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="touch"
                  className="w-full"
                  onClick={() => defectPhotoRef.current?.click()}
                >
                  <Camera className="h-5 w-5" />
                  {t("qc.capture_defect")} ({photos.length})
                </Button>
              </div>

              <Textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Remarks (mandatory if partial or reject)"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Button
                  size="touch"
                  disabled={!sumMatches}
                  onClick={() => handleDecision("approved")}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {t("qc.approve")}
                </Button>
                <Button
                  size="touch"
                  variant="secondary"
                  disabled={!sumMatches || !remarks.trim()}
                  onClick={() => handleDecision("partial")}
                >
                  {t("qc.partial")}
                </Button>
                <Button
                  size="touch"
                  variant="destructive"
                  disabled={!sumMatches || !remarks.trim()}
                  onClick={() => handleDecision("rejected")}
                >
                  <XCircle className="h-4 w-4" />
                  {t("qc.reject")}
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
