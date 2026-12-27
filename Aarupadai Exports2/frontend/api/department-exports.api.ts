import { API_PATHS } from "@shared/api";
import type { DepartmentExport } from "@shared/department-sheets";
import { apiFetch, apiPostJson } from "./client";

export function fetchDepartmentExports(department?: DepartmentExport["department"]): Promise<DepartmentExport[]> {
  return apiFetch<DepartmentExport[]>(`${API_PATHS.departmentExports}${department ? `?department=${department}` : ""}`);
}

export function fetchDepartmentExport(id: string): Promise<DepartmentExport> {
  return apiFetch<DepartmentExport>(`${API_PATHS.departmentExports}/${encodeURIComponent(id)}`);
}

export function saveDepartmentExport(record: DepartmentExport): Promise<{ ok: true }> {
  return apiPostJson<{ ok: true }>(API_PATHS.departmentExports, record, "POST");
}
