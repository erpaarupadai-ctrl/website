import { API_PATHS } from "@shared/api";
import type { CheckingShift } from "@shared/department-sheets";
import {
  deleteCheckingShift,
  getCheckingShift,
  listCheckingShifts,
  saveCheckingShift,
} from "../db/checking.repository";
import { getStitchingDb } from "../db/d1";
import { jsonResponse, readJsonBody } from "../utils/http";

function validateCheckingShift(body: Record<string, unknown>): CheckingShift | { error: string } {
  const setup = body["setup"];
  const people = body["people"];
  if (!setup || typeof setup !== "object" || Array.isArray(setup)) {
    return { error: "Checking shift setup is required." };
  }
  const s = setup as Record<string, unknown>;
  const con = String(s["con"] ?? "").trim();
  const count = Number(s["count"]);
  const amt = Number(s["amt"]);
  if (!con) return { error: "Contractor name is required." };
  if (!Number.isFinite(count) || count < 1 || count > 100) {
    return { error: "Number of persons must be between 1 and 100." };
  }
  if (!Number.isFinite(amt) || amt < 0) {
    return { error: "Amount per person must be a non-negative number." };
  }
  if (!Array.isArray(people)) {
    return { error: "People list must be an array." };
  }
  return {
    setup: {
      con,
      lead: String(s["lead"] ?? "").trim(),
      shift: String(s["shift"] ?? "8"),
      amt,
      count,
      rate: Number.isFinite(Number(s["rate"])) ? Number(s["rate"]) : 1,
    },
    people: people as CheckingShift["people"],
  };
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

    const match = url.pathname.match(/^\/api\/checking\/shift(?:\/([^/]+))?$/);
    if (!match) return jsonResponse({ error: "Unknown Checking API endpoint." }, 404);
    const id = match[1] ? decodeURIComponent(match[1]) : "current";

    if (request.method === "GET") {
      return jsonResponse(await getCheckingShift(db, id));
    }

    if (request.method === "PUT" || request.method === "POST") {
      const body = await readJsonBody(request);
      const parsed = validateCheckingShift(body);
      if ("error" in parsed) return jsonResponse({ error: parsed.error }, 400);
      await saveCheckingShift(db, parsed, id);
      return jsonResponse({ ok: true, id });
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
