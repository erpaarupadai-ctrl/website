import { API_PATHS } from "@shared/api";
import {
  checkingShiftSchema,
  packingDaySchema,
  type DepartmentExport,
} from "@shared/department-sheets";
import { getStitchingDb } from "../db/d1";
import {
  deleteDepartmentExport,
  getDepartmentExport,
  getProductionFlow,
  listDepartmentExportSummaries,
  listDepartmentExports,
  saveDepartmentExport,
} from "../db/department-exports.repository";
import { jsonResponse, readJsonBody } from "../utils/http";

export async function handleDepartmentExportsApi(
  request: Request,
  env: unknown,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (
    url.pathname !== "/api/department-exports" &&
    !url.pathname.startsWith("/api/department-exports/")
  ) {
    return null;
  }

  const db = getStitchingDb(env);
  if (!db) {
    return jsonResponse({ error: "The department export history database is unavailable." }, 503);
  }

  try {
    // GET /api/department-exports/summaries
    if (url.pathname === API_PATHS.departmentExportSummaries && request.method === "GET") {
      const rawDept = url.searchParams.get("department");
      if (rawDept && rawDept !== "checking" && rawDept !== "packing") {
        return jsonResponse({ error: "Choose checking or packing history." }, 400);
      }
      const department: DepartmentExport["department"] | undefined =
        rawDept === "checking" || rawDept === "packing" ? rawDept : undefined;
      return jsonResponse(await listDepartmentExportSummaries(db, department));
    }

    // GET /api/department-exports/flow?piNo=&articleNo=
    if (url.pathname === API_PATHS.departmentFlow && request.method === "GET") {
      const piNo = url.searchParams.get("piNo") ?? undefined;
      const articleNo = url.searchParams.get("articleNo") ?? undefined;
      return jsonResponse(await getProductionFlow(db, { piNo, articleNo }));
    }

    const id = url.pathname.split("/")[3];

    // GET /api/department-exports/:id
    if (request.method === "GET" && id) {
      const record = await getDepartmentExport(db, decodeURIComponent(id));
      return record ? jsonResponse(record) : jsonResponse({ error: "Export record not found." }, 404);
    }

    // DELETE /api/department-exports/:id
    if (request.method === "DELETE" && id) {
      const deleted = await deleteDepartmentExport(db, decodeURIComponent(id));
      return deleted > 0
        ? jsonResponse({ ok: true, deleted: true })
        : jsonResponse({ error: "Export record not found." }, 404);
    }

    // GET /api/department-exports?department=&q=&piNo=&articleNo=
    if (request.method === "GET") {
      const rawDept = url.searchParams.get("department");
      if (rawDept && rawDept !== "checking" && rawDept !== "packing") {
        return jsonResponse({ error: "Choose checking or packing history." }, 400);
      }
      const department: DepartmentExport["department"] | undefined =
        rawDept === "checking" || rawDept === "packing" ? rawDept : undefined;
      return jsonResponse(
        await listDepartmentExports(db, {
          department,
          q: url.searchParams.get("q") ?? undefined,
          piNo: url.searchParams.get("piNo") ?? undefined,
          articleNo: url.searchParams.get("articleNo") ?? undefined,
        }),
      );
    }

    // POST /api/department-exports
    if (request.method === "POST") {
      const body = await readJsonBody(request);
      const exportId = typeof body["id"] === "string" ? body["id"].trim() : "";
      const department = body["department"];
      if (!exportId) return jsonResponse({ error: "Export ID is required." }, 400);
      if (department !== "checking" && department !== "packing") {
        return jsonResponse({ error: "Export department is invalid." }, 400);
      }
      if (!body["payload"] || typeof body["payload"] !== "object") {
        return jsonResponse({ error: "Export data is required." }, 400);
      }

      const payloadResult =
        department === "checking"
          ? checkingShiftSchema.safeParse(body["payload"])
          : packingDaySchema.safeParse(body["payload"]);
      if (!payloadResult.success) {
        const firstIssue = payloadResult.error.issues[0];
        return jsonResponse({ error: firstIssue?.message ?? "Invalid export payload." }, 400);
      }

      const record: DepartmentExport = {
        id: exportId,
        department,
        createdAt:
          typeof body["createdAt"] === "string" && body["createdAt"].trim()
            ? body["createdAt"]
            : new Date().toISOString(),
        payload: payloadResult.data,
      };
      const summary = await saveDepartmentExport(db, record);
      return jsonResponse({ ok: true, id: record.id, summary }, 201);
    }

    return jsonResponse({ error: "Method not allowed." }, 405);
  } catch (error) {
    console.error("Department export history API error", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Could not save export history." },
      400,
    );
  }
}
