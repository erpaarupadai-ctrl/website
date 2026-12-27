import { API_PATHS, type ApiOkResponse } from "@shared/api";
import type {
  DepartmentSuggestionsDTO,
  PackingDay,
  PackingSummaryDTO,
} from "@shared/department-sheets";
import { apiFetch, apiPostJson } from "./client";

export function fetchPackingDay(): Promise<PackingDay> {
  return apiFetch<PackingDay>(API_PATHS.packingDay);
}

export function fetchPackingSummary(id = "current"): Promise<PackingSummaryDTO> {
  return apiFetch<PackingSummaryDTO>(`${API_PATHS.packingSummary}?id=${encodeURIComponent(id)}`);
}

export function fetchPackingSuggestions(): Promise<DepartmentSuggestionsDTO> {
  return apiFetch<DepartmentSuggestionsDTO>(API_PATHS.packingSuggestions);
}

export function savePackingDay(
  day: PackingDay,
): Promise<ApiOkResponse & { id: string; summary: PackingSummaryDTO }> {
  return apiPostJson<ApiOkResponse & { id: string; summary: PackingSummaryDTO }>(
    API_PATHS.packingDay,
    day,
    "PUT",
  );
}

export function archivePackingDay(
  clear = false,
): Promise<ApiOkResponse & { id: string; createdAt: string }> {
  return apiFetch<ApiOkResponse & { id: string; createdAt: string }>(
    `${API_PATHS.packingArchive}${clear ? "?clear=true" : ""}`,
    { method: "POST" },
  );
}

export function clearPackingDay(): Promise<ApiOkResponse> {
  return apiFetch<ApiOkResponse>(API_PATHS.packingDay, { method: "DELETE" });
}
