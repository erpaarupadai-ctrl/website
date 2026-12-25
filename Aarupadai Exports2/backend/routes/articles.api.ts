import {
  ARTICLE_TABLE_SCHEMAS,
  isArticleTableKey,
  articleColors,
  type ArticleTableSchema,
} from "@shared/articles";
import { API_PATHS } from "@shared/api";
import {
  deleteArticleRow,
  getArticleRow,
  insertArticleRow,
  listAllArticleData,
  listArticleTable,
  updateArticleRow,
} from "../db/articles.repository";
import { getStitchingDb } from "../db/d1";
import { jsonResponse, readJsonBody } from "../utils/http";

function validateAndNormalizeRow(
  schema: ArticleTableSchema,
  columns: readonly string[],
  body: Record<string, unknown>,
  skipPrimaryKey: boolean,
): { values: (string | number)[] } | { error: string } {
  const required = skipPrimaryKey
    ? schema.required.filter((column) => column !== schema.primaryKey)
    : schema.required;
  const missing = required.filter((column) => String(body[column] ?? "").trim() === "");
  if (missing.length) {
    return { error: `Fill in required fields: ${missing.join(", ")}.` };
  }

  const values = columns.map((column) => {
    if (column === "colors") return JSON.stringify(articleColors(body[column]));
    if (schema.numeric.includes(column)) {
      const parsed = Number(body[column] ?? 0);
      return Number.isFinite(parsed) ? parsed : NaN;
    }
    if (column === "last_updated" && !String(body[column] ?? "").trim()) {
      return new Date().toISOString().slice(0, 10);
    }
    return String(body[column] ?? "").trim();
  });

  if (values.some((value) => typeof value === "number" && (!Number.isFinite(value) || value < 0))) {
    return { error: "Numeric fields must be valid non-negative numbers." };
  }

  return { values };
}

export async function handleArticlesApi(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== API_PATHS.articles && !url.pathname.startsWith(`${API_PATHS.articles}/`)) {
    return null;
  }

  const db = getStitchingDb(env);
  if (!db) return jsonResponse({ error: "The Articles D1 binding is unavailable." }, 503);

  try {
    if (url.pathname === API_PATHS.articles && request.method === "GET") {
      return jsonResponse(await listAllArticleData(db));
    }

    const match = url.pathname.match(/^\/api\/articles\/(articles|requirements|stock)(?:\/([^/]+))?$/);
    if (!match || !isArticleTableKey(match[1])) {
      return jsonResponse({ error: "Unknown Articles API endpoint." }, 404);
    }

    const tableKey = match[1];
    const schema = ARTICLE_TABLE_SCHEMAS[tableKey];
    const recordId = match[2] ? decodeURIComponent(match[2]) : undefined;

    if (request.method === "GET" && !recordId) {
      return jsonResponse(await listArticleTable(db, tableKey));
    }

    if (request.method === "GET" && recordId) {
      const row = await getArticleRow(db, tableKey, recordId);
      if (!row) return jsonResponse({ error: "Record not found." }, 404);
      return jsonResponse(row);
    }

    if (request.method === "POST" && !recordId) {
      const body = await readJsonBody(request);
      const parsed = validateAndNormalizeRow(schema, schema.columns, body, false);
      if ("error" in parsed) return jsonResponse({ error: parsed.error }, 400);
      await insertArticleRow(db, tableKey, parsed.values);
      return jsonResponse({ ok: true }, 201);
    }

    if (request.method === "PUT" && recordId) {
      const body = await readJsonBody(request);
      const columns = schema.columns.filter((column) => column !== schema.primaryKey);
      const parsed = validateAndNormalizeRow(schema, columns, body, true);
      if ("error" in parsed) return jsonResponse({ error: parsed.error }, 400);
      const changes = await updateArticleRow(db, tableKey, recordId, columns, parsed.values);
      if (changes === 0) return jsonResponse({ error: "Record not found." }, 404);
      return jsonResponse({ ok: true });
    }

    if (request.method === "DELETE" && recordId) {
      const changes = await deleteArticleRow(db, tableKey, recordId);
      if (changes === 0) return jsonResponse({ error: "Record not found." }, 404);
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: "Method not allowed." }, 405);
  } catch (error) {
    console.error("Articles API error", error);
    const message = error instanceof Error ? error.message : "Database request failed.";
    return jsonResponse({ error: message }, 400);
  }
}

