import { API_PATHS } from "@shared/api";
import type {
  DepartmentExport,
  DepartmentExportSummaryDTO,
  ProductionFlowItemDTO,
} from "@shared/department-sheets";
import { apiFetch, apiPostJson } from "./client";

export function fetchDepartmentExports(
  department?: DepartmentExport["department"],
  filters?: { q?: string; piNo?: string; articleNo?: string },
): Promise<DepartmentExport[]> {
  const params = new URLSearchParams();
  if (department) params.set("department", department);
  if (filters?.q) params.set("q", filters.q);
  if (filters?.piNo) params.set("piNo", filters.piNo);
  if (filters?.articleNo) params.set("articleNo", filters.articleNo);
  const qs = params.toString();
  return apiFetch<DepartmentExport[]>(`${API_PATHS.departmentExports}${qs ? `?${qs}` : ""}`);
}

export function fetchDepartmentExportSummaries(
  department?: DepartmentExport["department"],
): Promise<DepartmentExportSummaryDTO[]> {
  const qs = department ? `?department=${encodeURIComponent(department)}` : "";
  return apiFetch<DepartmentExportSummaryDTO[]>(`${API_PATHS.departmentExportSummaries}${qs}`);
}

export function fetchProductionFlow(filters?: {
  piNo?: string;
  articleNo?: string;
}): Promise<ProductionFlowItemDTO[]> {
  const params = new URLSearchParams();
  if (filters?.piNo) params.set("piNo", filters.piNo);
  if (filters?.articleNo) params.set("articleNo", filters.articleNo);
  const qs = params.toString();
  return apiFetch<ProductionFlowItemDTO[]>(`${API_PATHS.departmentFlow}${qs ? `?${qs}` : ""}`);
}

export function fetchDepartmentExport(id: string): Promise<DepartmentExport> {
  return apiFetch<DepartmentExport>(`${API_PATHS.departmentExports}/${encodeURIComponent(id)}`);
}

export function saveDepartmentExport(
  record: DepartmentExport,
): Promise<{ ok: true; id: string; summary: DepartmentExportSummaryDTO }> {
  return apiPostJson<{ ok: true; id: string; summary: DepartmentExportSummaryDTO }>(
    API_PATHS.departmentExports,
    record,
    "POST",
  );
}

export function deleteDepartmentExport(id: string): Promise<{ ok: true; deleted: true }> {
  return apiFetch<{ ok: true; deleted: true }>(
    `${API_PATHS.departmentExports}/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}
