import {
  ARTICLE_TABLE_SCHEMAS,
  type ArticleData,
  type ArticleRow,
  type ArticleTableKey,
} from "@shared/articles";
import type { D1Database } from "./d1";

export async function listAllArticleData(db: D1Database): Promise<ArticleData> {
  const [articles, requirements, stock] = await Promise.all([
    db
      .prepare(
        "SELECT article_no, article_name, category, fabric_type, consumption_value, colors FROM articles ORDER BY article_no",
      )
      .all<ArticleRow>(),
    db
      .prepare(
        "SELECT req_id, article_no, product, quality, qty_per_piece, rate, note FROM article_requirements ORDER BY req_id",
      )
      .all<ArticleRow>(),
    db
      .prepare(
        "SELECT stock_id, article_no, colour, size, qty_in_stock, godown, last_updated FROM article_stock ORDER BY stock_id",
      )
      .all<ArticleRow>(),
  ]);

  return {
    articles: articles.results,
    requirements: requirements.results,
    stock: stock.results,
  };
}

export async function listArticleTable(
  db: D1Database,
  tableKey: ArticleTableKey,
): Promise<ArticleRow[]> {
  const schema = ARTICLE_TABLE_SCHEMAS[tableKey];
  const result = await db
    .prepare(
      `SELECT ${schema.columns.join(", ")} FROM ${schema.sql} ORDER BY ${schema.primaryKey}`,
    )
    .all<ArticleRow>();
  return result.results;
}

export async function getArticleRow(
  db: D1Database,
  tableKey: ArticleTableKey,
  recordId: string,
): Promise<ArticleRow | null> {
  const schema = ARTICLE_TABLE_SCHEMAS[tableKey];
  return db
    .prepare(
      `SELECT ${schema.columns.join(", ")} FROM ${schema.sql} WHERE ${schema.primaryKey} = ?`,
    )
    .bind(recordId)
    .first<ArticleRow>();
}

export async function insertArticleRow(
  db: D1Database,
  tableKey: ArticleTableKey,
  values: (string | number)[],
): Promise<void> {
  const schema = ARTICLE_TABLE_SCHEMAS[tableKey];
  const placeholders = schema.columns.map(() => "?").join(", ");
  await db
    .prepare(`INSERT INTO ${schema.sql} (${schema.columns.join(", ")}) VALUES (${placeholders})`)
    .bind(...values)
    .run();
}

export async function updateArticleRow(
  db: D1Database,
  tableKey: ArticleTableKey,
  recordId: string,
  columns: string[],
  values: (string | number)[],
): Promise<number> {
  const schema = ARTICLE_TABLE_SCHEMAS[tableKey];
  const assignments = columns.map((column) => `${column} = ?`).join(", ");
  const result = await db
    .prepare(`UPDATE ${schema.sql} SET ${assignments} WHERE ${schema.primaryKey} = ?`)
    .bind(...values, recordId)
    .run();
  return result.meta?.changes ?? 1;
}

export async function deleteArticleRow(
  db: D1Database,
  tableKey: ArticleTableKey,
  recordId: string,
): Promise<number> {
  const schema = ARTICLE_TABLE_SCHEMAS[tableKey];
  const result = await db
    .prepare(`DELETE FROM ${schema.sql} WHERE ${schema.primaryKey} = ?`)
    .bind(recordId)
    .run();
  return result.meta?.changes ?? 1;
}

