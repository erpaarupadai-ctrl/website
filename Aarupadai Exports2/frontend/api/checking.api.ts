import { API_PATHS, type ApiOkResponse } from "@shared/api";
import type {
  CheckingShift,
  CheckingSummaryDTO,
  DepartmentSuggestionsDTO,
} from "@shared/department-sheets";
import { apiFetch, apiPostJson } from "./client";

export function fetchCheckingShift(): Promise<CheckingShift | null> {
  return apiFetch<CheckingShift | null>(API_PATHS.checkingShift);
}

export function fetchCheckingSummary(id = "current"): Promise<CheckingSummaryDTO> {
  return apiFetch<CheckingSummaryDTO>(`${API_PATHS.checkingSummary}?id=${encodeURIComponent(id)}`);
}

export function fetchCheckingSuggestions(): Promise<DepartmentSuggestionsDTO> {
  return apiFetch<DepartmentSuggestionsDTO>(API_PATHS.checkingSuggestions);
}

export function saveCheckingShift(
  shift: CheckingShift,
): Promise<ApiOkResponse & { id: string; summary: CheckingSummaryDTO }> {
  return apiPostJson<ApiOkResponse & { id: string; summary: CheckingSummaryDTO }>(
    API_PATHS.checkingShift,
    shift,
    "PUT",
  );
}

export function archiveCheckingShift(
  clear = false,
): Promise<ApiOkResponse & { id: string; createdAt: string }> {
  return apiFetch<ApiOkResponse & { id: string; createdAt: string }>(
    `${API_PATHS.checkingArchive}${clear ? "?clear=true" : ""}`,
    { method: "POST" },
  );
}

export function clearCheckingShift(): Promise<ApiOkResponse> {
  return apiFetch<ApiOkResponse>(API_PATHS.checkingShift, { method: "DELETE" });
}
