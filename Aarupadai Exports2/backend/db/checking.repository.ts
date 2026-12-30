import {
  computeCheckingSummary,
  roundMoney,
  type CheckingShift,
  type CheckingSummaryDTO,
  type DepartmentSuggestionsDTO,
} from "@shared/department-sheets";
import type { D1Database, D1Statement } from "./d1";

const CURRENT_ID = "current";

function safeParseShift(json: string): CheckingShift | null {
  try {
    const parsed = JSON.parse(json) as CheckingShift;
    return parsed && parsed.setup ? parsed : null;
  } catch {
    return null;
  }
}

export async function getCheckingShift(
  db: D1Database,
  id = CURRENT_ID,
): Promise<CheckingShift | null> {
  const row = await db
    .prepare("SELECT payload_json FROM checking_shifts WHERE id = ?")
    .bind(id)
    .first<{ payload_json: string }>();
  return row ? safeParseShift(row.payload_json) : null;
}

export async function getCheckingSummary(
  db: D1Database,
  id = CURRENT_ID,
): Promise<CheckingSummaryDTO> {
  const shift = await getCheckingShift(db, id);
  return computeCheckingSummary(shift, id);
}

export async function listCheckingShifts(
  db: D1Database,
): Promise<Array<{ id: string; updatedAt: string; shift: CheckingShift; summary: CheckingSummaryDTO }>> {
  const rows = await db
    .prepare("SELECT id, payload_json, updated_at FROM checking_shifts ORDER BY updated_at DESC")
    .all<{ id: string; payload_json: string; updated_at: string }>();
  return rows.results
    .map((row) => {
      const shift = safeParseShift(row.payload_json);
      if (!shift) return null;
      return {
        id: row.id,
        updatedAt: row.updated_at,
        shift,
        summary: computeCheckingSummary(shift, row.id),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

export async function saveCheckingShift(
  db: D1Database,
  shift: CheckingShift,
  id = CURRENT_ID,
  status: "active" | "archived" = "active",
): Promise<CheckingSummaryDTO> {
  const now = new Date().toISOString();
  const summary = computeCheckingSummary(shift, id);

  const statements: D1Statement[] = [
    db
      .prepare(
        `INSERT INTO checking_shifts (id, payload_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`,
      )
      .bind(id, JSON.stringify(shift), now),
    db
      .prepare(
        `INSERT INTO checking_shift_meta (
           id, contractor_name, team_lead, shift_hours, pay_per_person, person_count, rate,
           entry_count, total_pieces, total_overtime_hours, total_overtime_pay,
           base_payout, total_payout, net_amount, status, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           contractor_name = excluded.contractor_name,
           team_lead = excluded.team_lead,
           shift_hours = excluded.shift_hours,
           pay_per_person = excluded.pay_per_person,
           person_count = excluded.person_count,
           rate = excluded.rate,
           entry_count = excluded.entry_count,
           total_pieces = excluded.total_pieces,
           total_overtime_hours = excluded.total_overtime_hours,
           total_overtime_pay = excluded.total_overtime_pay,
           base_payout = excluded.base_payout,
           total_payout = excluded.total_payout,
           net_amount = excluded.net_amount,
           status = excluded.status,
           updated_at = excluded.updated_at`,
      )
      .bind(
        id,
        summary.contractor,
        summary.lead,
        summary.shiftHours,
        summary.payPerPerson,
        summary.personCount,
        shift.setup.rate ?? 1,
        summary.entryCount,
        summary.totalPieces,
        summary.totalOvertimeHours,
        summary.totalOvertimePay,
        summary.basePayout,
        summary.totalPayout,
        summary.netAmount,
        status,
        now,
        now,
      ),
    db.prepare("DELETE FROM checking_shift_entries WHERE shift_id = ?").bind(id),
    db.prepare("DELETE FROM checking_shift_people WHERE shift_id = ?").bind(id),
  ];

  shift.people.forEach((person, index) => {
    const personId = `${id}:p:${index}`;
    const personTotal = person.entries.reduce((sum, entry) => sum + entry.pcs, 0);
    statements.push(
      db
        .prepare(
          `INSERT INTO checking_shift_people (
             id, shift_id, person_index, person_name, overtime_hours, overtime_pay, quit_at, total_pieces
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          personId,
          id,
          index,
          person.name,
          roundMoney(Number(person.overtimeHours) || 0),
          roundMoney(Number(person.overtimePay) || 0),
          person.quitAt ?? null,
          personTotal,
        ),
    );

    person.entries.forEach((entry, entryIndex) => {
      const piNo = (entry.pi || entry.po || "").trim();
      statements.push(
        db
          .prepare(
            `INSERT INTO checking_shift_entries (
               id, shift_id, person_id, pi_no, article_no, pieces, recorded_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            `${personId}:e:${entryIndex}`,
            id,
            personId,
            piNo,
            entry.art.trim(),
            entry.pcs,
            entry.ts || Date.now(),
          ),
      );
    });
  });

  await db.batch(statements);
  return summary;
}

export async function deleteCheckingShift(db: D1Database, id = CURRENT_ID): Promise<number> {
  await db.batch([
    db.prepare("DELETE FROM checking_shift_entries WHERE shift_id = ?").bind(id),
    db.prepare("DELETE FROM checking_shift_people WHERE shift_id = ?").bind(id),
    db.prepare("DELETE FROM checking_shift_meta WHERE id = ?").bind(id),
  ]);
  const result = await db.prepare("DELETE FROM checking_shifts WHERE id = ?").bind(id).run();
  return result.meta?.changes ?? 0;
}

export async function getCheckingSuggestions(db: D1Database): Promise<DepartmentSuggestionsDTO> {
  const [piStitch, piCut, piExp, artCatalog, artStitch, artCut, cons, consMaster, leads] =
    await Promise.all([
      db
        .prepare("SELECT DISTINCT pi_number AS value FROM stitching_job_orders WHERE length(trim(COALESCE(pi_number,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT pi_no AS value FROM cutting_job_orders WHERE length(trim(COALESCE(pi_no,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT pi_no AS value FROM department_export_items WHERE length(trim(COALESCE(pi_no,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT article_no AS value FROM articles WHERE length(trim(COALESCE(article_no,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT article_number AS value FROM stitching_job_orders WHERE length(trim(COALESCE(article_number,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT article_no AS value FROM cutting_job_orders WHERE length(trim(COALESCE(article_no,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT contractor_name AS value FROM department_export_summaries WHERE length(trim(COALESCE(contractor_name,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT name AS value FROM contractors WHERE category = 'checking' AND length(trim(COALESCE(name,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT team_lead AS value FROM department_export_summaries WHERE length(trim(COALESCE(team_lead,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
    ]);

  const sortedUnique = (lists: Array<Array<{ value: string }>>) =>
    [...new Set(lists.flatMap((l) => l.map((r) => r.value.trim()).filter(Boolean)))].sort((a, b) =>
      a.localeCompare(b),
    );

  return {
    piNos: sortedUnique([piStitch.results, piCut.results, piExp.results]),
    articleNos: sortedUnique([artCatalog.results, artStitch.results, artCut.results]),
    contractors: sortedUnique([cons.results, consMaster.results]),
    teamLeads: sortedUnique([leads.results]),
  };
}
