import {
  STITCHING_ORDER_FIELDS,
  type StitchingJobOrder,
  type StitchingOverviewDTO,
  type StitchingPiEnquiryRowDTO,
  type StitchingReceivedDTO,
  type StitchingReportDTO,
  type StitchingReportRowDTO,
  type StitchingVendorSummaryDTO,
  type StitchingVoucherDTO,
} from "@shared/stitching";
import type { D1Database } from "./d1";

export type StitchingRecordKind = "vouchers" | "received";

const MISSING_ORDER_COLUMN_DEFINITIONS: Record<string, string> = {
  pi_total_pieces: "REAL",
  consumption_value: "REAL",
};

const RECORD_TABLES: Record<StitchingRecordKind, string> = {
  vouchers: "stitching_issued_vouchers",
  received: "stitching_received_records",
};

function safeParseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function orderFromRow(row: Record<string, unknown>): StitchingJobOrder {
  return Object.fromEntries(
    Object.entries(STITCHING_ORDER_FIELDS).map(([key, column]) => [
      key,
      row[column] ??
        (key === "piTotalPieces" || key === "consumptionValue"
          ? null
          : key === "issueStatus"
            ? "not_issued"
            : key === "issuedAt" || key === "voucherNumber"
              ? null
              : ""),
    ]),
  ) as StitchingJobOrder;
}

export function orderQuantityPieces(order: StitchingJobOrder): number {
  const quantity = Number(order.itemCount) || 0;
  if (order.quantityUnit !== "meters") return quantity;
  const piPieces = Number(order.piTotalPieces) || 0;
  const consumption = Number(order.consumptionValue) || 0;
  return piPieces > 0 ? piPieces : consumption > 0 ? quantity * consumption : quantity;
}

export function computeIssuedPieces(
  order: StitchingJobOrder,
  voucher?: StitchingVoucherDTO,
): number {
  if (voucher) {
    const entries = voucher.quantityEntries ?? [];
    if (entries.length) {
      return entries.reduce((sum, entry) => sum + (Number(entry.quantity) || 0), 0);
    }
    if (order.quantityUnit === "meters") {
      const consumption = Number(voucher.consumptionValue ?? order.consumptionValue) || 0;
      const meters =
        Number(voucher.meterTotal) ||
        (voucher.meterEntries ?? []).reduce((sum, entry) => sum + (Number(entry.meters) || 0), 0);
      return Number(voucher.estimatedPieces) || meters * consumption;
    }
    return Number(voucher.quantityTotal) || Number(voucher.quantity) || 0;
  }
  if (order.issueStatus !== "issued") return 0;
  if (order.quantityUnit === "meters") {
    return (Number(order.itemCount) || 0) * (Number(order.consumptionValue) || 0);
  }
  return Number(order.itemCount) || 0;
}

export function computeDeliveredPieces(record?: StitchingReceivedDTO): number {
  return (record?.deliveries ?? []).reduce((sum, entry) => sum + (Number(entry.pieces) || 0), 0);
}

export async function listJobOrders(db: D1Database): Promise<StitchingJobOrder[]> {
  const result = await db
    .prepare("SELECT * FROM stitching_job_orders ORDER BY created_at DESC, job_order_number")
    .all<Record<string, unknown>>();
  return result.results.map(orderFromRow);
}

export async function getJobOrder(
  db: D1Database,
  jobOrderNumber: string,
): Promise<StitchingJobOrder | null> {
  const row = await db
    .prepare("SELECT * FROM stitching_job_orders WHERE job_order_number = ?")
    .bind(jobOrderNumber)
    .first<Record<string, unknown>>();
  return row ? orderFromRow(row) : null;
}

export async function deleteJobOrder(db: D1Database, jobOrderNumber: string): Promise<number> {
  const result = await db
    .prepare("DELETE FROM stitching_job_orders WHERE job_order_number = ?")
    .bind(jobOrderNumber)
    .run();
  return result.meta?.changes ?? 0;
}

export async function upsertJobOrder(
  db: D1Database,
  order: Record<string, unknown>,
): Promise<void> {
  const columns = Object.values(STITCHING_ORDER_FIELDS);
  const values = Object.keys(STITCHING_ORDER_FIELDS).map(
    (key) =>
      order[key] ??
      (key === "piTotalPieces" || key === "consumptionValue"
        ? null
        : key === "issueStatus"
          ? "not_issued"
          : key === "issuedAt" || key === "voucherNumber"
            ? null
            : ""),
  );

  const save = (saveColumns: string[], saveValues: unknown[]) => {
    const saveUpdates = saveColumns
      .slice(1)
      .map((column) => {
        if (column === "issue_status") {
          return "issue_status = CASE WHEN stitching_job_orders.issue_status = 'issued' THEN 'issued' ELSE excluded.issue_status END";
        }
        if (column === "issued_at") {
          return "issued_at = COALESCE(excluded.issued_at, stitching_job_orders.issued_at)";
        }
        if (column === "voucher_number") {
          return "voucher_number = COALESCE(excluded.voucher_number, stitching_job_orders.voucher_number)";
        }
        return `${column} = excluded.${column}`;
      })
      .join(", ");

    return db
      .prepare(
        `INSERT INTO stitching_job_orders (${saveColumns.join(", ")}) VALUES (${saveColumns.map(() => "?").join(", ")}) ON CONFLICT(job_order_number) DO UPDATE SET ${saveUpdates}`,
      )
      .bind(...saveValues)
      .run();
  };

  const maxSchemaRepairs = Object.keys(MISSING_ORDER_COLUMN_DEFINITIONS).length;
  for (let attempt = 0; attempt <= maxSchemaRepairs; attempt++) {
    try {
      await save(columns, values);
      return;
    } catch (error) {
      const missingColumn =
        error instanceof Error
          ? error.message.match(/no column named ([a-z0-9_]+)/i)?.[1]?.toLowerCase()
          : undefined;
      const definition = missingColumn
        ? MISSING_ORDER_COLUMN_DEFINITIONS[missingColumn]
        : undefined;
      if (!missingColumn || !definition || attempt === maxSchemaRepairs) throw error;
      try {
        await db
          .prepare(`ALTER TABLE stitching_job_orders ADD COLUMN ${missingColumn} ${definition}`)
          .run();
      } catch (alterError) {
        if (
          !(alterError instanceof Error) ||
          !/duplicate column name/i.test(alterError.message)
        ) {
          throw alterError;
        }
      }
    }
  }
}

export async function listStitchingRecords(
  db: D1Database,
  kind: StitchingRecordKind,
): Promise<unknown[]> {
  const table = RECORD_TABLES[kind];
  const query =
    kind === "received"
      ? `SELECT received.payload_json FROM ${table} AS received
         INNER JOIN stitching_issued_vouchers AS voucher ON voucher.job_order_number = received.job_order_number
         INNER JOIN stitching_job_orders AS job_order ON job_order.job_order_number = received.job_order_number
         WHERE job_order.issue_status = 'issued'
         ORDER BY received.updated_at DESC`
      : `SELECT payload_json FROM ${table} ORDER BY updated_at DESC`;
  const records = await db.prepare(query).all<{ payload_json: string }>();
  return records.results
    .map((record) => safeParseJson<unknown>(record.payload_json))
    .filter((item): item is unknown => item !== null);
}

export async function getStitchingRecord(
  db: D1Database,
  kind: StitchingRecordKind,
  jobOrderNumber: string,
): Promise<unknown | null> {
  const table = RECORD_TABLES[kind];
  const record = await db
    .prepare(`SELECT payload_json FROM ${table} WHERE job_order_number = ?`)
    .bind(jobOrderNumber)
    .first<{ payload_json: string }>();
  return record ? safeParseJson<unknown>(record.payload_json) : null;
}

export async function upsertStitchingRecord(
  db: D1Database,
  kind: StitchingRecordKind,
  jobOrderNumber: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const table = RECORD_TABLES[kind];
  const now = new Date().toISOString();

  if (kind === "vouchers") {
    await db.batch([
      db
        .prepare(
          `INSERT INTO ${table} (job_order_number, payload_json, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(job_order_number) DO UPDATE SET
             payload_json = excluded.payload_json,
             updated_at = excluded.updated_at`,
        )
        .bind(jobOrderNumber, JSON.stringify(payload), now),
      db
        .prepare(
          "UPDATE stitching_job_orders SET issue_status = 'issued', issued_at = ?, voucher_number = ? WHERE job_order_number = ?",
        )
        .bind(payload["issuedAt"] ?? now, payload["voucherNumber"] ?? null, jobOrderNumber),
    ]);
    return;
  }

  await db
    .prepare(
      `INSERT INTO ${table} (job_order_number, payload_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(job_order_number) DO UPDATE SET
         payload_json = excluded.payload_json,
         updated_at = excluded.updated_at`,
    )
    .bind(jobOrderNumber, JSON.stringify(payload), now)
    .run();
}

export async function deleteStitchingRecord(
  db: D1Database,
  kind: StitchingRecordKind,
  jobOrderNumber: string,
): Promise<number> {
  const table = RECORD_TABLES[kind];
  const result = await db
    .prepare(`DELETE FROM ${table} WHERE job_order_number = ?`)
    .bind(jobOrderNumber)
    .run();
  const changes = result.meta?.changes ?? 0;

  if (changes > 0 && kind === "vouchers") {
    await db
      .prepare(
        "UPDATE stitching_job_orders SET issue_status = 'not_issued', issued_at = NULL, voucher_number = NULL WHERE job_order_number = ?",
      )
      .bind(jobOrderNumber)
      .run();
  }

  return changes;
}

export async function getStitchingOverview(db: D1Database): Promise<StitchingOverviewDTO> {
  const [orders, vouchersRaw, receivedRaw] = await Promise.all([
    listJobOrders(db),
    listStitchingRecords(db, "vouchers"),
    listStitchingRecords(db, "received"),
  ]);
  const vouchers = vouchersRaw as StitchingVoucherDTO[];
  const received = receivedRaw as StitchingReceivedDTO[];

  const orderByNo = new Map(orders.map((o) => [o.jobOrderNumber, o]));
  const voucherByNo = new Map(vouchers.map((v) => [v.jobOrderNumber, v]));

  const waitingQueue = orders
    .filter((o) => o.issueStatus !== "issued")
    .sort((a, b) => (a.completionDate || a.createdAt).localeCompare(b.completionDate || b.createdAt));

  let totalOrderedPieces = 0;
  let totalIssuedPieces = 0;
  let totalDeliveredPieces = 0;
  for (const order of orders) {
    totalOrderedPieces += orderQuantityPieces(order);
    totalIssuedPieces += computeIssuedPieces(order, voucherByNo.get(order.jobOrderNumber));
  }
  for (const rec of received) {
    totalDeliveredPieces += computeDeliveredPieces(rec);
  }

  const recentDeliveries = received
    .flatMap((rec) =>
      (rec.deliveries ?? []).map((delivery) => {
        const order = orderByNo.get(rec.jobOrderNumber);
        return {
          ...delivery,
          jobOrderNumber: rec.jobOrderNumber,
          unitName: order?.unitName ?? "",
          articleNumber: order?.articleNumber ?? "",
          articleName: order?.articleName || order?.articleNumber || "",
        };
      }),
    )
    .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")))
    .slice(0, 10);

  return {
    totals: {
      totalOrders: orders.length,
      waitingForIssue: waitingQueue.length,
      issuedOrders: orders.length - waitingQueue.length,
      receivedOrders: received.length,
      totalOrderedPieces,
      totalIssuedPieces,
      totalDeliveredPieces,
    },
    waitingQueue,
    recentDeliveries,
  };
}

export async function getStitchingVendors(
  db: D1Database,
  vendorId?: string,
): Promise<StitchingVendorSummaryDTO[]> {
  const [orders, vouchersRaw, receivedRaw] = await Promise.all([
    listJobOrders(db),
    listStitchingRecords(db, "vouchers"),
    listStitchingRecords(db, "received"),
  ]);
  const vouchers = vouchersRaw as StitchingVoucherDTO[];
  const received = receivedRaw as StitchingReceivedDTO[];

  const voucherByNo = new Map(vouchers.map((v) => [v.jobOrderNumber, v]));
  const receivedByNo = new Map(received.map((r) => [r.jobOrderNumber, r]));

  const map = new Map<string, StitchingVendorSummaryDTO>();
  for (const order of orders) {
    const name = order.unitName.trim() || "Unknown Vendor";
    const key = name.toLowerCase();
    let vendor = map.get(key);
    if (!vendor) {
      vendor = {
        vendorId: name,
        name,
        gst: order.gst,
        pan: order.pan,
        address: order.address,
        phone: order.phone,
        referredPersonName: order.referredPersonName,
        orderCount: 0,
        issuedCount: 0,
        totalOrderedPieces: 0,
        totalIssuedPieces: 0,
        totalDeliveredPieces: 0,
        orders: [],
      };
      map.set(key, vendor);
    }

    const issued = computeIssuedPieces(order, voucherByNo.get(order.jobOrderNumber));
    const delivered = computeDeliveredPieces(receivedByNo.get(order.jobOrderNumber));
    const status =
      delivered > 0 && delivered >= issued && issued > 0
        ? "Delivered"
        : delivered > 0
          ? "Partially delivered"
          : issued > 0
            ? "Issued, awaiting delivery"
            : "Not issued";

    vendor.orderCount += 1;
    if (order.issueStatus === "issued") vendor.issuedCount += 1;
    vendor.totalOrderedPieces += orderQuantityPieces(order);
    vendor.totalIssuedPieces += issued;
    vendor.totalDeliveredPieces += delivered;
    vendor.orders.push({ order, issued, delivered, status });
  }

  const all = [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  if (!vendorId) return all;
  const target = vendorId.trim().toLowerCase();
  return all.filter((v) => v.name.toLowerCase() === target);
}

export async function getStitchingPiEnquiry(
  db: D1Database,
  filters?: { pi?: string | undefined; article?: string | undefined; color?: string | undefined },
): Promise<StitchingPiEnquiryRowDTO[]> {
  const [orders, vouchersRaw, receivedRaw] = await Promise.all([
    listJobOrders(db),
    listStitchingRecords(db, "vouchers"),
    listStitchingRecords(db, "received"),
  ]);
  const vouchers = vouchersRaw as StitchingVoucherDTO[];
  const received = receivedRaw as StitchingReceivedDTO[];

  const voucherByNo = new Map(vouchers.map((v) => [v.jobOrderNumber, v]));
  const receivedByNo = new Map(received.map((r) => [r.jobOrderNumber, r]));

  const piFilter = filters?.pi?.trim().toLowerCase() ?? "";
  const artFilter = filters?.article?.trim().toLowerCase() ?? "";
  const colFilter = filters?.color?.trim().toLowerCase() ?? "";

  return orders
    .filter((o) => {
      if (piFilter && !o.piNumber.toLowerCase().includes(piFilter)) return false;
      if (
        artFilter &&
        !o.articleNumber.toLowerCase().includes(artFilter) &&
        !o.articleName.toLowerCase().includes(artFilter)
      ) {
        return false;
      }
      if (colFilter && !o.color.toLowerCase().includes(colFilter)) return false;
      return true;
    })
    .map((order) => {
      const orderedPieces = orderQuantityPieces(order);
      const issuedPieces = computeIssuedPieces(order, voucherByNo.get(order.jobOrderNumber));
      const deliveredPieces = computeDeliveredPieces(receivedByNo.get(order.jobOrderNumber));
      const piTotalPieces =
        typeof order.piTotalPieces === "number" && order.piTotalPieces > 0
          ? order.piTotalPieces
          : null;
      return {
        jobOrderNumber: order.jobOrderNumber,
        createdAt: order.createdAt,
        piNumber: order.piNumber,
        articleNumber: order.articleNumber,
        articleName: order.articleName,
        color: order.color,
        unitName: order.unitName,
        issueStatus: order.issueStatus ?? "not_issued",
        orderedPieces,
        issuedPieces,
        deliveredPieces,
        piTotalPieces,
        remainingPieces: piTotalPieces !== null ? Math.max(0, piTotalPieces - orderedPieces) : null,
      };
    });
}

export async function getStitchingReport(
  db: D1Database,
  filters?: { pi?: string | undefined; article?: string | undefined; color?: string | undefined },
): Promise<StitchingReportDTO> {
  const [orders, vouchersRaw, receivedRaw] = await Promise.all([
    listJobOrders(db),
    listStitchingRecords(db, "vouchers"),
    listStitchingRecords(db, "received"),
  ]);
  const vouchers = vouchersRaw as StitchingVoucherDTO[];
  const received = receivedRaw as StitchingReceivedDTO[];

  const byNo = new Map(orders.map((o) => [o.jobOrderNumber, o]));
  const voucherByNo = new Map(vouchers.map((v) => [v.jobOrderNumber, v]));

  const piFilter = filters?.pi?.trim().toLowerCase() ?? "";
  const artFilter = filters?.article?.trim().toLowerCase() ?? "";
  const colFilter = filters?.color?.trim().toLowerCase() ?? "";

  const matches = (r: StitchingReportRowDTO) =>
    (!piFilter || r.piNumber.toLowerCase().includes(piFilter)) &&
    (!artFilter || r.articleNumber.toLowerCase().includes(artFilter)) &&
    (!colFilter || r.color.toLowerCase().includes(colFilter));

  const issued: StitchingReportRowDTO[] = [];
  for (const voucher of vouchers) {
    const order = byNo.get(voucher.jobOrderNumber);
    if (!order) continue;
    const consumption = Number(voucher.consumptionValue ?? order.consumptionValue) || 0;
    const target =
      order.quantityUnit === "meters"
        ? (Number(order.itemCount) || 0) * consumption
        : Number(order.itemCount) || 0;

    if (voucher.quantityEntries?.length) {
      for (const entry of voucher.quantityEntries) {
        issued.push({
          piNumber: order.piNumber,
          articleNumber: order.articleNumber,
          color: order.color,
          date: String(entry.date || order.createdAt).slice(0, 10),
          quantity: Number(entry.quantity) || 0,
          targetQuantity: Math.max(0, target),
          weight: Number(entry.weightKg) || 0,
          vendorName: order.unitName,
          jobOrderNumber: order.jobOrderNumber,
        });
      }
    } else if (order.quantityUnit === "meters" && voucher.meterEntries?.length && consumption > 0) {
      for (const entry of voucher.meterEntries) {
        issued.push({
          piNumber: order.piNumber,
          articleNumber: order.articleNumber,
          color: order.color,
          date: String(entry.date || voucher.issuedAt || order.createdAt).slice(0, 10),
          quantity: (Number(entry.meters) || 0) * consumption,
          targetQuantity: Math.max(0, target),
          weight: Number(entry.weightKg) || 0,
          vendorName: order.unitName,
          jobOrderNumber: order.jobOrderNumber,
        });
      }
    } else {
      const total = computeIssuedPieces(order, voucher);
      if (total > 0) {
        issued.push({
          piNumber: order.piNumber,
          articleNumber: order.articleNumber,
          color: order.color,
          date: String(voucher.issuedAt || order.createdAt).slice(0, 10),
          quantity: total,
          targetQuantity: Math.max(0, target || total),
          weight: Number(voucher.weightKg) || 0,
          vendorName: order.unitName,
          jobOrderNumber: order.jobOrderNumber,
        });
      }
    }
  }

  const delivered: StitchingReportRowDTO[] = [];
  for (const record of received) {
    const order = byNo.get(record.jobOrderNumber);
    const voucher = voucherByNo.get(record.jobOrderNumber);
    if (!order || order.issueStatus !== "issued" || !voucher) continue;
    const target = computeIssuedPieces(order, voucher);
    for (const entry of record.deliveries ?? []) {
      delivered.push({
        piNumber: order.piNumber,
        articleNumber: order.articleNumber,
        color: order.color,
        date: String(entry.date || order.createdAt).slice(0, 10),
        quantity: Number(entry.pieces) || 0,
        targetQuantity: Math.max(0, target),
        weight: Number(entry.weightKg) || 0,
        vendorName: order.unitName,
        jobOrderNumber: order.jobOrderNumber,
      });
    }
  }

  const filteredIssued = issued.filter(matches);
  const filteredDelivered = delivered.filter(matches);

  return {
    issued: filteredIssued,
    delivered: filteredDelivered,
    totals: {
      issuedPieces: filteredIssued.reduce((s, r) => s + r.quantity, 0),
      deliveredPieces: filteredDelivered.reduce((s, r) => s + r.quantity, 0),
      issuedWeightKg:
        Math.round(filteredIssued.reduce((s, r) => s + r.weight, 0) * 100) / 100,
      deliveredWeightKg:
        Math.round(filteredDelivered.reduce((s, r) => s + r.weight, 0) * 100) / 100,
    },
  };
}

export async function getStitchingInventory(
  db: D1Database,
  articleNumber?: string,
): Promise<{
  orders: StitchingJobOrder[];
  vouchers: StitchingVoucherDTO[];
  received: StitchingReceivedDTO[];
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
}> {
  const [orders, vouchersRaw, receivedRaw, articleRows] = await Promise.all([
    listJobOrders(db),
    listStitchingRecords(db, "vouchers"),
    listStitchingRecords(db, "received"),
    db
      .prepare("SELECT article_no, article_name, category, fabric_type FROM articles ORDER BY article_no")
      .all<{
        article_no: string;
        article_name: string;
        category: string;
        fabric_type: string;
      }>()
      .catch(() => ({ results: [] })),
  ]);
  const vouchers = vouchersRaw as StitchingVoucherDTO[];
  const received = receivedRaw as StitchingReceivedDTO[];

  const voucherByNo = new Map(vouchers.map((v) => [v.jobOrderNumber, v]));
  const receivedByNo = new Map(received.map((r) => [r.jobOrderNumber, r]));

  const artFilter = articleNumber?.trim().toLowerCase() ?? "";
  const filteredOrders = artFilter
    ? orders.filter((o) => o.articleNumber.toLowerCase() === artFilter)
    : orders;

  const summaryMap = new Map<
    string,
    {
      articleNo: string;
      articleName: string;
      category: string;
      fabricType: string;
      orderedPieces: number;
      issuedPieces: number;
      deliveredPieces: number;
      orderCount: number;
    }
  >();

  for (const row of articleRows.results) {
    if (artFilter && row.article_no.toLowerCase() !== artFilter) continue;
    summaryMap.set(row.article_no.toLowerCase(), {
      articleNo: row.article_no,
      articleName: row.article_name,
      category: row.category,
      fabricType: row.fabric_type,
      orderedPieces: 0,
      issuedPieces: 0,
      deliveredPieces: 0,
      orderCount: 0,
    });
  }

  for (const order of filteredOrders) {
    const key = order.articleNumber.toLowerCase();
    let entry = summaryMap.get(key);
    if (!entry) {
      entry = {
        articleNo: order.articleNumber,
        articleName: order.articleName,
        category: "",
        fabricType: "",
        orderedPieces: 0,
        issuedPieces: 0,
        deliveredPieces: 0,
        orderCount: 0,
      };
      summaryMap.set(key, entry);
    }
    entry.orderCount += 1;
    entry.orderedPieces += orderQuantityPieces(order);
    entry.issuedPieces += computeIssuedPieces(order, voucherByNo.get(order.jobOrderNumber));
    entry.deliveredPieces += computeDeliveredPieces(receivedByNo.get(order.jobOrderNumber));
  }

  return {
    orders: filteredOrders,
    vouchers,
    received,
    articles: [...summaryMap.values()].sort((a, b) => a.articleNo.localeCompare(b.articleNo)),
  };
}
