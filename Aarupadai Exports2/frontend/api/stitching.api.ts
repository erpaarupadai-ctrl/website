import { API_PATHS, type ApiOkResponse } from "@shared/api";
import type { StitchingJobOrder } from "@shared/stitching";
import { apiFetch, apiPostJson } from "./client";

const LEGACY_KEYS = {
  orders: "ae_stitching_job_orders_v1",
  vouchers: "ae_stitching_piece_issued_vouchers_v1",
  received: "ae_stitching_job_order_deliveries_v1",
} as const;
const LOCAL_KEYS = {
  orders: "ae_stitching_local_job_orders_v1",
  vouchers: "ae_stitching_local_vouchers_v1",
  received: "ae_stitching_local_received_v1",
} as const;

function readLocalRecords<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value as T[] : [];
  } catch {
    return [];
  }
}

function mergeByJobOrder<T extends { jobOrderNumber: string }>(
  local: T[],
  database: T[],
): T[] {
  const records = new Map<string, T>();
  for (const record of local) records.set(String(record.jobOrderNumber), record);
  for (const record of database) records.set(String(record.jobOrderNumber), record);
  return [...records.values()];
}

async function migrateLegacyStitchingData(): Promise<void> {
  if (typeof window === "undefined") return;
  const legacyStorage = window.localStorage;
  const readLegacy = (key: string): unknown[] => {
    try {
      const parsed = JSON.parse(legacyStorage.getItem(key) ?? "[]") as unknown;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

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
    legacyStorage.removeItem(LEGACY_KEYS.orders);
    legacyStorage.removeItem(LEGACY_KEYS.vouchers);
    legacyStorage.removeItem(LEGACY_KEYS.received);
  } catch (error) {
    console.warn("Could not migrate legacy stitching records; keeping them in local storage.", error);
  }
}

export async function readStitchingJobOrders(): Promise<StitchingJobOrder[]> {
  await migrateLegacyStitchingData();
  const [database, legacy, local] = await Promise.all([
    apiFetch<StitchingJobOrder[]>(API_PATHS.stitchingJobOrders),
    Promise.resolve(readLocalRecords<StitchingJobOrder>(LEGACY_KEYS.orders)),
    Promise.resolve(readLocalRecords<StitchingJobOrder>(LOCAL_KEYS.orders)),
  ]);
  return mergeByJobOrder([...legacy, ...local], database);
}

export type StitchingQuantityEntry = { date?: string; quantity?: number; weightKg?: number };
export type StitchingDeliveryEntry = { date?: string; dcNumber?: string; pieces?: number; weightKg?: number; billNumber?: string };
export type StitchingVoucher = {
  jobOrderNumber: string;
  voucherNumber?: string;
  issuedAt?: string;
  quantity?: number;
  quantityTotal?: number;
  weightKg?: number;
  quantityEntries?: StitchingQuantityEntry[];
  meterEntries?: Array<{ date?: string; meters?: number; weightKg?: number }>;
  meterTotal?: number;
  consumptionValue?: number | null;
  estimatedPieces?: number | null;
};
export type StitchingReceivedRecord = {
  jobOrderNumber: string;
  deliveries?: StitchingDeliveryEntry[];
  returnedItems?: boolean;
  returnedPieces?: number;
  returnedReason?: string;
};

export async function readStitchingVouchers(): Promise<StitchingVoucher[]> {
  const [database, legacy, local] = await Promise.all([
    apiFetch<StitchingVoucher[]>(API_PATHS.stitchingVouchers),
    Promise.resolve(readLocalRecords<StitchingVoucher>(LEGACY_KEYS.vouchers)),
    Promise.resolve(readLocalRecords<StitchingVoucher>(LOCAL_KEYS.vouchers)),
  ]);
  return mergeByJobOrder([...legacy, ...local], database);
}

export async function readStitchingReceived(): Promise<StitchingReceivedRecord[]> {
  const [database, legacy, local] = await Promise.all([
    apiFetch<StitchingReceivedRecord[]>(API_PATHS.stitchingReceived),
    Promise.resolve(readLocalRecords<StitchingReceivedRecord>(LEGACY_KEYS.received)),
    Promise.resolve(readLocalRecords<StitchingReceivedRecord>(LOCAL_KEYS.received)),
  ]);
  return mergeByJobOrder([...legacy, ...local], database);
}

export async function readStitchingInventoryRecords() {
  await migrateLegacyStitchingData();
  const [orders, vouchers, received] = await Promise.all([
    apiFetch<StitchingJobOrder[]>(API_PATHS.stitchingJobOrders),
    readStitchingVouchers(),
    readStitchingReceived(),
  ]);
  return { orders, vouchers, received };
}

export function writeStitchingJobOrder(order: StitchingJobOrder): Promise<ApiOkResponse> {
  return apiPostJson<ApiOkResponse>(API_PATHS.stitchingJobOrders, order, "POST");
}

