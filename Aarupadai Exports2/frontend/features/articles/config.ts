import type { ArticleTableKey } from "@shared/articles";

export type ArticleFieldConfig = {
  key: string;
  label: string;
  type?: "text" | "number" | "date" | "article";
  min?: number;
  step?: string;
  optional?: boolean;
};

export type ArticleTableConfig = {
  title: string;
  note: string;
  key: string;
  singular: string;
  fields: ArticleFieldConfig[];
};

export const ARTICLE_TABLE_CONFIGS: Record<ArticleTableKey, ArticleTableConfig> = {
  articles: {
    title: "Articles",
    note: "One row for each fabric or product, with its consumption value and colors.",
    key: "article_no",
    singular: "article",
    fields: [
      { key: "article_no", label: "Article number" },
      { key: "article_name", label: "Article name" },
      { key: "category", label: "Category", optional: true },
      { key: "fabric_type", label: "Fabric type", optional: true },
      { key: "consumption_value", label: "Consumption value", type: "number", min: 0, step: "0.001" },
    ],
  },
  requirements: {
    title: "Requirements",
    note: "Materials and requirements for each article.",
    key: "req_id",
    singular: "requirement",
    fields: [
      { key: "req_id", label: "Requirement ID" },
      { key: "article_no", label: "Article number", type: "article" },
      { key: "product", label: "Product" },
      { key: "quality", label: "Quality", optional: true },
      { key: "qty_per_piece", label: "Quantity per piece", optional: true },
      { key: "rate", label: "Rate (₹)", type: "number", min: 0, step: "0.01" },
      { key: "note", label: "Note", optional: true },
    ],
  },
  stock: {
    title: "Stock",
    note: "Existing stock by article, colour, size, and godown.",
    key: "stock_id",
    singular: "stock item",
    fields: [
      { key: "stock_id", label: "Stock ID" },
      { key: "article_no", label: "Article number", type: "article" },
      { key: "colour", label: "Colour", optional: true },
      { key: "size", label: "Size", optional: true },
      { key: "qty_in_stock", label: "Quantity in stock", type: "number", min: 0, step: "0.01" },
      { key: "godown", label: "Godown", optional: true },
      { key: "last_updated", label: "Last updated", type: "date", optional: true },
    ],
  },
};

