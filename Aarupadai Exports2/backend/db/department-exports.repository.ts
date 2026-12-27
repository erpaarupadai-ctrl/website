import type { DepartmentExport } from "@shared/department-sheets";
import type { D1Database } from "./d1";

export async function listDepartmentExports(
  db: D1Database,
  department?: DepartmentExport["department"],
): Promise<DepartmentExport[]> {
  const query = department
    ? db.prepare("SELECT id, department, created_at, payload_json FROM department_exports WHERE department = ? ORDER BY created_at DESC").bind(department)
    : db.prepare("SELECT id, department, created_at, payload_json FROM department_exports ORDER BY created_at DESC");
  const rows = await query.all<{ id: string; department: DepartmentExport["department"]; created_at: string; payload_json: string }>();
  return rows.results.map((row) => ({
    id: row.id,
    department: row.department,
    createdAt: row.created_at,
    payload: JSON.parse(row.payload_json) as DepartmentExport["payload"],
  }));
}

export async function getDepartmentExport(db: D1Database, id: string): Promise<DepartmentExport | null> {
  const row = await db
    .prepare("SELECT id, department, created_at, payload_json FROM department_exports WHERE id = ?")
    .bind(id)
    .first<{ id: string; department: DepartmentExport["department"]; created_at: string; payload_json: string }>();
  return row ? {
    id: row.id,
    department: row.department,
    createdAt: row.created_at,
    payload: JSON.parse(row.payload_json) as DepartmentExport["payload"],
  } : null;
}

export async function saveDepartmentExport(db: D1Database, record: DepartmentExport): Promise<void> {
  await db
    .prepare("INSERT INTO department_exports (id, department, created_at, payload_json) VALUES (?, ?, ?, ?)")
    .bind(record.id, record.department, record.createdAt, JSON.stringify(record.payload))
    .run();
}
