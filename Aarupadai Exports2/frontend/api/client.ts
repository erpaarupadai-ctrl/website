import type { ApiErrorResponse } from "@shared/api";

export class ApiClientError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
  }
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    ...options,
  });

  const payload = (await response.json().catch(() => ({}))) as T & Partial<ApiErrorResponse>;
  if (!response.ok) {
    throw new ApiClientError(payload.error || "Request failed.", response.status);
  }
  return payload;
}

export async function apiPostJson<T>(
  url: string,
  body: unknown,
  method: "POST" | "PUT" = "POST",
): Promise<T> {
  return apiFetch<T>(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
