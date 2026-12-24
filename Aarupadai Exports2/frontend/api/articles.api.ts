import { API_PATHS, type ApiOkResponse } from "@shared/api";
import type { ArticleData, ArticleRow, ArticleTableKey } from "@shared/articles";
import { apiFetch, apiPostJson } from "./client";

export function fetchArticleData(): Promise<ArticleData> {
  return apiFetch<ArticleData>(API_PATHS.articles);
}

export function createArticleRow(table: ArticleTableKey, values: ArticleRow): Promise<ApiOkResponse> {
  return apiPostJson<ApiOkResponse>(`${API_PATHS.articles}/${table}`, values, "POST");
}

export function updateArticleRow(
  table: ArticleTableKey,
  id: string,
  values: ArticleRow,
): Promise<ApiOkResponse> {
  return apiPostJson<ApiOkResponse>(
    `${API_PATHS.articles}/${table}/${encodeURIComponent(id)}`,
    values,
    "PUT",
  );
}

export function deleteArticleRow(table: ArticleTableKey, id: string): Promise<ApiOkResponse> {
  return apiFetch<ApiOkResponse>(`${API_PATHS.articles}/${table}/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

