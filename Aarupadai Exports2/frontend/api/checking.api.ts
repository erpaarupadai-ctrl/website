import { API_PATHS, type ApiOkResponse } from "@shared/api";
import type { CheckingShift } from "@shared/department-sheets";
import { apiFetch, apiPostJson } from "./client";

export function fetchCheckingShift(): Promise<CheckingShift | null> {
  return apiFetch<CheckingShift | null>(API_PATHS.checkingShift);
}

export function saveCheckingShift(shift: CheckingShift): Promise<ApiOkResponse> {
  return apiPostJson<ApiOkResponse>(API_PATHS.checkingShift, shift, "PUT");
}

export function clearCheckingShift(): Promise<ApiOkResponse> {
  return apiFetch<ApiOkResponse>(API_PATHS.checkingShift, { method: "DELETE" });
}
