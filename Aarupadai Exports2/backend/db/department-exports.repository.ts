import {
  computeCheckingSummary,
  computePackingSummary,
  roundMoney,
  type CheckingShift,
  type DepartmentExport,
  type DepartmentExportSummaryDTO,
  type PackingDay,
  type ProductionFlowItemDTO,
} from "@shared/department-sheets";
import type { D1Database, D1Statement } from "./d1";

function safeParsePayload<T>(json: string): T | null {
  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export async function listDepartmentExports(
  db: D1Database,
  options?: {
    department?: DepartmentExport["department"] | undefined;
    q?: string | undefined;
    piNo?: string | undefined;
    articleNo?: string | undefined;
  },
): Promise<DepartmentExport[]> {
  const department = options?.department;
  const piNo = options?.piNo?.trim().toLowerCase() ?? "";
  const articleNo = options?.articleNo?.trim().toLowerCase() ?? "";
  const q = options?.q?.trim().toLowerCase() ?? "";

  const where: string[] = [];
  const params: unknown[] = [];

  if (department) {
    where.push("e.department = ?");
    params.push(department);
  }
  if (piNo) {
    where.push(
      "EXISTS (SELECT 1 FROM department_export_items i WHERE i.export_id = e.id AND LOWER(i.pi_no) LIKE ?)",
    );
    params.push(`%${piNo}%`);
  }
  if (articleNo) {
    where.push(
      "EXISTS (SELECT 1 FROM department_export_items i WHERE i.export_id = e.id AND LOWER(i.article_no) LIKE ?)",
    );
    params.push(`%${articleNo}%`);
  }
  if (q) {
    const like = `%${q}%`;
    where.push(
      `(LOWER(e.id) LIKE ? OR LOWER(e.payload_json) LIKE ? OR EXISTS (SELECT 1 FROM department_export_items i WHERE i.export_id = e.id AND (LOWER(i.pi_no) LIKE ? OR LOWER(i.article_no) LIKE ? OR LOWER(i.person_name) LIKE ?)))`,
    );
    params.push(like, like, like, like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const rows = await db
    .prepare(
      `SELECT e.id, e.department, e.created_at, e.payload_json
       FROM department_exports e
       ${whereSql}
       ORDER BY e.created_at DESC`,
    )
    .bind(...params)
    .all<{
      id: string;
      department: DepartmentExport["department"];
      created_at: string;
      payload_json: string;
    }>();

  return rows.results
    .map((row) => {
      const payload = safeParsePayload<DepartmentExport["payload"]>(row.payload_json);
      if (!payload) return null;
      return {
        id: row.id,
        department: row.department,
        createdAt: row.created_at,
        payload,
      };
    })
    .filter((item): item is DepartmentExport => item !== null);
}

export async function listDepartmentExportSummaries(
  db: D1Database,
  department?: DepartmentExport["department"],
): Promise<DepartmentExportSummaryDTO[]> {
  const query = department
    ? db
        .prepare(
          `SELECT id, department, contractor_name, team_lead, shift_hours, pay_per_person,
                  person_count, entry_count, total_qty, total_overtime_hours, total_overtime_pay,
                  total_payout, created_at
           FROM department_export_summaries
           WHERE department = ?
           ORDER BY created_at DESC`,
        )
        .bind(department)
    : db.prepare(
        `SELECT id, department, contractor_name, team_lead, shift_hours, pay_per_person,
                person_count, entry_count, total_qty, total_overtime_hours, total_overtime_pay,
                total_payout, created_at
         FROM department_export_summaries
         ORDER BY created_at DESC`,
      );

  const rows = await query.all<{
    id: string;
    department: DepartmentExport["department"];
    contractor_name: string;
    team_lead: string;
    shift_hours: string;
    pay_per_person: number;
    person_count: number;
    entry_count: number;
    total_qty: number;
    total_overtime_hours: number;
    total_overtime_pay: number;
    total_payout: number;
    created_at: string;
  }>();

  if (rows.results.length > 0) {
    return rows.results.map((r) => ({
      id: r.id,
      department: r.department,
      createdAt: r.created_at,
      contractor: r.contractor_name,
      lead: r.team_lead,
      shiftHours: r.shift_hours,
      payPerPerson: r.pay_per_person,
      personCount: r.person_count,
      entryCount: r.entry_count,
      totalQty: r.total_qty,
      totalOvertimeHours: r.total_overtime_hours,
      totalOvertimePay: r.total_overtime_pay,
      totalPayout: r.total_payout,
    }));
  }

  // Fallback for any pre-migration rows in department_exports
  const rawExports = await listDepartmentExports(db, { department });
  return rawExports.map(buildSummaryFromExport);
}

export function buildSummaryFromExport(record: DepartmentExport): DepartmentExportSummaryDTO {
  if (record.department === "checking") {
    const summary = computeCheckingSummary(record.payload as CheckingShift, record.id);
    return {
      id: record.id,
      department: "checking",
      createdAt: record.createdAt,
      contractor: summary.contractor,
      lead: summary.lead,
      shiftHours: summary.shiftHours,
      payPerPerson: summary.payPerPerson,
      personCount: summary.personCount,
      entryCount: summary.entryCount,
      totalQty: summary.totalPieces,
      totalOvertimeHours: summary.totalOvertimeHours,
      totalOvertimePay: summary.totalOvertimePay,
      totalPayout: summary.totalPayout,
    };
  }

  const summary = computePackingSummary(record.payload as PackingDay, record.id);
  return {
    id: record.id,
    department: "packing",
    createdAt: record.createdAt,
    contractor: summary.contractor,
    lead: summary.lead,
    shiftHours: "",
    payPerPerson: 0,
    personCount: summary.personCount,
    entryCount: summary.entryCount,
    totalQty: summary.totalPackets,
    totalOvertimeHours: 0,
    totalOvertimePay: 0,
    totalPayout: summary.totalPayout,
  };
}

export async function getDepartmentExport(
  db: D1Database,
  id: string,
): Promise<DepartmentExport | null> {
  const row = await db
    .prepare("SELECT id, department, created_at, payload_json FROM department_exports WHERE id = ?")
    .bind(id)
    .first<{
      id: string;
      department: DepartmentExport["department"];
      created_at: string;
      payload_json: string;
    }>();
  if (!row) return null;
  const payload = safeParsePayload<DepartmentExport["payload"]>(row.payload_json);
  if (!payload) return null;
  return {
    id: row.id,
    department: row.department,
    createdAt: row.created_at,
    payload,
  };
}

export async function saveDepartmentExport(
  db: D1Database,
  record: DepartmentExport,
): Promise<DepartmentExportSummaryDTO> {
  const summary = buildSummaryFromExport(record);

  const statements: D1Statement[] = [
    db
      .prepare(
        `INSERT INTO department_exports (id, department, created_at, payload_json)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           department = excluded.department,
           created_at = excluded.created_at,
           payload_json = excluded.payload_json`,
      )
      .bind(record.id, record.department, record.createdAt, JSON.stringify(record.payload)),
    db
      .prepare(
        `INSERT INTO department_export_summaries (
           id, department, contractor_name, team_lead, shift_hours, pay_per_person,
           person_count, entry_count, total_qty, total_overtime_hours, total_overtime_pay,
           total_payout, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           department = excluded.department,
           contractor_name = excluded.contractor_name,
           team_lead = excluded.team_lead,
           shift_hours = excluded.shift_hours,
           pay_per_person = excluded.pay_per_person,
           person_count = excluded.person_count,
           entry_count = excluded.entry_count,
           total_qty = excluded.total_qty,
           total_overtime_hours = excluded.total_overtime_hours,
           total_overtime_pay = excluded.total_overtime_pay,
           total_payout = excluded.total_payout,
           created_at = excluded.created_at`,
      )
      .bind(
        summary.id,
        summary.department,
        summary.contractor,
        summary.lead,
        summary.shiftHours,
        summary.payPerPerson,
        summary.personCount,
        summary.entryCount,
        summary.totalQty,
        summary.totalOvertimeHours,
        summary.totalOvertimePay,
        summary.totalPayout,
        summary.createdAt,
      ),
    db.prepare("DELETE FROM department_export_items WHERE export_id = ?").bind(record.id),
  ];

  if (record.department === "checking") {
    const shift = record.payload as CheckingShift;
    shift.people.forEach((person, pIdx) => {
      person.entries.forEach((entry, eIdx) => {
        const piNo = (entry.pi || entry.po || "").trim();
        statements.push(
          db
            .prepare(
              `INSERT INTO department_export_items (
                 id, export_id, department, person_name, pi_no, article_no, qty, unit_price, amount, recorded_at
               ) VALUES (?, ?, 'checking', ?, ?, ?, ?, 0, 0, ?)`,
            )
            .bind(
              `${record.id}:c:${pIdx}:${eIdx}`,
              record.id,
              person.name || `Person ${pIdx + 1}`,
              piNo,
              entry.art.trim(),
              entry.pcs,
              entry.ts || Date.now(),
            ),
        );
      });
    });
  } else {
    const day = record.payload as PackingDay;
    day.people.forEach((person, pIdx) => {
      person.entries.forEach((entry, eIdx) => {
        const amount = roundMoney(entry.n * (entry.price || 0));
        statements.push(
          db
            .prepare(
              `INSERT INTO department_export_items (
                 id, export_id, department, person_name, pi_no, article_no, qty, unit_price, amount, recorded_at
               ) VALUES (?, ?, 'packing', ?, ?, ?, ?, ?, ?, ?)`,
            )
            .bind(
              `${record.id}:p:${pIdx}:${eIdx}`,
              record.id,
              person.name || `Person ${pIdx + 1}`,
              entry.pi.trim(),
              entry.art.trim(),
              entry.n,
              roundMoney(entry.price || 0),
              amount,
              entry.ts || Date.now(),
            ),
        );
      });
    });
  }

  await db.batch(statements);
  return summary;
}

export async function deleteDepartmentExport(db: D1Database, id: string): Promise<number> {
  await db.batch([
    db.prepare("DELETE FROM department_export_items WHERE export_id = ?").bind(id),
    db.prepare("DELETE FROM department_export_summaries WHERE id = ?").bind(id),
  ]);
  const result = await db.prepare("DELETE FROM department_exports WHERE id = ?").bind(id).run();
  return result.meta?.changes ?? 0;
}

/**
 * Cross-page production flow tracker combining Cutting -> Stitching -> Checking -> Packing
 * across active sheets and archived export records, keyed by (PI No, Article No).
 */
export async function getProductionFlow(
  db: D1Database,
  filters?: { piNo?: string | undefined; articleNo?: string | undefined },
): Promise<ProductionFlowItemDTO[]> {
  const piFilter = filters?.piNo?.trim().toLowerCase() ?? "";
  const artFilter = filters?.articleNo?.trim().toLowerCase() ?? "";

  type KeyRow = { pi_no: string; article_no: string; qty: number };
  type StitchRecRow = { pi_number: string; article_number: string; payload_json: string };

  const [cutRows, stitchOrders, stitchRecs, chkActive, chkExp, pckActive, pckExp] =
    await Promise.all([
      db
        .prepare(
          "SELECT pi_no, article_no, SUM(total_pcs) AS qty FROM cutting_job_orders GROUP BY pi_no, article_no",
        )
        .all<KeyRow>()
        .catch(() => ({ results: [] as KeyRow[] })),
      db
        .prepare(
          "SELECT pi_number AS pi_no, article_number AS article_no, SUM(CASE WHEN quantity_unit = 'pieces' THEN item_count ELSE 0 END) AS qty FROM stitching_job_orders GROUP BY pi_number, article_number",
        )
        .all<KeyRow>()
        .catch(() => ({ results: [] as KeyRow[] })),
      db
        .prepare(
          `SELECT o.pi_number, o.article_number, r.payload_json
           FROM stitching_received_records r
           JOIN stitching_job_orders o ON o.job_order_number = r.job_order_number`,
        )
        .all<StitchRecRow>()
        .catch(() => ({ results: [] as StitchRecRow[] })),
      db
        .prepare(
          "SELECT pi_no, article_no, SUM(pieces) AS qty FROM checking_shift_entries GROUP BY pi_no, article_no",
        )
        .all<KeyRow>()
        .catch(() => ({ results: [] as KeyRow[] })),
      db
        .prepare(
          "SELECT pi_no, article_no, SUM(qty) AS qty FROM department_export_items WHERE department = 'checking' GROUP BY pi_no, article_no",
        )
        .all<KeyRow>()
        .catch(() => ({ results: [] as KeyRow[] })),
      db
        .prepare(
          "SELECT pi_no, article_no, SUM(packets) AS qty FROM packing_day_entries GROUP BY pi_no, article_no",
        )
        .all<KeyRow>()
        .catch(() => ({ results: [] as KeyRow[] })),
      db
        .prepare(
          "SELECT pi_no, article_no, SUM(qty) AS qty FROM department_export_items WHERE department = 'packing' GROUP BY pi_no, article_no",
        )
        .all<KeyRow>()
        .catch(() => ({ results: [] as KeyRow[] })),
    ]);

  const map = new Map<string, ProductionFlowItemDTO>();
  const ensure = (piRaw: string, artRaw: string): ProductionFlowItemDTO | null => {
    const piNo = piRaw.trim();
    const articleNo = artRaw.trim();
    if (!piNo && !articleNo) return null;
    if (piFilter && !piNo.toLowerCase().includes(piFilter)) return null;
    if (artFilter && !articleNo.toLowerCase().includes(artFilter)) return null;
    const key = `${piNo.toLowerCase()}||${articleNo.toLowerCase()}`;
    const existing = map.get(key);
    if (existing) return existing;
    const fresh: ProductionFlowItemDTO = {
      piNo,
      articleNo,
      cuttingPcs: 0,
      stitchingOrdered: 0,
      stitchingReceived: 0,
      checkedPcs: 0,
      packedPackets: 0,
      remainingToCheck: 0,
      remainingToPack: 0,
    };
    map.set(key, fresh);
    return fresh;
  };

  for (const r of cutRows.results) {
    const item = ensure(r.pi_no, r.article_no);
    if (item) item.cuttingPcs += Number(r.qty) || 0;
  }
  for (const r of stitchOrders.results) {
    const item = ensure(r.pi_no, r.article_no);
    if (item) item.stitchingOrdered += Number(r.qty) || 0;
  }
  for (const r of stitchRecs.results) {
    const payload = safeParsePayload<{
      receivedPieces?: number;
      deliveries?: Array<{ pieces?: number; quantity?: number }>;
    }>(r.payload_json);
    if (!payload) continue;
    const qty = Array.isArray(payload.deliveries)
      ? payload.deliveries.reduce(
          (sum, d) => sum + (Number(d.pieces ?? d.quantity) || 0),
          0,
        )
      : Number(payload.receivedPieces) || 0;
    const item = ensure(r.pi_number, r.article_number);
    if (item) item.stitchingReceived += qty;
  }
  for (const r of chkActive.results) {
    const item = ensure(r.pi_no, r.article_no);
    if (item) item.checkedPcs += Number(r.qty) || 0;
  }
  for (const r of chkExp.results) {
    const item = ensure(r.pi_no, r.article_no);
    if (item) item.checkedPcs += Number(r.qty) || 0;
  }
  for (const r of pckActive.results) {
    const item = ensure(r.pi_no, r.article_no);
    if (item) item.packedPackets += Number(r.qty) || 0;
  }
  for (const r of pckExp.results) {
    const item = ensure(r.pi_no, r.article_no);
    if (item) item.packedPackets += Number(r.qty) || 0;
  }

  return [...map.values()]
    .map((item) => {
      const checkBaseline = Math.max(item.stitchingReceived, item.stitchingOrdered, item.cuttingPcs);
      return {
        ...item,
        remainingToCheck: Math.max(0, Math.round(checkBaseline - item.checkedPcs)),
        remainingToPack: Math.max(0, Math.round(item.checkedPcs - item.packedPackets)),
      };
    })
    .sort((a, b) => a.piNo.localeCompare(b.piNo) || a.articleNo.localeCompare(b.articleNo));
}
