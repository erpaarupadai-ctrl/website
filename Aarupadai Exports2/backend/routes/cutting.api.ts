import { API_PATHS } from "@shared/api";
import {
  createCuttingJobOrderSchema,
  jobOrderNoSchema,
  listJobsQuerySchema,
  nextJobNoQuerySchema,
  summaryQuerySchema,
  updateCuttingJobOrderSchema,
  voucherActionSchema,
  type CuttingVoucherDTO,
} from "@shared/cutting";
import { getStitchingDb } from "../db/d1";
import {
  createCuttingJobOrder,
  deleteCuttingJobOrder,
  getCuttingFacets,
  getCuttingJobOrderByNo,
  getCuttingSummary,
  issueCuttingVoucher,
  listCuttingJobOrders,
  peekNextCuttingJobOrderNo,
  reopenCuttingVoucher,
  updateCuttingJobOrder,
} from "../db/cutting.repository";
import { jsonResponse } from "../utils/http";

function formatZodIssues(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

function queryToRecord(searchParams: URLSearchParams): Record<string, string> {
  const result: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    result[key] = value;
  });
  return result;
}

async function readOptionalJson(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const rawText = await request.text();
  if (!rawText.trim()) {
    return { ok: true, data: undefined };
  }
  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return { ok: false, response: jsonResponse({ error: "Request body must be valid JSON." }, 400) };
  }
}

async function readRequiredJson(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  try {
    return { ok: true, data: await request.json() };
  } catch {
    return { ok: false, response: jsonResponse({ error: "Request body must be valid JSON." }, 400) };
  }
}

function addDateOrderError(body: unknown, fieldErrors: Record<string, string>) {
  if (
    body &&
    typeof body === "object" &&
    "orderDate" in body &&
    "completionDate" in body &&
    typeof (body as Record<string, unknown>)["orderDate"] === "string" &&
    typeof (body as Record<string, unknown>)["completionDate"] === "string"
  ) {
    const orderDate = (body as Record<string, string>)["orderDate"] ?? "";
    const completionDate = (body as Record<string, string>)["completionDate"] ?? "";
    if (
      orderDate &&
      completionDate &&
      !fieldErrors["orderDate"] &&
      !fieldErrors["completionDate"] &&
      completionDate < orderDate
    ) {
      fieldErrors["completionDate"] = "Completion date cannot be before the order date.";
    }
  }
}

export async function handleCuttingApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/api/cutting" && !url.pathname.startsWith("/api/cutting/")) {
    return null;
  }

  const db = getStitchingDb(env);
  if (!db) {
    return jsonResponse({ error: "The Cutting D1 binding is unavailable." }, 503);
  }

  try {
    // GET /api/cutting/summary
    if (url.pathname === API_PATHS.cuttingSummary && request.method === "GET") {
      const parsed = summaryQuerySchema.safeParse(queryToRecord(url.searchParams));
      if (!parsed.success) {
        return jsonResponse(
          {
            error: "Invalid query parameters",
            fieldErrors: formatZodIssues(parsed.error.issues),
          },
          400,
        );
      }
      return jsonResponse(await getCuttingSummary(db, parsed.data.date));
    }

    // GET /api/cutting/next-job-no
    if (url.pathname === API_PATHS.cuttingNextJobNo && request.method === "GET") {
      const parsed = nextJobNoQuerySchema.safeParse(queryToRecord(url.searchParams));
      if (!parsed.success) {
        return jsonResponse(
          {
            error: "Invalid year parameter",
            fieldErrors: formatZodIssues(parsed.error.issues),
          },
          400,
        );
      }
      const jobOrderNo = await peekNextCuttingJobOrderNo(db, parsed.data.year);
      return jsonResponse({ jobOrderNo });
    }

    // GET /api/cutting/jobs/facets
    if (url.pathname === API_PATHS.cuttingJobFacets && request.method === "GET") {
      return jsonResponse(await getCuttingFacets(db));
    }

    // GET / POST /api/cutting/jobs
    if (url.pathname === API_PATHS.cuttingJobs) {
      if (request.method === "GET") {
        const parsed = listJobsQuerySchema.safeParse(queryToRecord(url.searchParams));
        if (!parsed.success) {
          return jsonResponse(
            {
              error: "Invalid search parameters",
              fieldErrors: formatZodIssues(parsed.error.issues),
            },
            400,
          );
        }
        return jsonResponse(await listCuttingJobOrders(db, parsed.data));
      }

      if (request.method === "POST") {
        const bodyResult = await readRequiredJson(request);
        if (!bodyResult.ok) return bodyResult.response;

        const parsed = createCuttingJobOrderSchema.safeParse(bodyResult.data);
        if (!parsed.success) {
          const fieldErrors = formatZodIssues(parsed.error.issues);
          addDateOrderError(bodyResult.data, fieldErrors);
          return jsonResponse({ error: "Validation failed", fieldErrors }, 400);
        }

        const created = await createCuttingJobOrder(db, parsed.data);
        return jsonResponse(created, 201);
      }

      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    // POST /api/cutting/jobs/:jobOrderNo/(issue|unissue)
    const actionMatch = url.pathname.match(/^\/api\/cutting\/jobs\/([^/]+)\/(issue|unissue)$/);
    if (actionMatch && request.method === "POST") {
      const rawId = decodeURIComponent(actionMatch[1] ?? "");
      const action = actionMatch[2];
      const idParsed = jobOrderNoSchema.safeParse(rawId);
      if (!idParsed.success) {
        return jsonResponse({ error: "Invalid Job No format." }, 400);
      }

      const bodyResult = await readOptionalJson(request);
      if (!bodyResult.ok) return bodyResult.response;

      const parsed = voucherActionSchema.safeParse(bodyResult.data);
      if (!parsed.success) {
        return jsonResponse(
          {
            error: "Validation failed",
            fieldErrors: formatZodIssues(parsed.error.issues),
          },
          400,
        );
      }

      const updated =
        action === "issue"
          ? await issueCuttingVoucher(db, idParsed.data, parsed.data.note)
          : await reopenCuttingVoucher(db, idParsed.data, parsed.data.note);
      if (!updated) {
        return jsonResponse({ error: "Cutting job order not found." }, 404);
      }
      return jsonResponse(updated);
    }

    // GET /api/cutting/jobs/:jobOrderNo/voucher
    const voucherMatch = url.pathname.match(/^\/api\/cutting\/jobs\/([^/]+)\/voucher$/);
    if (voucherMatch && request.method === "GET") {
      const rawId = decodeURIComponent(voucherMatch[1] ?? "");
      const idParsed = jobOrderNoSchema.safeParse(rawId);
      if (!idParsed.success) {
        return jsonResponse({ error: "Invalid Job No format." }, 400);
      }

      const order = await getCuttingJobOrderByNo(db, idParsed.data);
      if (!order) {
        return jsonResponse({ error: "Cutting job order not found." }, 404);
      }

      const payload: CuttingVoucherDTO = {
        voucherTitle: "Aarupadai Exports | Cutting Job Order Voucher",
        jobOrderNo: order.jobOrderNo,
        piNo: order.piNo,
        orderDate: order.orderDate,
        completionDate: order.completionDate,
        articleNo: order.articleNo,
        colour: order.colour,
        teamName: order.teamName,
        contactNo: order.contactNo,
        address: order.address,
        fabricQuality: order.fabricQuality,
        fabricWidth: order.fabricWidth,
        endCondition: order.endCondition,
        rows: order.rows,
        pcsRate: order.pcsRate,
        totalPcs: order.totalPcs,
        totalAmount: order.totalAmount,
        status: order.status,
        voucherIssuedAt: order.voucherIssuedAt,
        stitchingHandoffUrl: order.stitchingHandoffUrl,
      };
      return jsonResponse(payload);
    }

    // GET / PUT / DELETE /api/cutting/jobs/:jobOrderNo
    const itemMatch = url.pathname.match(/^\/api\/cutting\/jobs\/([^/]+)$/);
    if (itemMatch) {
      const rawId = decodeURIComponent(itemMatch[1] ?? "");
      const idParsed = jobOrderNoSchema.safeParse(rawId);
      if (!idParsed.success) {
        return jsonResponse({ error: "Invalid Job No format." }, 400);
      }

      if (request.method === "GET") {
        const order = await getCuttingJobOrderByNo(db, idParsed.data);
        if (!order) {
          return jsonResponse({ error: "Cutting job order not found." }, 404);
        }
        return jsonResponse(order);
      }

      if (request.method === "PUT") {
        const bodyResult = await readRequiredJson(request);
        if (!bodyResult.ok) return bodyResult.response;

        const parsed = updateCuttingJobOrderSchema.safeParse(bodyResult.data);
        if (!parsed.success) {
          const fieldErrors = formatZodIssues(parsed.error.issues);
          addDateOrderError(bodyResult.data, fieldErrors);
          return jsonResponse({ error: "Validation failed", fieldErrors }, 400);
        }

        const updated = await updateCuttingJobOrder(db, idParsed.data, parsed.data);
        if (!updated) {
          return jsonResponse({ error: "Cutting job order not found." }, 404);
        }
        return jsonResponse(updated);
      }

      if (request.method === "DELETE") {
        const deleted = await deleteCuttingJobOrder(db, idParsed.data);
        if (!deleted) {
          return jsonResponse({ error: "Cutting job order not found." }, 404);
        }
        return jsonResponse({ deleted: true, jobOrderNo: idParsed.data });
      }

      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    return jsonResponse({ error: "Unknown Cutting API endpoint." }, 404);
  } catch (error) {
    console.error("Cutting API error", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Database request failed." },
      500,
    );
  }
}
