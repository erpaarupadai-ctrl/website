import { API_PATHS, type ApiOkResponse } from "@shared/api";
import type { PackingDay } from "@shared/department-sheets";
import { apiFetch, apiPostJson } from "./client";

export function fetchPackingDay(): Promise<PackingDay> {
  return apiFetch<PackingDay>(API_PATHS.packingDay);
}

export function savePackingDay(day: PackingDay): Promise<ApiOkResponse> {
  return apiPostJson<ApiOkResponse>(API_PATHS.packingDay, day, "PUT");
}

export function clearPackingDay(): Promise<ApiOkResponse> {
  return apiFetch<ApiOkResponse>(API_PATHS.packingDay, { method: "DELETE" });
}
