import { API_PATHS } from "@shared/api";
import { packingDaySchema } from "@shared/department-sheets";
import { getStitchingDb } from "../db/d1";
import { saveDepartmentExport } from "../db/department-exports.repository";
import {
  deletePackingDay,
  getPackingDay,
  getPackingSuggestions,
  getPackingSummary,
  listPackingDays,
  savePackingDay,
} from "../db/packing.repository";
import { jsonResponse, readJsonBody } from "../utils/http";

function createReportId(): string {
  const token =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().split("-")[0]
      : Math.random().toString(36).slice(2, 10);
  return `AE-${Date.now().toString(36).toUpperCase()}-${(token ?? "PCK").toUpperCase()}`;
}

export async function handlePackingApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/api/packing" && !url.pathname.startsWith("/api/packing/")) {
    return null;
  }

  const db = getStitchingDb(env);
  if (!db) return jsonResponse({ error: "The Packing D1 binding is unavailable." }, 503);

  try {
    if (url.pathname === API_PATHS.packingDays && request.method === "GET") {
      return jsonResponse(await listPackingDays(db));
    }

    if (url.pathname === API_PATHS.packingSummary && request.method === "GET") {
      const id = url.searchParams.get("id") || "current";
      return jsonResponse(await getPackingSummary(db, id));
    }

    if (url.pathname === API_PATHS.packingSuggestions && request.method === "GET") {
      return jsonResponse(await getPackingSuggestions(db));
    }

    if (url.pathname === API_PATHS.packingArchive && request.method === "POST") {
      const id = url.searchParams.get("id") || "current";
      const clear = url.searchParams.get("clear") === "true";
      const day = await getPackingDay(db, id);
      if (!day || day.people.length === 0) {
        return jsonResponse({ error: "Add at least one person before archiving." }, 400);
      }
      const reportId = createReportId();
      const createdAt = new Date().toISOString();
      const summary = await saveDepartmentExport(db, {
        id: reportId,
        department: "packing",
        createdAt,
        payload: day,
      });
      if (clear) {
        await deletePackingDay(db, id);
      }
      return jsonResponse({ ok: true, id: reportId, createdAt, summary }, 201);
    }

    const match = url.pathname.match(/^\/api\/packing\/day(?:\/([^/]+))?$/);
    if (!match) return jsonResponse({ error: "Unknown Packing API endpoint." }, 404);
    const id = match[1] ? decodeURIComponent(match[1]) : "current";

    if (request.method === "GET") {
      return jsonResponse((await getPackingDay(db, id)) ?? { contractor: "", lead: "", people: [] });
    }

    if (request.method === "PUT" || request.method === "POST") {
      const body = await readJsonBody(request);
      const parsed = packingDaySchema.safeParse(body);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0];
        return jsonResponse({ error: firstIssue?.message ?? "Invalid packing day payload." }, 400);
      }
      const summary = await savePackingDay(db, parsed.data, id);
      return jsonResponse({ ok: true, id, summary });
    }

    if (request.method === "DELETE") {
      await deletePackingDay(db, id);
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: "Method not allowed." }, 405);
  } catch (error) {
    console.error("Packing API error", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Database request failed." },
      400,
    );
  }
}
