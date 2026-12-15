import React, { useEffect, useRef, useState } from "react";
import {
  AlertOctagon,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Download,
  ImagePlus,
  Languages,
  Printer,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
  WifiOff,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { QrCodeCanvas, generateQrDataUrl } from "@/components/common/QrCodeCanvas";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/lib/auth";
import {
  compressImageFile,
  formatDateIST,
  formatINR,
  formatMeters,
  formatPieces,
} from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import {
  type ExtractionScenario,
  extractBillFromImages,
  mapFriendlyAiError,
} from "@/lib/ai/extraction";
import { useErpStore } from "@/lib/store/erp-store";
import { canAcceptBill } from "@/lib/store/verification";
import type { Bill } from "@/lib/types";

interface CapturedPhoto {
  id: string;
  dataUrl: string;
  hash: string;
  name: string;
}

type StepPhase = "idle" | "uploading" | "reading" | "checking" | "result";

export function ReceiveBillPage() {
  const { user, hasRole } = useAuth();
  const {
    state,
    offlineQueue,
    queueOfflineBill,
    removeOfflineQueueItem,
    updateOfflineQueueError,
    createAndVerifyBill,
    acceptBill,
    denyBill,
    recordExtractionTelemetry,
  } = useErpStore();
  const { lang, toggleLang, t } = useI18n();

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [locationId, setLocationId] = useState("loc-godown");
  const [scenario, setScenario] = useState<ExtractionScenario>("auto");
  const [phase, setPhase] = useState<StepPhase>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeBillId, setActiveBillId] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  const activeBill: Bill | null =
    activeBillId ? state.bills.find((b) => b.id === activeBillId) ?? null : null;

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Auto-sync queued offline photos when online returns
  useEffect(() => {
    if (!isOnline || offlineQueue.length === 0 || !user) return;
    let cancelled = false;
    const syncFirst = async () => {
      const item = offlineQueue[0];
      if (!item) return;
      try {
        const extracted = await extractBillFromImages({
          images: item.images,
          scenario: "auto",
          purchaseOrders: state.purchaseOrders,
          vendors: state.vendors,
        });
        if (cancelled) return;
        createAndVerifyBill(user, {
          extracted,
          images: item.images,
          locationId: item.locationId,
        });
        removeOfflineQueueItem(item.id);
        toast.success("Synced queued offline bill photo!");
      } catch (err) {
        updateOfflineQueueError(item.id, err instanceof Error ? err.message : "Sync failed");
      }
    };
    void syncFirst();
    return () => {
      cancelled = true;
    };
  }, [
    isOnline,
    offlineQueue,
    user,
    state.purchaseOrders,
    state.vendors,
    createAndVerifyBill,
    removeOfflineQueueItem,
    updateOfflineQueueError,
  ]);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = 6 - photos.length;
    if (remaining <= 0) {
      toast.warning("Maximum 6 photos per bill.");
      return;
    }
    const picked = Array.from(files).slice(0, remaining);
    const nextPhotos: CapturedPhoto[] = [];
    for (const file of picked) {
      try {
        const compressed = await compressImageFile(file, 1600, 0.8);
        nextPhotos.push({
          id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          dataUrl: compressed.dataUrl,
          hash: compressed.hash,
          name: file.name,
        });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Unsupported image file");
      }
    }
    setPhotos((prev) => [...prev, ...nextPhotos]);
    setErrorMsg(null);
  };

  const movePhoto = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= photos.length) return;
    setPhotos((prev) => {
      const copy = [...prev];
      const temp = copy[idx]!;
      copy[idx] = copy[target]!;
      copy[target] = temp;
      return copy;
    });
  };

  const handleExtractAndVerify = async () => {
    if (!user) return;
    if (photos.length < state.verificationSettings.min_photos_required) {
      toast.error(
        `Capture at least ${state.verificationSettings.min_photos_required} bill photo(s).`,
      );
      return;
    }

    const mappedImages = photos.map((p, i) => ({
      dataUrl: p.dataUrl,
      hash: p.hash,
      pageNo: i + 1,
    }));

    if (!isOnline) {
      queueOfflineBill({ images: mappedImages, locationId });
      setPhotos([]);
      toast.info(t("receive.queued_offline"));
      return;
    }

    setErrorMsg(null);
    setPhase("uploading");
    await new Promise((r) => setTimeout(r, 260));
    setPhase("reading");

    try {
      const extracted = await extractBillFromImages({
        images: mappedImages,
        scenario,
        purchaseOrders: state.purchaseOrders,
        vendors: state.vendors,
      });
      recordExtractionTelemetry(true, extracted.processing_ms);
      setPhase("checking");
      await new Promise((r) => setTimeout(r, 260));

      const bill = createAndVerifyBill(user, {
        extracted,
        images: mappedImages,
        locationId,
      });
      setActiveBillId(bill.id);
      setPhase("result");
    } catch (err) {
      recordExtractionTelemetry(false, 1200);
      setPhase("idle");
      const friendly = mapFriendlyAiError(err instanceof Error ? err.message : String(err));
      setErrorMsg(friendly);
      toast.error(friendly);
    }
  };

  const resetCapture = () => {
    setPhotos([]);
    setActiveBillId(null);
    setPhase("idle");
    setErrorMsg(null);
  };

  const downloadStickerPng = async (bill: Bill) => {
    if (!bill.verification_code) return;
    const verifyUrl = `${window.location.origin}/verify/${bill.verification_code}`;
    const qrUrl = await generateQrDataUrl(verifyUrl, 240);
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 600, 360);
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 584, 344);

    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.drawImage(qrImg, 24, 36, 200, 200);
      ctx.fillStyle = "#E65100";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText("AARUPADAI EXPORT", 244, 62);
      ctx.fillStyle = "#111111";
      ctx.font = "bold 28px monospace";
      ctx.fillText(bill.verification_code ?? "", 244, 102);
      ctx.font = "18px sans-serif";
      ctx.fillText(`Vendor: ${bill.supplier_name_raw.slice(0, 26)}`, 244, 146);
      ctx.fillText(`Inv: ${bill.invoice_number ?? "—"}`, 244, 180);
      ctx.fillText(`PO: ${bill.po_number_raw ?? "—"}`, 244, 214);
      ctx.fillText(`Qty: ${formatMeters(bill.stated_total_meters ?? 0)}`, 244, 248);
      ctx.fillText(`Accepted: ${formatDateIST(bill.accepted_at)}`, 244, 282);

      const link = document.createElement("a");
      link.download = `${bill.verification_code}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    qrImg.src = qrUrl;
  };

  // Determine strict gate state
  const latestChecks = activeBill
    ? (() => {
        const maxRun = Math.max(...activeBill.checks.map((c) => c.run_no), 0);
        return activeBill.checks.filter((c) => c.run_no === maxRun);
      })()
    : [];
  const billPassedAllChecks = activeBill ? canAcceptBill(activeBill) : false;
  const isAlreadyAccepted =
    activeBill?.status === "accepted" || activeBill?.status === "override_approved";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Zero-Typing Gatekeeper"
        title={t("receive.title")}
        subtitle={t("receive.subtitle")}
        actions={
          <Button variant="outline" size="sm" onClick={toggleLang}>
            <Languages className="h-4 w-4 text-[#FF8A3D]" />
            {lang === "en" ? "தமிழ்" : "English"}
          </Button>
        }
      />

      {!isOnline && (
        <div className="glass-warning p-4 flex items-center gap-3 text-sm">
          <WifiOff className="h-5 w-5 text-amber-300 shrink-0" />
          <div>
            <div className="font-medium text-white">Factory Wi-Fi Offline</div>
            <div className="text-xs text-white/75">{t("receive.queued_offline")}</div>
          </div>
        </div>
      )}

      {/* Stepper during extraction */}
      {phase !== "idle" && phase !== "result" && (
        <Card className="glass-orange">
          <CardContent className="py-8 space-y-6 text-center">
            <div className="mx-auto grid max-w-xl grid-cols-3 gap-3">
              {(
                [
                  { id: "uploading", label: t("receive.step_uploading") },
                  { id: "reading", label: t("receive.step_reading") },
                  { id: "checking", label: t("receive.step_checking") },
                ] as const
              ).map((step, idx) => {
                const order = { uploading: 0, reading: 1, checking: 2 };
                const activeIdx = order[phase];
                const done = idx < activeIdx;
                const current = idx === activeIdx;
                return (
                  <div
                    key={step.id}
                    className={`rounded-2xl border p-4 transition-all ${
                      current
                        ? "border-[#FF8A3D] bg-[#E65100]/30 text-white"
                        : done
                          ? "border-[#22C55E]/40 bg-[#22C55E]/15 text-[#86EFAC]"
                          : "border-white/10 bg-white/[0.03] text-white/50"
                    }`}
                  >
                    <div className="text-xs uppercase tracking-wider">Step {idx + 1}</div>
                    <div className="mt-1 text-sm font-medium">{step.label}</div>
                  </div>
                );
              })}
            </div>
            <p className="text-sm text-white/80 animate-pulse">
              Compressing photos, extracting English/Tamil fields, and running 4 gate checks...
            </p>
          </CardContent>
        </Card>
      )}

      {/* Capture Screen */}
      {phase === "idle" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardContent className="pt-6 space-y-5">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => void handleFilesSelected(e.target.files)}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => void handleFilesSelected(e.target.files)}
              />

              <Button
                type="button"
                size="touch"
                className="w-full h-20 text-lg rounded-2xl"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera className="h-6 w-6" />
                {t("receive.take_photo")}
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="touch"
                className="w-full"
                onClick={() => galleryInputRef.current?.click()}
              >
                <ImagePlus className="h-5 w-5" />
                {t("receive.upload_gallery")} ({photos.length}/6 pages)
              </Button>

              {photos.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs uppercase tracking-wider text-white/65">
                    Captured Pages ({photos.length}/6) — reorder or remove
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {photos.map((ph, idx) => (
                      <div key={ph.id} className="glass p-2 space-y-2">
                        <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-black/50">
                          <img
                            src={ph.dataUrl}
                            alt={`Page ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute left-2 top-2 rounded-full bg-black/75 px-2 py-0.5 text-[11px] font-medium">
                            Page {idx + 1}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={idx === 0}
                            onClick={() => movePhoto(idx, -1)}
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={idx === photos.length - 1}
                            onClick={() => movePhoto(idx, 1)}
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => setPhotos((p) => p.filter((x) => x.id !== ph.id))}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="glass-danger p-4 flex items-start gap-3">
                  <AlertOctagon className="h-5 w-5 text-red-300 shrink-0 mt-0.5" />
                  <div className="space-y-2">
                    <div className="text-sm font-medium text-white">Photo Read Error</div>
                    <p className="text-xs text-white/85">{errorMsg}</p>
                    <Button size="sm" variant="secondary" onClick={() => void handleExtractAndVerify()}>
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry Extraction
                    </Button>
                  </div>
                </div>
              )}

              <Button
                type="button"
                size="touch"
                disabled={photos.length === 0}
                className="w-full"
                onClick={() => void handleExtractAndVerify()}
              >
                <Send className="h-5 w-5" />
                {t("receive.submit")}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-white/70">
                  Receiving Location
                </label>
                <Select value={locationId} onValueChange={setLocationId}>
                  <SelectTrigger className="h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {state.locations.map((loc) => (
                      <SelectItem key={loc.id} value={loc.id}>
                        {loc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 border-t border-white/10 pt-4">
                <label className="text-xs font-medium uppercase tracking-wider text-white/70">
                  AI Extraction Test Scenario
                </label>
                <Select
                  value={scenario}
                  onValueChange={(v) => setScenario(v as ExtractionScenario)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Clean Match (Krishna Printing PO-0003)</SelectItem>
                    <SelectItem value="shortage_fail">Shortage Beyond Tolerance (12.5% short)</SelectItem>
                    <SelectItem value="math_mismatch">Handwritten Tally Mismatch (6.50 m)</SelectItem>
                    <SelectItem value="missing_po">Missing PO Number on Bill</SelectItem>
                    <SelectItem value="blurry_retake">Blurry Photo (Retake Prompt)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-white/55">
                  Uses Lovable AI Gateway Gemini Vision when Cloud is connected; runs local
                  verification scenarios otherwise.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Result Screen: STRICT DENY-ONLY GATE OR ACCEPT + QR STICKER */}
      {phase === "result" && activeBill && (
        <div className="space-y-6">
          {/* 4 Automated Check Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {latestChecks.map((chk) => {
              const passed = chk.result === "pass";
              const warned = chk.result === "warn";
              return (
                <div
                  key={chk.id}
                  className={
                    passed ? "glass-success p-4" : warned ? "glass-warning p-4" : "glass-danger p-4"
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 font-medium text-sm">
                      {passed ? (
                        <CheckCircle2 className="h-5 w-5 text-[#86EFAC] shrink-0" />
                      ) : (
                        <XCircle className="h-5 w-5 text-[#FCA5A5] shrink-0" />
                      )}
                      <span>{t(`checks.${chk.check_type}`)}</span>
                    </div>
                    <StatusBadge status={chk.result} />
                  </div>
                  <p className="mt-2 text-xs text-white/90">
                    {lang === "ta" ? chk.message_ta : chk.message_en}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-white/65">
                    <span>Expected: {chk.expected}</span>
                    <span>Actual: {chk.actual}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Read-only Extracted Card */}
          <Card>
            <CardContent className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <div className="text-xs text-white/55">Supplier (Extracted)</div>
                <div className="font-medium">{activeBill.supplier_name_raw}</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Invoice / Challan</div>
                <div className="font-medium">{activeBill.invoice_number ?? "—"}</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Matched PO</div>
                <div className="font-medium text-[#FF8A3D]">{activeBill.po_number_raw ?? "None"}</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Quantity / Amount</div>
                <div className="font-medium">
                  {formatMeters(activeBill.stated_total_meters ?? 0)} •{" "}
                  {formatPieces(activeBill.stated_total_pieces ?? 0)}
                </div>
                <div className="text-xs text-white/70">
                  {activeBill.amount != null ? formatINR(activeBill.amount) : "—"}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* STRICT DENY-ONLY GATE: NO Accept button exists in DOM when failed */}
          {!billPassedAllChecks ? (
            <div
              role="alertdialog"
              aria-label="Bill Denied"
              className="glass-danger p-6 sm:p-10 space-y-6 text-center"
            >
              <ShieldAlert className="mx-auto h-14 w-14 text-red-300" />
              <div className="space-y-2">
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  {t("receive.bill_denied")}
                </h2>
                <p className="text-sm text-white/85 max-w-xl mx-auto">
                  {t("receive.denied_subtitle")}
                </p>
              </div>
              <div className="mx-auto max-w-xl space-y-2 text-left">
                {latestChecks
                  .filter((c) => c.result === "fail")
                  .map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-red-400/35 bg-black/35 px-4 py-3 text-sm text-red-100"
                    >
                      <strong>{t(`checks.${c.check_type}`)}:</strong>{" "}
                      {lang === "ta" ? c.message_ta : c.message_en}
                    </div>
                  ))}
              </div>
              <div className="mx-auto flex max-w-lg flex-col sm:flex-row gap-3 pt-2">
                <Button
                  type="button"
                  size="touch"
                  variant="secondary"
                  className="flex-1"
                  onClick={resetCapture}
                >
                  <Camera className="h-5 w-5" />
                  {t("receive.retake")}
                </Button>
                <Button
                  type="button"
                  size="touch"
                  variant="destructive"
                  className="flex-1"
                  onClick={() => {
                    if (!user) return;
                    denyBill(user, activeBill.id);
                    toast.error("Bill logged as DENIED and sent to Admin Fix Queue.");
                    resetCapture();
                  }}
                >
                  <ShieldAlert className="h-5 w-5" />
                  {t("receive.report_admin")}
                </Button>
              </div>
            </div>
          ) : !isAlreadyAccepted ? (
            <div className="glass-success p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center sm:text-left">
                <Badge variant="success">{t("receive.all_passed")}</Badge>
                <h3 className="text-xl font-medium text-white">
                  Ready to Accept & Generate Verification Sticker
                </h3>
                <p className="text-xs text-white/75">
                  Accepting records lot arrival in Main Godown and queues QC inspection.
                </p>
              </div>
              <Button
                type="button"
                size="touch"
                onClick={() => {
                  if (!user) return;
                  const accepted = acceptBill(user, activeBill.id);
                  toast.success(`Accepted! Sticker ${accepted.verification_code} ready.`);
                }}
              >
                <CheckCircle2 className="h-5 w-5" />
                {t("receive.accept_sticker")}
              </Button>
            </div>
          ) : (
            /* QR Sticker Preview (50mm x 30mm thermal print ready) */
            <div className="glass p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Badge variant="success">Accepted • {activeBill.verification_code}</Badge>
                  <h3 className="mt-1 text-lg font-medium text-white">Printable QR Verification Sticker</h3>
                </div>
                <div className="no-print flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => void downloadStickerPng(activeBill)}>
                    <Download className="h-4 w-4" />
                    Download PNG
                  </Button>
                  <Button size="sm" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" />
                    Print Sticker
                  </Button>
                  <Button variant="outline" size="sm" onClick={resetCapture}>
                    Receive Another Bill
                  </Button>
                </div>
              </div>

              <div className="print-sticker-50x30 mx-auto max-w-md rounded-2xl bg-white text-black p-4 flex items-center gap-4 shadow-xl">
                <QrCodeCanvas
                  value={`${typeof window !== "undefined" ? window.location.origin : ""}/verify/${activeBill.verification_code}`}
                  size={104}
                />
                <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                  <div className="font-bold text-[#E65100] tracking-wider">AARUPADAI EXPORT</div>
                  <div className="text-base font-bold font-mono">{activeBill.verification_code}</div>
                  <div className="truncate font-medium">{activeBill.supplier_name_raw}</div>
                  <div>Inv: {activeBill.invoice_number}</div>
                  <div>PO: {activeBill.po_number_raw}</div>
                  <div className="font-semibold">
                    {formatMeters(activeBill.stated_total_meters ?? 0)} •{" "}
                    {formatDateIST(activeBill.accepted_at)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Admin / Owner side-by-side hint */}
          {hasRole(["owner", "admin"]) && photos[0] && (
            <Card className="no-print">
              <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs uppercase text-white/60 mb-2">Captured Bill Photo</div>
                  <img
                    src={photos[0].dataUrl}
                    alt="Captured bill"
                    className="max-h-80 w-full rounded-xl object-contain bg-black/40"
                  />
                </div>
                <div className="space-y-2 text-xs">
                  <div className="text-xs uppercase text-white/60">AI Confidence Scores</div>
                  {Object.entries(activeBill.confidence).map(([field, score]) => (
                    <div
                      key={field}
                      className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2"
                    >
                      <span>{field}</span>
                      <Badge variant={score >= 0.75 ? "success" : "warning"}>
                        {Math.round(score * 100)}%
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
