import { getStitchingDb } from "../db/d1";
import { jsonResponse, readJsonBody } from "../utils/http";

export async function handleContractorsApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/api/contractors" && !url.pathname.startsWith("/api/contractors/")) return null;
  const db = getStitchingDb(env);
  if (!db) return jsonResponse({ error: "The Contractors D1 binding is unavailable." }, 503);
  try {
    if (url.pathname === "/api/contractors" && request.method === "GET") {
      const rows = await db.prepare("SELECT id, name, price_per_piece AS pricePerPiece, category, created_at AS createdAt, updated_at AS updatedAt FROM contractors ORDER BY name COLLATE NOCASE, id").all<Record<string, unknown>>();
      return jsonResponse(rows.results);
    }
    if (url.pathname === "/api/contractors" && request.method === "POST") {
      const body = await readJsonBody(request);
      const name = String(body["name"] ?? "").trim();
      const price = Number(body["pricePerPiece"]);
      const category = String(body["category"] ?? "");
      if (!name) return jsonResponse({ error: "Enter the contractor name." }, 400);
      if (!Number.isFinite(price) || price < 0) return jsonResponse({ error: "Enter a valid price per piece." }, 400);
      if (category !== "checking" && category !== "packing") return jsonResponse({ error: "Choose checking or packing." }, 400);
      await db.prepare("INSERT INTO contractors (name, price_per_piece, category) VALUES (?, ?, ?)").bind(name, price, category).run();
      return jsonResponse({ ok: true }, 201);
    }
    const match = url.pathname.match(/^\/api\/contractors\/(\d+)$/);
    if (match && request.method === "DELETE") {
      const result = await db.prepare("DELETE FROM contractors WHERE id = ?").bind(Number(match[1])).run();
      if (!result.meta?.changes) return jsonResponse({ error: "Contractor not found." }, 404);
      return jsonResponse({ ok: true });
    }
    return jsonResponse({ error: "Method not allowed." }, 405);
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Database request failed." }, 400);
  }
}
