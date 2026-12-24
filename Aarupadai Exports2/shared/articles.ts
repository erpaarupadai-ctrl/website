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
    columns: ["article_no", "article_name", "category", "fabric_type"],
    required: ["article_no", "article_name"],
    numeric: [],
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

export function isArticleTableKey(value: string | undefined): value is ArticleTableKey {
  return value === "articles" || value === "requirements" || value === "stock";
}
