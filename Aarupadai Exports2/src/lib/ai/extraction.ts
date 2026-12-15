import { invokeCloudEdgeFunction, isCloudConfigured } from "../cloud/supabase-client";
import { round2 } from "../format";
import type { ExtractedBillPayload, PurchaseOrder, Vendor } from "../types";

export type ExtractionScenario =
  | "auto"
  | "clean_po_match"
  | "shortage_fail"
  | "math_mismatch"
  | "blurry_retake"
  | "missing_po";

/**
 * Calls Lovable Cloud `extract-bill` Edge Function (Lovable AI Gateway + Gemini Vision)
 * when configured; otherwise runs deterministic local structured extraction for demo & offline testing.
 */
export async function extractBillFromImages(params: {
  images: Array<{ dataUrl: string; pageNo: number }>;
  scenario?: ExtractionScenario;
  purchaseOrders: PurchaseOrder[];
  vendors: Vendor[];
  selectedPoId?: string | null;
}): Promise<ExtractedBillPayload> {
  if (isCloudConfigured) {
    const { data, error } = await invokeCloudEdgeFunction<ExtractedBillPayload>("extract-bill", {
      images: params.images.map((i) => ({ dataUrl: i.dataUrl, pageNo: i.pageNo })),
    });
    if (error) {
      throw new Error(mapFriendlyAiError(error));
    }
    if (data) return data;
  }

  // Simulate realistic vision inference latency
  const start = Date.now();
  await new Promise((r) => setTimeout(r, 650));

  const scenario = params.scenario ?? "auto";
  if (scenario === "blurry_retake") {
    throw new Error(
      "BLURRY_IMAGE: Text around invoice total and PO number is too blurry. Hold the camera steady in good light and capture straight above the bill.",
    );
  }

  const targetPo =
    (params.selectedPoId
      ? params.purchaseOrders.find((p) => p.id === params.selectedPoId)
      : undefined) ??
    params.purchaseOrders.find((p) => p.status === "approved" && p.po_number === "AE/PO/2026-27/0003") ??
    params.purchaseOrders.find((p) => p.status === "approved");

  const vendor = targetPo
    ? params.vendors.find((v) => v.id === targetPo.vendor_id)
    : params.vendors[0];
  const item = targetPo?.items[0];
  const rate = item?.rate ?? 32;
  const qty = item?.ordered_qty ?? 8000;
  const gstPct = targetPo?.gst_percent ?? 5;
  const invNo = `INV-${Math.floor(1000 + (Date.now() % 8999))}`;
  const todayIso = new Date().toISOString();

  if (scenario === "missing_po") {
    const meters = 1200;
    const total = round2(meters * rate * (1 + gstPct / 100));
    return {
      document_type: "invoice",
      supplier_name: vendor?.name ?? "Krishna Printing Works",
      supplier_gstin: vendor?.gstin ?? null,
      invoice_number: invNo,
      invoice_date: todayIso,
      po_number: null,
      pi_number: null,
      article_number: null,
      quality_grade: "A",
      total_pieces_stated: 12,
      total_meters_stated: meters,
      rate,
      gst_percent: gstPct,
      total_amount: total,
      handwritten_total_if_any: meters,
      line_items: [{ roll_or_piece_no: "R-01..12", meters, pieces: 12, quality: "A" }],
      confidence: {
        supplier_name: 0.91,
        invoice_number: 0.89,
        po_number: 0.22,
        total_meters_stated: 0.94,
        rate: 0.9,
      },
      processing_ms: Date.now() - start,
    };
  }

  if (scenario === "math_mismatch") {
    const line1 = 490.5;
    const line2 = 509.5;
    const stated = 1006.5;
    const total = round2(stated * rate * (1 + gstPct / 100));
    return {
      document_type: "delivery_challan",
      supplier_name: vendor?.name ?? "Krishna Printing Works",
      supplier_gstin: vendor?.gstin ?? "33AABCK5509T1Z9",
      invoice_number: invNo,
      invoice_date: todayIso,
      po_number: targetPo?.po_number ?? "AE/PO/2026-27/0003",
      pi_number: "PI-UK-2026-102",
      article_number: "ART-TH-510",
      quality_grade: "A",
      total_pieces_stated: 10,
      total_meters_stated: stated,
      rate,
      gst_percent: gstPct,
      total_amount: total,
      handwritten_total_if_any: 1006.5,
      line_items: [
        { roll_or_piece_no: "R-01..05", meters: line1, pieces: 5, quality: "A" },
        { roll_or_piece_no: "R-06..10", meters: line2, pieces: 5, quality: "A" },
      ],
      confidence: {
        supplier_name: 0.95,
        invoice_number: 0.93,
        po_number: 0.94,
        total_meters_stated: 0.68,
        rate: 0.94,
      },
      processing_ms: Date.now() - start,
    };
  }

  if (scenario === "shortage_fail") {
    const shortQty = round2(qty * 0.875);
    const half = round2(shortQty / 2);
    const otherHalf = round2(shortQty - half);
    const total = round2(shortQty * rate * (1 + gstPct / 100));
    return {
      document_type: "job_work_challan",
      supplier_name: vendor?.name ?? "Krishna Printing Works",
      supplier_gstin: vendor?.gstin ?? "33AABCK5509T1Z9",
      invoice_number: invNo,
      invoice_date: todayIso,
      po_number: targetPo?.po_number ?? "AE/PO/2026-27/0003",
      pi_number: "PI-UK-2026-102",
      article_number: "ART-TH-510",
      quality_grade: "A",
      total_pieces_stated: 70,
      total_meters_stated: shortQty,
      rate,
      gst_percent: gstPct,
      total_amount: total,
      handwritten_total_if_any: shortQty,
      line_items: [
        { roll_or_piece_no: "P-01..35", meters: half, pieces: 35, quality: "A" },
        { roll_or_piece_no: "P-36..70", meters: otherHalf, pieces: 35, quality: "A" },
      ],
      confidence: {
        supplier_name: 0.96,
        invoice_number: 0.95,
        po_number: 0.96,
        total_meters_stated: 0.97,
        rate: 0.97,
      },
      processing_ms: Date.now() - start,
    };
  }

  const cleanQty = qty;
  const half = round2(cleanQty / 2);
  const otherHalf = round2(cleanQty - half);
  const total = round2(cleanQty * rate * (1 + gstPct / 100));
  return {
    document_type: targetPo?.po_type === "processing" ? "job_work_challan" : "invoice",
    supplier_name: vendor?.name ?? "Krishna Printing Works",
    supplier_gstin: vendor?.gstin ?? "33AABCK5509T1Z9",
    invoice_number: invNo,
    invoice_date: todayIso,
    po_number: targetPo?.po_number ?? "AE/PO/2026-27/0003",
    pi_number: "PI-UK-2026-102",
    article_number: "ART-TH-510",
    quality_grade: "A",
    total_pieces_stated: 80,
    total_meters_stated: cleanQty,
    rate,
    gst_percent: gstPct,
    total_amount: total,
    handwritten_total_if_any: cleanQty,
    line_items: [
      { roll_or_piece_no: "R-01..40", meters: half, pieces: 40, quality: "A" },
      { roll_or_piece_no: "R-41..80", meters: otherHalf, pieces: 40, quality: "A" },
    ],
    confidence: {
      supplier_name: 0.98,
      invoice_number: 0.97,
      po_number: 0.98,
      total_meters_stated: 0.99,
      rate: 0.98,
    },
    processing_ms: Date.now() - start,
  };
}

export function mapFriendlyAiError(raw: string): string {
  const upper = raw.toUpperCase();
  if (upper.includes("BLURRY")) {
    return raw.replace("BLURRY_IMAGE: ", "");
  }
  if (upper.includes("429") || upper.includes("RATE")) {
    return "AI extraction is busy right now (rate limit). Please wait a few seconds and retry.";
  }
  if (upper.includes("402") || upper.includes("CREDIT")) {
    return "AI Gateway credits exhausted. Please notify the Owner/Admin to top up Lovable AI credits.";
  }
  if (upper.includes("TIMEOUT")) {
    return "Network timed out while reading the bill. Your photo is kept ready — tap Retry.";
  }
  return raw || "Could not read this bill photo. Please retake in bright, flat lighting.";
}
