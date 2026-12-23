import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

type D1Statement = {
  bind: (...values: unknown[]) => D1Statement;
  all: <T>() => Promise<{ results: T[] }>;
  run: () => Promise<unknown>;
};
type D1Database = { prepare: (query: string) => D1Statement };
type D1Environment = { STITCHING_JOB_ORDERS_DB?: D1Database };
type ArticleTable = "articles" | "requirements" | "stock";
const ARTICLE_TABLES: Record<ArticleTable, { sql: string; primaryKey: string; columns: string[] }> = {
  articles: {
    sql: "articles",
    primaryKey: "article_no",
    columns: ["article_no", "article_name", "category", "fabric_type"],
  },
  requirements: {
    sql: "article_requirements",
    primaryKey: "req_id",
    columns: ["req_id", "article_no", "product", "quality", "qty_per_piece", "rate", "note"],
  },
  stock: {
    sql: "article_stock",
    primaryKey: "stock_id",
    columns: ["stock_id", "article_no", "colour", "size", "qty_in_stock", "godown", "last_updated"],
  },
};

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function stitchingDatabase(env: unknown): D1Database | undefined {
  const requestDatabase = (env as D1Environment | undefined)?.STITCHING_JOB_ORDERS_DB;
  const workerDatabase = (globalThis as typeof globalThis & { __env__?: D1Environment }).__env__?.STITCHING_JOB_ORDERS_DB;
  return requestDatabase ?? workerDatabase;
}

async function handleArticlesApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/articles")) return null;
  const db = stitchingDatabase(env);
  if (!db) return jsonResponse({ error: "The Articles D1 binding is unavailable." }, 503);

  try {
    if (url.pathname === "/api/articles" && request.method === "GET") {
      const [articles, requirements, stock] = await Promise.all([
        db.prepare("SELECT article_no, article_name, category, fabric_type FROM articles ORDER BY article_no").all(),
        db.prepare("SELECT req_id, article_no, product, quality, qty_per_piece, rate, note FROM article_requirements ORDER BY req_id").all(),
        db.prepare("SELECT stock_id, article_no, colour, size, qty_in_stock, godown, last_updated FROM article_stock ORDER BY stock_id").all(),
      ]);
      return jsonResponse({ articles: articles.results, requirements: requirements.results, stock: stock.results });
    }

    const match = url.pathname.match(/^\/api\/articles\/(articles|requirements|stock)(?:\/([^/]+))?$/);
    if (!match) return jsonResponse({ error: "Unknown Articles API endpoint." }, 404);
    const table = ARTICLE_TABLES[match[1] as ArticleTable];
    const recordId = match[2] ? decodeURIComponent(match[2]) : undefined;

    if (request.method === "POST" && !recordId) {
      const body = (await request.json()) as Record<string, unknown>;
      const values = table.columns.map((column) => body[column]);
      if (values.some((value) => value === undefined || value === null || value === "")) {
        return jsonResponse({ error: "Fill in all required fields." }, 400);
      }
      await db
        .prepare(`INSERT INTO ${table.sql} (${table.columns.join(", ")}) VALUES (${table.columns.map(() => "?").join(", ")})`)
        .bind(...values)
        .run();
      return jsonResponse({ ok: true }, 201);
    }

    if (request.method === "PUT" && recordId) {
      const body = (await request.json()) as Record<string, unknown>;
      const columns = table.columns.filter((column) => column !== table.primaryKey);
      const values = columns.map((column) => body[column]);
      if (values.some((value) => value === undefined || value === null || value === "")) {
        return jsonResponse({ error: "Fill in all required fields." }, 400);
      }
      await db
        .prepare(`UPDATE ${table.sql} SET ${columns.map((column) => `${column} = ?`).join(", ")} WHERE ${table.primaryKey} = ?`)
        .bind(...values, recordId)
        .run();
      return jsonResponse({ ok: true });
    }

    if (request.method === "DELETE" && recordId) {
      await db.prepare(`DELETE FROM ${table.sql} WHERE ${table.primaryKey} = ?`).bind(recordId).run();
      return jsonResponse({ ok: true });
    }
    return jsonResponse({ error: "Method not allowed." }, 405);
  } catch (error) {
    console.error("Articles API error", error);
    const message = error instanceof Error ? error.message : "Database request failed.";
    return jsonResponse({ error: message }, 400);
  }
}

const ORDER_FIELDS: Record<string, string> = {
  jobOrderNumber: "job_order_number", createdAt: "created_at", unitName: "unit_name", gst: "gst", pan: "pan",
  address: "address", phone: "phone", referredPersonName: "referred_person_name", piNumber: "pi_number",
  purchaseOrderNumber: "purchase_order_number", articleNumber: "article_number", articleName: "article_name",
  size: "size", color: "color", quantityUnit: "quantity_unit", itemCount: "item_count", weightKg: "weight_kg",
  ratePerPiece: "rate_per_piece", gstPercent: "gst_percent", cutting: "cutting", thread: "thread", bill: "bill",
  transportation: "transportation", completionDate: "completion_date", paymentCondition: "payment_condition",
  comments: "comments", issueStatus: "issue_status", issuedAt: "issued_at", voucherNumber: "voucher_number",
};

function orderFromRow(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(ORDER_FIELDS).map(([key, column]) => [key, row[column] ?? (key === "issueStatus" ? "not_issued" : "")]));
}

async function handleStitchingApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/stitching/")) return null;
  const db = stitchingDatabase(env);
  if (!db) return jsonResponse({ error: "The Stitching D1 binding is unavailable." }, 503);

  try {
    if (url.pathname === "/api/stitching/job-orders" && request.method === "GET") {
      const result = await db.prepare("SELECT * FROM stitching_job_orders ORDER BY created_at DESC, job_order_number").all<Record<string, unknown>>();
      return jsonResponse(result.results.map(orderFromRow));
    }
    if (url.pathname === "/api/stitching/job-orders" && request.method === "POST") {
      const order = (await request.json()) as Record<string, unknown>;
      const columns = Object.values(ORDER_FIELDS);
      const quantity = Number(order["itemCount"]);
      const quantityUnit = String(order["quantityUnit"] ?? "").trim().toLowerCase();
      const missing: string[] = [];
      if (!String(order["jobOrderNumber"] ?? "").trim()) missing.push("job order number");
      if (!String(order["unitName"] ?? "").trim()) missing.push("vendor name");
      if (!String(order["articleNumber"] ?? "").trim()) missing.push("article number");
      if (!Number.isFinite(quantity) || quantity <= 0) missing.push("quantity (must be greater than zero)");
      if (!["pieces", "meters"].includes(quantityUnit)) missing.push("quantity unit");
      if (missing.length) return jsonResponse({ error: `Please provide ${missing.join(", ")}.` }, 400);

      // Keep form values numeric when JSON clients send numeric strings and
      // supply safe defaults for older forms that omit optional timestamps.
      order["itemCount"] = quantity;
      order["quantityUnit"] = quantityUnit;
      order["createdAt"] = String(order["createdAt"] || new Date().toISOString());
      const values = Object.keys(ORDER_FIELDS).map((key) => order[key] ?? (key === "issueStatus" ? "not_issued" : key === "issuedAt" || key === "voucherNumber" ? null : ""));
      const updates = columns.slice(1).map((column) => `${column} = excluded.${column}`).join(", ");
      await db.prepare(`INSERT INTO stitching_job_orders (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")}) ON CONFLICT(job_order_number) DO UPDATE SET ${updates}`).bind(...values).run();
      return jsonResponse({ ok: true }, 201);
    }

    const dataRoute = url.pathname.match(/^\/api\/stitching\/(vouchers|received)(?:\/([^/]+))?$/);
    if (dataRoute) {
      const kind = dataRoute[1];
      const table = kind === "vouchers" ? "stitching_issued_vouchers" : "stitching_received_records";
      if (request.method === "GET" && !dataRoute[2]) {
        const records = await db.prepare(`SELECT payload_json FROM ${table} ORDER BY updated_at DESC`).all<{ payload_json: string }>();
        return jsonResponse(records.results.map((record) => JSON.parse(record.payload_json)));
      }
      if (request.method === "POST") {
        const payload = (await request.json()) as Record<string, unknown>;
        const jobOrderNumber = String(payload["jobOrderNumber"] || "");
        if (!jobOrderNumber) return jsonResponse({ error: "A job order number is required." }, 400);
        await db.prepare(`INSERT INTO ${table} (job_order_number, payload_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(job_order_number) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`)
          .bind(jobOrderNumber, JSON.stringify(payload), new Date().toISOString()).run();
        if (kind === "vouchers") {
          await db.prepare("UPDATE stitching_job_orders SET issue_status = 'issued', issued_at = ?, voucher_number = ? WHERE job_order_number = ?")
            .bind(payload["issuedAt"] ?? new Date().toISOString(), payload["voucherNumber"] ?? null, jobOrderNumber).run();
        }
        return jsonResponse({ ok: true });
      }
      return jsonResponse({ error: "Method not allowed." }, 405);
    }
    return jsonResponse({ error: "Unknown Stitching API endpoint." }, 404);
  } catch (error) {
    console.error("Stitching API error", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Database request failed." }, 400);
  }
}

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const apiResponse = await handleArticlesApi(request, env);
      if (apiResponse) return apiResponse;
      const stitchingResponse = await handleStitchingApi(request, env);
      if (stitchingResponse) return stitchingResponse;
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
