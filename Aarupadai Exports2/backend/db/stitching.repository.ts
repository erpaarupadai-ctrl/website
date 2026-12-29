import { STITCHING_ORDER_FIELDS, type StitchingJobOrder } from "@shared/stitching";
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

function orderFromRow(row: Record<string, unknown>): StitchingJobOrder {
  return Object.fromEntries(
    Object.entries(STITCHING_ORDER_FIELDS).map(([key, column]) => [
      key,
      row[column] ??
        (key === "piTotalPieces"
          ? null
          : key === "issueStatus"
          ? "not_issued"
          : key === "issuedAt" || key === "voucherNumber"
            ? null
            : ""),
    ]),
  ) as StitchingJobOrder;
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

export async function deleteJobOrder(
  db: D1Database,
  jobOrderNumber: string,
): Promise<number> {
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
      (key === "piTotalPieces"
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
      const missingColumn = error instanceof Error
        ? error.message.match(/no column named ([a-z0-9_]+)/i)?.[1]?.toLowerCase()
        : undefined;
      const definition = missingColumn ? MISSING_ORDER_COLUMN_DEFINITIONS[missingColumn] : undefined;
      if (!missingColumn || !definition || attempt === maxSchemaRepairs) throw error;
      try {
        await db.prepare(`ALTER TABLE stitching_job_orders ADD COLUMN ${missingColumn} ${definition}`).run();
      } catch (alterError) {
        if (!(alterError instanceof Error) || !/duplicate column name/i.test(alterError.message)) throw alterError;
      }
    }
  }
}

export async function listStitchingRecords(
  db: D1Database,
  kind: StitchingRecordKind,
): Promise<unknown[]> {
  const table = RECORD_TABLES[kind];
  const query = kind === "received"
    ? `SELECT received.payload_json FROM ${table} AS received
       INNER JOIN stitching_issued_vouchers AS voucher ON voucher.job_order_number = received.job_order_number
       INNER JOIN stitching_job_orders AS job_order ON job_order.job_order_number = received.job_order_number
       WHERE job_order.issue_status = 'issued'
       ORDER BY received.updated_at DESC`
    : `SELECT payload_json FROM ${table} ORDER BY updated_at DESC`;
  const records = await db
    .prepare(query)
    .all<{ payload_json: string }>();
  return records.results.map((record) => JSON.parse(record.payload_json) as unknown);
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
  return record ? (JSON.parse(record.payload_json) as unknown) : null;
}

export async function upsertStitchingRecord(
  db: D1Database,
  kind: StitchingRecordKind,
  jobOrderNumber: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const table = RECORD_TABLES[kind];
  await db
    .prepare(
      `INSERT INTO ${table} (job_order_number, payload_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(job_order_number) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`,
    )
    .bind(jobOrderNumber, JSON.stringify(payload), new Date().toISOString())
    .run();

  if (kind === "vouchers") {
    await db
      .prepare(
        "UPDATE stitching_job_orders SET issue_status = 'issued', issued_at = ?, voucher_number = ? WHERE job_order_number = ?",
      )
      .bind(
        payload["issuedAt"] ?? new Date().toISOString(),
        payload["voucherNumber"] ?? null,
        jobOrderNumber,
      )
      .run();
  }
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

