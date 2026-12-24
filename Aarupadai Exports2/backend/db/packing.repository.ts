import type { PackingDay } from "@shared/department-sheets";
import type { D1Database } from "./d1";

const CURRENT_ID = "current";

export async function getPackingDay(
  db: D1Database,
  id = CURRENT_ID,
): Promise<PackingDay | null> {
  const row = await db
    .prepare("SELECT payload_json FROM packing_days WHERE id = ?")
    .bind(id)
    .first<{ payload_json: string }>();
  return row ? (JSON.parse(row.payload_json) as PackingDay) : null;
}

export async function listPackingDays(
  db: D1Database,
): Promise<Array<{ id: string; updatedAt: string; day: PackingDay }>> {
  const rows = await db
    .prepare("SELECT id, payload_json, updated_at FROM packing_days ORDER BY updated_at DESC")
    .all<{ id: string; payload_json: string; updated_at: string }>();
  return rows.results.map((row) => ({
    id: row.id,
    updatedAt: row.updated_at,
    day: JSON.parse(row.payload_json) as PackingDay,
  }));
}

export async function savePackingDay(
  db: D1Database,
  day: PackingDay,
  id = CURRENT_ID,
): Promise<void> {
  await db
    .prepare(
      "INSERT INTO packing_days (id, payload_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at",
    )
    .bind(id, JSON.stringify(day), new Date().toISOString())
    .run();
}

export async function deletePackingDay(db: D1Database, id = CURRENT_ID): Promise<number> {
  const result = await db
    .prepare("DELETE FROM packing_days WHERE id = ?")
    .bind(id)
    .run();
  return result.meta?.changes ?? 0;
}
