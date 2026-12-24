import type { CheckingShift } from "@shared/department-sheets";
import type { D1Database } from "./d1";

const CURRENT_ID = "current";

export async function getCheckingShift(
  db: D1Database,
  id = CURRENT_ID,
): Promise<CheckingShift | null> {
  const row = await db
    .prepare("SELECT payload_json FROM checking_shifts WHERE id = ?")
    .bind(id)
    .first<{ payload_json: string }>();
  return row ? (JSON.parse(row.payload_json) as CheckingShift) : null;
}

export async function listCheckingShifts(
  db: D1Database,
): Promise<Array<{ id: string; updatedAt: string; shift: CheckingShift }>> {
  const rows = await db
    .prepare("SELECT id, payload_json, updated_at FROM checking_shifts ORDER BY updated_at DESC")
    .all<{ id: string; payload_json: string; updated_at: string }>();
  return rows.results.map((row) => ({
    id: row.id,
    updatedAt: row.updated_at,
    shift: JSON.parse(row.payload_json) as CheckingShift,
  }));
}

export async function saveCheckingShift(
  db: D1Database,
  shift: CheckingShift,
  id = CURRENT_ID,
): Promise<void> {
  await db
    .prepare(
      "INSERT INTO checking_shifts (id, payload_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at",
    )
    .bind(id, JSON.stringify(shift), new Date().toISOString())
    .run();
}

export async function deleteCheckingShift(db: D1Database, id = CURRENT_ID): Promise<number> {
  const result = await db
    .prepare("DELETE FROM checking_shifts WHERE id = ?")
    .bind(id)
    .run();
  return result.meta?.changes ?? 0;
}
