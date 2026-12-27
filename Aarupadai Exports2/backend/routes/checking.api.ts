import { API_PATHS } from "@shared/api";
import { checkingShiftSchema } from "@shared/department-sheets";
import {
  deleteCheckingShift,
  getCheckingShift,
  getCheckingSuggestions,
  getCheckingSummary,
  listCheckingShifts,
  saveCheckingShift,
} from "../db/checking.repository";
import { getStitchingDb } from "../db/d1";
import { saveDepartmentExport } from "../db/department-exports.repository";
import { jsonResponse, readJsonBody } from "../utils/http";

function createReportId(): string {
  const token =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().split("-")[0]
      : Math.random().toString(36).slice(2, 10);
  return `AE-${Date.now().toString(36).toUpperCase()}-${(token ?? "CHK").toUpperCase()}`;
}

export async function handleCheckingApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/api/checking" && !url.pathname.startsWith("/api/checking/")) {
    return null;
  }

  const db = getStitchingDb(env);
  if (!db) return jsonResponse({ error: "The Checking D1 binding is unavailable." }, 503);

  try {
    if (url.pathname === API_PATHS.checkingShifts && request.method === "GET") {
      return jsonResponse(await listCheckingShifts(db));
    }

    if (url.pathname === API_PATHS.checkingSummary && request.method === "GET") {
      const id = url.searchParams.get("id") || "current";
      return jsonResponse(await getCheckingSummary(db, id));
    }

    if (url.pathname === API_PATHS.checkingSuggestions && request.method === "GET") {
      return jsonResponse(await getCheckingSuggestions(db));
    }

    if (url.pathname === API_PATHS.checkingArchive && request.method === "POST") {
      const id = url.searchParams.get("id") || "current";
      const clear = url.searchParams.get("clear") === "true";
      const shift = await getCheckingShift(db, id);
      if (!shift) {
        return jsonResponse({ error: "No active checking shift to archive." }, 404);
      }
      const reportId = createReportId();
      const createdAt = new Date().toISOString();
      const summary = await saveDepartmentExport(db, {
        id: reportId,
        department: "checking",
        createdAt,
        payload: shift,
      });
      if (clear) {
        await deleteCheckingShift(db, id);
      }
      return jsonResponse({ ok: true, id: reportId, createdAt, summary }, 201);
    }

    const match = url.pathname.match(/^\/api\/checking\/shift(?:\/([^/]+))?$/);
    if (!match) return jsonResponse({ error: "Unknown Checking API endpoint." }, 404);
    const id = match[1] ? decodeURIComponent(match[1]) : "current";

    if (request.method === "GET") {
      return jsonResponse(await getCheckingShift(db, id));
    }

    if (request.method === "PUT" || request.method === "POST") {
      const body = await readJsonBody(request);
      const parsed = checkingShiftSchema.safeParse(body);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0];
        return jsonResponse(
          { error: firstIssue?.message ?? "Invalid checking shift payload." },
          400,
        );
      }
      const summary = await saveCheckingShift(db, parsed.data, id);
      return jsonResponse({ ok: true, id, summary });
    }

    if (request.method === "DELETE") {
      await deleteCheckingShift(db, id);
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: "Method not allowed." }, 405);
  } catch (error) {
    console.error("Checking API error", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Database request failed." },
      400,
    );
  }
}
