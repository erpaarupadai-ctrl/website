import { API_PATHS } from "@shared/api";
import { stitchingJobOrderSchema } from "@shared/stitching";
import { getCuttingJobOrderByNo } from "../db/cutting.repository";
import { getStitchingDb } from "../db/d1";
import {
  deleteJobOrder,
  deleteStitchingRecord,
  getJobOrder,
  getStitchingInventory,
  getStitchingOverview,
  getStitchingPiEnquiry,
  getStitchingRecord,
  getStitchingReport,
  getStitchingVendors,
  listJobOrders,
  listStitchingRecords,
  upsertJobOrder,
  upsertStitchingRecord,
  type StitchingRecordKind,
} from "../db/stitching.repository";
import { jsonResponse, readJsonBody } from "../utils/http";

export async function handleStitchingApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/stitching/")) return null;

  const db = getStitchingDb(env);
  if (!db) return jsonResponse({ error: "The Stitching D1 binding is unavailable." }, 503);

  try {
    // Section aggregation endpoints (direct D1, single source of truth)
    if (url.pathname === API_PATHS.stitchingOverview && request.method === "GET") {
      return jsonResponse(await getStitchingOverview(db));
    }

    if (url.pathname === API_PATHS.stitchingInventory && request.method === "GET") {
      const articleNumber = url.searchParams.get("articleNumber") ?? undefined;
      return jsonResponse(await getStitchingInventory(db, articleNumber));
    }

    if (url.pathname === API_PATHS.stitchingVendors && request.method === "GET") {
      const vendorId = url.searchParams.get("vendorId") ?? undefined;
      return jsonResponse(await getStitchingVendors(db, vendorId));
    }

    if (url.pathname === API_PATHS.stitchingPiEnquiry && request.method === "GET") {
      return jsonResponse(
        await getStitchingPiEnquiry(db, {
          pi: url.searchParams.get("pi") ?? undefined,
          article: url.searchParams.get("article") ?? undefined,
          color: url.searchParams.get("color") ?? undefined,
        }),
      );
    }

    if (url.pathname === API_PATHS.stitchingReport && request.method === "GET") {
      return jsonResponse(
        await getStitchingReport(db, {
          pi: url.searchParams.get("pi") ?? undefined,
          article: url.searchParams.get("article") ?? undefined,
          color: url.searchParams.get("color") ?? undefined,
        }),
      );
    }

    // Cross-module Cutting -> Stitching handoff lookup
    const handoffMatch = url.pathname.match(/^\/api\/stitching\/cutting-handoff\/([^/]+)$/);
    if (handoffMatch && request.method === "GET") {
      const jobOrderNo = decodeURIComponent(handoffMatch[1] ?? "");
      const cuttingOrder = await getCuttingJobOrderByNo(db, jobOrderNo);
      if (!cuttingOrder) {
        return jsonResponse({ error: "Cutting job order not found." }, 404);
      }
      return jsonResponse({
        jobOrderNo: cuttingOrder.jobOrderNo,
        piNumber: cuttingOrder.piNo,
        articleNumber: cuttingOrder.articleNo,
        color: cuttingOrder.colour,
        totalPcs: cuttingOrder.totalPcs,
        completionDate: cuttingOrder.completionDate,
        fabricQuality: cuttingOrder.fabricQuality,
      });
    }

    // Job Orders CRUD
    const jobOrderMatch = url.pathname.match(/^\/api\/stitching\/job-orders(?:\/([^/]+))?$/);
    if (jobOrderMatch) {
      const orderId = jobOrderMatch[1] ? decodeURIComponent(jobOrderMatch[1]) : undefined;

      if (request.method === "GET" && !orderId) {
        return jsonResponse(await listJobOrders(db));
      }

      if (request.method === "GET" && orderId) {
        const order = await getJobOrder(db, orderId);
        if (!order) return jsonResponse({ error: "Job order not found." }, 404);
        return jsonResponse(order);
      }

      if ((request.method === "POST" && !orderId) || (request.method === "PUT" && orderId)) {
        const raw = await readJsonBody(request);
        if (orderId) raw["jobOrderNumber"] = orderId;
        const parsed = stitchingJobOrderSchema.safeParse({
          ...raw,
          createdAt: raw["createdAt"] || new Date().toISOString(),
        });
        if (!parsed.success) {
          const first = parsed.error.issues[0];
          return jsonResponse({ error: first?.message ?? "Invalid job order payload." }, 400);
        }

        await upsertJobOrder(db, parsed.data as Record<string, unknown>);
        return jsonResponse({ ok: true, jobOrderNumber: parsed.data.jobOrderNumber }, request.method === "POST" ? 201 : 200);
      }

      if (request.method === "DELETE" && orderId) {
        const changes = await deleteJobOrder(db, orderId);
        if (changes === 0) return jsonResponse({ error: "Job order not found." }, 404);
        return jsonResponse({ ok: true });
      }

      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    // Vouchers & Received records CRUD (with clean 404 parent check & atomic status updates)
    const dataRoute = url.pathname.match(/^\/api\/stitching\/(vouchers|received)(?:\/([^/]+))?$/);
    if (dataRoute) {
      const kind = dataRoute[1] as StitchingRecordKind;
      const recordId = dataRoute[2] ? decodeURIComponent(dataRoute[2]) : undefined;

      if (request.method === "GET" && !recordId) {
        return jsonResponse(await listStitchingRecords(db, kind));
      }

      if (request.method === "GET" && recordId) {
        const record = await getStitchingRecord(db, kind, recordId);
        if (!record) return jsonResponse({ error: "Record not found." }, 404);
        return jsonResponse(record);
      }

      if (request.method === "POST") {
        const payload = await readJsonBody(request);
        const jobOrderNumber = String(payload["jobOrderNumber"] || recordId || "").trim();
        if (!jobOrderNumber) {
          return jsonResponse({ error: "A job order number is required." }, 400);
        }
        if (
          recordId &&
          payload["jobOrderNumber"] &&
          String(payload["jobOrderNumber"]) !== recordId
        ) {
          return jsonResponse({ error: "Job order number in body does not match URL." }, 400);
        }
        const parent = await getJobOrder(db, jobOrderNumber);
        if (!parent) {
          return jsonResponse({ error: `Job order ${jobOrderNumber} not found.` }, 404);
        }
        payload["jobOrderNumber"] = jobOrderNumber;
        await upsertStitchingRecord(db, kind, jobOrderNumber, payload);
        return jsonResponse({ ok: true, jobOrderNumber });
      }

      if (request.method === "DELETE" && recordId) {
        const changes = await deleteStitchingRecord(db, kind, recordId);
        if (changes === 0) return jsonResponse({ error: "Record not found." }, 404);
        return jsonResponse({ ok: true });
      }

      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    return jsonResponse({ error: "Unknown Stitching API endpoint." }, 404);
  } catch (error) {
    console.error("Stitching API error", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Database request failed." },
      400,
    );
  }
}
