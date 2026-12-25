import type {
  CuttingJobOrderDetailDTO,
  CuttingListResponseDTO,
  CuttingSummaryDTO,
} from "@shared/cutting";
import { API_PATHS } from "@shared/api";

export class CuttingApiError extends Error {
  status: number;
  fieldErrors: Record<string, string> | undefined;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "CuttingApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const errObj =
      payload && typeof payload === "object"
        ? (payload as { error?: string; fieldErrors?: Record<string, string> })
        : {};
    throw new CuttingApiError(
      errObj.error ?? `Request failed (${response.status})`,
      response.status,
      errObj.fieldErrors,
    );
  }
  return payload as T;
}

export interface CuttingJobWritePayload {
  piNo: string;
  orderDate: string;
  completionDate: string;
  articleNo: string;
  colour: string;
  teamName: string;
  contactNo: string;
  address: string;
  fabricQuality: string;
  fabricWidth: number | null;
  endCondition: string;
  pcsRate: number;
  rows: Array<{
    id?: string;
    cuttingSize: string;
    sizeTolerance: string;
    pieces: number;
  }>;
}

export function fetchCuttingSummary(date?: string): Promise<CuttingSummaryDTO> {
  const qs = date ? `?date=${encodeURIComponent(date)}` : "";
  return requestJson<CuttingSummaryDTO>(`${API_PATHS.cuttingSummary}${qs}`);
}

export function fetchNextJobOrderNo(year?: number): Promise<{ jobOrderNo: string }> {
  const qs = year ? `?year=${encodeURIComponent(String(year))}` : "";
  return requestJson<{ jobOrderNo: string }>(`${API_PATHS.cuttingNextJobNo}${qs}`);
}

export function fetchCuttingJobs(filters?: {
  q?: string | undefined;
  piNo?: string | undefined;
  articleNo?: string | undefined;
  colour?: string | undefined;
  status?: "all" | "pending" | "confirmed" | undefined;
  orderDate?: string | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}): Promise<CuttingListResponseDTO> {
  const params = new URLSearchParams();
  if (filters?.q) params.set("q", filters.q);
  if (filters?.piNo) params.set("piNo", filters.piNo);
  if (filters?.articleNo) params.set("articleNo", filters.articleNo);
  if (filters?.colour) params.set("colour", filters.colour);
  if (filters?.status && filters.status !== "all") {
    params.set("status", filters.status);
  }
  if (filters?.orderDate) params.set("orderDate", filters.orderDate);
  if (filters?.limit !== undefined) params.set("limit", String(filters.limit));
  if (filters?.offset !== undefined) {
    params.set("offset", String(filters.offset));
  }
  const qs = params.toString();
  return requestJson<CuttingListResponseDTO>(`${API_PATHS.cuttingJobs}${qs ? `?${qs}` : ""}`);
}

export function fetchCuttingJobByNo(jobOrderNo: string): Promise<CuttingJobOrderDetailDTO> {
  return requestJson<CuttingJobOrderDetailDTO>(
    `${API_PATHS.cuttingJobs}/${encodeURIComponent(jobOrderNo)}`,
  );
}

export function createCuttingJobApi(
  payload: CuttingJobWritePayload,
): Promise<CuttingJobOrderDetailDTO> {
  return requestJson<CuttingJobOrderDetailDTO>(API_PATHS.cuttingJobs, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateCuttingJobApi(
  jobOrderNo: string,
  payload: CuttingJobWritePayload,
): Promise<CuttingJobOrderDetailDTO> {
  return requestJson<CuttingJobOrderDetailDTO>(
    `${API_PATHS.cuttingJobs}/${encodeURIComponent(jobOrderNo)}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
  );
}

export function deleteCuttingJobApi(
  jobOrderNo: string,
): Promise<{ deleted: true; jobOrderNo: string }> {
  return requestJson<{ deleted: true; jobOrderNo: string }>(
    `${API_PATHS.cuttingJobs}/${encodeURIComponent(jobOrderNo)}`,
    { method: "DELETE" },
  );
}

export function issueCuttingVoucherApi(
  jobOrderNo: string,
  note?: string,
): Promise<CuttingJobOrderDetailDTO> {
  return requestJson<CuttingJobOrderDetailDTO>(
    `${API_PATHS.cuttingJobs}/${encodeURIComponent(jobOrderNo)}/issue`,
    {
      method: "POST",
      body: JSON.stringify({ note: note ?? "" }),
    },
  );
}

export function reopenCuttingVoucherApi(
  jobOrderNo: string,
  note?: string,
): Promise<CuttingJobOrderDetailDTO> {
  return requestJson<CuttingJobOrderDetailDTO>(
    `${API_PATHS.cuttingJobs}/${encodeURIComponent(jobOrderNo)}/unissue`,
    {
      method: "POST",
      body: JSON.stringify({ note: note ?? "" }),
    },
  );
}
