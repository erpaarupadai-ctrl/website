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

async function handleArticlesApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/articles")) return null;
  const db = (env as { STITCHING_JOB_ORDERS_DB?: D1Database } | undefined)?.STITCHING_JOB_ORDERS_DB;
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
