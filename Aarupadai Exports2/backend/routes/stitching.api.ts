import { API_PATHS } from "@shared/api";
import { getStitchingDb } from "../db/d1";
import {
  deleteJobOrder,
  deleteStitchingRecord,
  getJobOrder,
  getStitchingRecord,
  listJobOrders,
  listStitchingRecords,
  upsertJobOrder,
  upsertStitchingRecord,
  type StitchingRecordKind,
} from "../db/stitching.repository";
import { jsonResponse, readJsonBody } from "../utils/http";

function validateJobOrder(order: Record<string, unknown>): string | null {
  const quantity = Number(order["itemCount"]);
  const quantityUnit = String(order["quantityUnit"] ?? "").trim().toLowerCase();
  const missing: string[] = [];

  if (!String(order["jobOrderNumber"] ?? "").trim()) missing.push("job order number");
  if (!String(order["unitName"] ?? "").trim()) missing.push("vendor name");
  if (!String(order["articleNumber"] ?? "").trim()) missing.push("article number");
  if (!Number.isFinite(quantity) || quantity <= 0) {
    missing.push("quantity (must be greater than zero)");
  }
  if (!["pieces", "meters"].includes(quantityUnit)) missing.push("quantity unit");

  return missing.length ? `Please provide ${missing.join(", ")}.` : null;
}

export async function handleStitchingApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/stitching/")) return null;

  const db = getStitchingDb(env);
  if (!db) return jsonResponse({ error: "The Stitching D1 binding is unavailable." }, 503);

  try {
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
        const order = await readJsonBody(request);
        if (orderId) order["jobOrderNumber"] = orderId;
        const validationError = validateJobOrder(order);
        if (validationError) return jsonResponse({ error: validationError }, 400);

        order["itemCount"] = Number(order["itemCount"]);
        order["quantityUnit"] = String(order["quantityUnit"]).trim().toLowerCase();
        order["createdAt"] = String(order["createdAt"] || new Date().toISOString());

        await upsertJobOrder(db, order);
        return jsonResponse({ ok: true }, request.method === "POST" ? 201 : 200);
      }

      if (request.method === "DELETE" && orderId) {
        const changes = await deleteJobOrder(db, orderId);
        if (changes === 0) return jsonResponse({ error: "Job order not found." }, 404);
        return jsonResponse({ ok: true });
      }

      return jsonResponse({ error: "Method not allowed." }, 405);
    }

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
        if (recordId && payload["jobOrderNumber"] && String(payload["jobOrderNumber"]) !== recordId) {
          return jsonResponse({ error: "Job order number in body does not match URL." }, 400);
        }
        payload["jobOrderNumber"] = jobOrderNumber;
        await upsertStitchingRecord(db, kind, jobOrderNumber, payload);
        return jsonResponse({ ok: true });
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

