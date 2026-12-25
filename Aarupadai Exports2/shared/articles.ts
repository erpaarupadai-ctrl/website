export type ArticleRow = Record<string, string | number>;

export type ArticleTableKey = "articles" | "requirements" | "stock";

export type ArticleData = {
  articles: ArticleRow[];
  requirements: ArticleRow[];
  stock: ArticleRow[];
};

export type ArticleTableSchema = {
  sql: string;
  primaryKey: string;
  columns: readonly string[];
  required: readonly string[];
  numeric: readonly string[];
};

export const ARTICLE_TABLE_SCHEMAS: Record<ArticleTableKey, ArticleTableSchema> = {
  articles: {
    sql: "articles",
    primaryKey: "article_no",
    columns: ["article_no", "article_name", "category", "fabric_type", "consumption_value", "colors"],
    required: ["article_no", "article_name"],
    numeric: ["consumption_value"],
  },
  requirements: {
    sql: "article_requirements",
    primaryKey: "req_id",
    columns: ["req_id", "article_no", "product", "quality", "qty_per_piece", "rate", "note"],
    required: ["req_id", "article_no", "product"],
    numeric: ["rate"],
  },
  stock: {
    sql: "article_stock",
    primaryKey: "stock_id",
    columns: ["stock_id", "article_no", "colour", "size", "qty_in_stock", "godown", "last_updated"],
    required: ["stock_id", "article_no"],
    numeric: ["qty_in_stock"],
  },
};

export function articleColors(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((color) => String(color).trim()).filter(Boolean);
  }
  const text = String(value ?? "").trim();
  if (!text) return [];
  try {
    const parsed: unknown = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed.map((color) => String(color).trim()).filter(Boolean);
  } catch {
    // Older or manually entered values may be comma separated.
  }
  return text.split(",").map((color) => color.trim()).filter(Boolean);
}

export function isArticleTableKey(value: string | undefined): value is ArticleTableKey {
  return value === "articles" || value === "requirements" || value === "stock";
}
