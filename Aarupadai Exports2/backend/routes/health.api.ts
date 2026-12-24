import { API_PATHS } from "@shared/api";
import { getStitchingDb } from "../db/d1";
import { jsonResponse } from "../utils/http";

export async function handleHealthApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== API_PATHS.health) return null;
  if (request.method !== "GET") return jsonResponse({ error: "Method not allowed." }, 405);

  const db = getStitchingDb(env);
  if (!db) {
    return jsonResponse(
      { ok: false, db: "unavailable", timestamp: new Date().toISOString() },
      503,
    );
  }

  try {
    await db.prepare("SELECT 1 AS ok").first<{ ok: number }>();
    return jsonResponse({ ok: true, db: "connected", timestamp: new Date().toISOString() });
  } catch (error) {
    console.error("Health check D1 error", error);
    return jsonResponse(
      {
        ok: false,
        db: "error",
        error: error instanceof Error ? error.message : "Database check failed.",
        timestamp: new Date().toISOString(),
      },
      503,
    );
  }
}
