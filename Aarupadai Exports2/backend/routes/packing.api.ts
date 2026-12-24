import { API_PATHS } from "@shared/api";
import type { PackingDay } from "@shared/department-sheets";
import { getStitchingDb } from "../db/d1";
import {
  deletePackingDay,
  getPackingDay,
  listPackingDays,
  savePackingDay,
} from "../db/packing.repository";
import { jsonResponse, readJsonBody } from "../utils/http";

function validatePackingDay(body: Record<string, unknown>): PackingDay | { error: string } {
  const people = body["people"];
  if (!Array.isArray(people)) {
    return { error: "People list must be an array." };
  }
  return {
    lead: String(body["lead"] ?? "").trim(),
    people: people as PackingDay["people"],
  };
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

    const match = url.pathname.match(/^\/api\/packing\/day(?:\/([^/]+))?$/);
    if (!match) return jsonResponse({ error: "Unknown Packing API endpoint." }, 404);
    const id = match[1] ? decodeURIComponent(match[1]) : "current";

    if (request.method === "GET") {
      return jsonResponse((await getPackingDay(db, id)) ?? { lead: "", people: [] });
    }

    if (request.method === "PUT" || request.method === "POST") {
      const body = await readJsonBody(request);
      const parsed = validatePackingDay(body);
      if ("error" in parsed) return jsonResponse({ error: parsed.error }, 400);
      await savePackingDay(db, parsed, id);
      return jsonResponse({ ok: true, id });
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
