import type { DepartmentExport } from "@shared/department-sheets";
import { getStitchingDb } from "../db/d1";
import { getDepartmentExport, listDepartmentExports, saveDepartmentExport } from "../db/department-exports.repository";
import { jsonResponse, readJsonBody } from "../utils/http";

export async function handleDepartmentExportsApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/api/department-exports" && !url.pathname.startsWith("/api/department-exports/")) return null;
  const db = getStitchingDb(env);
  if (!db) return jsonResponse({ error: "The department export history database is unavailable." }, 503);

  try {
    const id = url.pathname.split("/")[3];
    if (request.method === "GET" && id) {
      const record = await getDepartmentExport(db, decodeURIComponent(id));
      return record ? jsonResponse(record) : jsonResponse({ error: "Export record not found." }, 404);
    }
    if (request.method === "GET") {
      const department = url.searchParams.get("department");
      if (department && department !== "checking" && department !== "packing") return jsonResponse({ error: "Choose checking or packing history." }, 400);
      return jsonResponse(await listDepartmentExports(db, department ?? undefined));
    }
    if (request.method === "POST") {
      const body = await readJsonBody(request);
      if (typeof body["id"] !== "string" || !body["id"].trim()) return jsonResponse({ error: "Export ID is required." }, 400);
      if (body["department"] !== "checking" && body["department"] !== "packing") return jsonResponse({ error: "Export department is invalid." }, 400);
      if (!body["payload"] || typeof body["payload"] !== "object") return jsonResponse({ error: "Export data is required." }, 400);
      const record: DepartmentExport = {
        id: body["id"],
        department: body["department"],
        createdAt: typeof body["createdAt"] === "string" ? body["createdAt"] : new Date().toISOString(),
        payload: body["payload"] as DepartmentExport["payload"],
      };
      await saveDepartmentExport(db, record);
      return jsonResponse({ ok: true }, 201);
    }
    return jsonResponse({ error: "Method not allowed." }, 405);
  } catch (error) {
    console.error("Department export history API error", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Could not save export history." }, 400);
  }
}
