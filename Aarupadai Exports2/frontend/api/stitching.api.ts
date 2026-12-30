import { API_PATHS, type ApiOkResponse } from "@shared/api";
import type {
  StitchingDeliveryEntryDTO,
  StitchingJobOrder,
  StitchingOverviewDTO,
  StitchingPiEnquiryRowDTO,
  StitchingQuantityEntryDTO,
  StitchingReceivedDTO,
  StitchingReportDTO,
  StitchingVendorSummaryDTO,
  StitchingVoucherDTO,
} from "@shared/stitching";
import { apiFetch, apiPostJson } from "./client";

const LEGACY_KEYS = {
  orders: "ae_stitching_job_orders_v1",
  vouchers: "ae_stitching_piece_issued_vouchers_v1",
  received: "ae_stitching_job_order_deliveries_v1",
} as const;

let migrationPromise: Promise<void> | null = null;

function readLegacy(key: string): unknown[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * One-time migration for legacy browser-only records.
 * D1 is the single source of truth; we never merge stale localStorage rows over live D1 reads.
 */
async function migrateLegacyStitchingData(): Promise<void> {
  if (typeof window === "undefined") return;
  if (migrationPromise) return migrationPromise;

  migrationPromise = (async () => {
    const groups = [
      [API_PATHS.stitchingJobOrders, readLegacy(LEGACY_KEYS.orders)],
      [API_PATHS.stitchingVouchers, readLegacy(LEGACY_KEYS.vouchers)],
      [API_PATHS.stitchingReceived, readLegacy(LEGACY_KEYS.received)],
    ] as const;

    if (groups.every(([, records]) => records.length === 0)) return;

    try {
      for (const [url, records] of groups) {
        for (const record of records) {
          await apiPostJson(url, record, "POST");
        }
      }
      window.localStorage.removeItem(LEGACY_KEYS.orders);
      window.localStorage.removeItem(LEGACY_KEYS.vouchers);
      window.localStorage.removeItem(LEGACY_KEYS.received);
    } catch (error) {
      console.warn("Could not migrate legacy stitching records; retaining them locally.", error);
    }
  })();

  return migrationPromise;
}

export type StitchingQuantityEntry = StitchingQuantityEntryDTO;
export type StitchingDeliveryEntry = StitchingDeliveryEntryDTO;
export type StitchingVoucher = StitchingVoucherDTO;
export type StitchingReceivedRecord = StitchingReceivedDTO;

export async function readStitchingJobOrders(): Promise<StitchingJobOrder[]> {
  await migrateLegacyStitchingData();
  return apiFetch<StitchingJobOrder[]>(API_PATHS.stitchingJobOrders);
}

export async function readStitchingVouchers(): Promise<StitchingVoucher[]> {
  await migrateLegacyStitchingData();
  return apiFetch<StitchingVoucher[]>(API_PATHS.stitchingVouchers);
}

export async function readStitchingReceived(): Promise<StitchingReceivedRecord[]> {
  await migrateLegacyStitchingData();
  return apiFetch<StitchingReceivedRecord[]>(API_PATHS.stitchingReceived);
}

export async function readStitchingInventoryRecords() {
  await migrateLegacyStitchingData();
  const [orders, vouchers, received] = await Promise.all([
    apiFetch<StitchingJobOrder[]>(API_PATHS.stitchingJobOrders),
    apiFetch<StitchingVoucher[]>(API_PATHS.stitchingVouchers),
    apiFetch<StitchingReceivedRecord[]>(API_PATHS.stitchingReceived),
  ]);
  return { orders, vouchers, received };
}

export function fetchStitchingOverview(): Promise<StitchingOverviewDTO> {
  return apiFetch<StitchingOverviewDTO>(API_PATHS.stitchingOverview);
}

export function fetchStitchingInventory(articleNumber?: string) {
  const qs = articleNumber ? `?articleNumber=${encodeURIComponent(articleNumber)}` : "";
  return apiFetch<{
    orders: StitchingJobOrder[];
    vouchers: StitchingVoucher[];
    received: StitchingReceivedRecord[];
    articles: Array<{
      articleNo: string;
      articleName: string;
      category: string;
      fabricType: string;
      orderedPieces: number;
      issuedPieces: number;
      deliveredPieces: number;
      orderCount: number;
    }>;
  }>(`${API_PATHS.stitchingInventory}${qs}`);
}

export function fetchStitchingVendors(vendorId?: string): Promise<StitchingVendorSummaryDTO[]> {
  const qs = vendorId ? `?vendorId=${encodeURIComponent(vendorId)}` : "";
  return apiFetch<StitchingVendorSummaryDTO[]>(`${API_PATHS.stitchingVendors}${qs}`);
}

export function fetchStitchingPiEnquiry(filters?: {
  pi?: string;
  article?: string;
  color?: string;
}): Promise<StitchingPiEnquiryRowDTO[]> {
  const params = new URLSearchParams();
  if (filters?.pi) params.set("pi", filters.pi);
  if (filters?.article) params.set("article", filters.article);
  if (filters?.color) params.set("color", filters.color);
  const qs = params.toString();
  return apiFetch<StitchingPiEnquiryRowDTO[]>(`${API_PATHS.stitchingPiEnquiry}${qs ? `?${qs}` : ""}`);
}

export function fetchStitchingReport(filters?: {
  pi?: string;
  article?: string;
  color?: string;
}): Promise<StitchingReportDTO> {
  const params = new URLSearchParams();
  if (filters?.pi) params.set("pi", filters.pi);
  if (filters?.article) params.set("article", filters.article);
  if (filters?.color) params.set("color", filters.color);
  const qs = params.toString();
  return apiFetch<StitchingReportDTO>(`${API_PATHS.stitchingReport}${qs ? `?${qs}` : ""}`);
}

export function writeStitchingJobOrder(order: StitchingJobOrder): Promise<ApiOkResponse> {
  return apiPostJson<ApiOkResponse>(API_PATHS.stitchingJobOrders, order, "POST");
}

export function deleteStitchingJobOrder(jobOrderNumber: string): Promise<ApiOkResponse> {
  return apiFetch<ApiOkResponse>(
    `${API_PATHS.stitchingJobOrders}/${encodeURIComponent(jobOrderNumber)}`,
    { method: "DELETE" },
  );
}

export function deleteStitchingVoucher(jobOrderNumber: string): Promise<ApiOkResponse> {
  return apiFetch<ApiOkResponse>(
    `${API_PATHS.stitchingVouchers}/${encodeURIComponent(jobOrderNumber)}`,
    { method: "DELETE" },
  );
}

export function deleteStitchingReceived(jobOrderNumber: string): Promise<ApiOkResponse> {
  return apiFetch<ApiOkResponse>(
    `${API_PATHS.stitchingReceived}/${encodeURIComponent(jobOrderNumber)}`,
    { method: "DELETE" },
  );
}
