import {
  computePackingSummary,
  roundMoney,
  type DepartmentSuggestionsDTO,
  type PackingDay,
  type PackingSummaryDTO,
} from "@shared/department-sheets";
import type { D1Database, D1Statement } from "./d1";

const CURRENT_ID = "current";

function safeParseDay(json: string): PackingDay | null {
  try {
    const parsed = JSON.parse(json) as PackingDay;
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.people)) return null;
    return {
      contractor: typeof parsed.contractor === "string" ? parsed.contractor : "",
      lead: typeof parsed.lead === "string" ? parsed.lead : "",
      people: parsed.people,
      jobOrders: Array.isArray(parsed.jobOrders) ? parsed.jobOrders : [],
    };
  } catch {
    return null;
  }
}

export async function getPackingDay(
  db: D1Database,
  id = CURRENT_ID,
): Promise<PackingDay | null> {
  const row = await db
    .prepare("SELECT payload_json FROM packing_days WHERE id = ?")
    .bind(id)
    .first<{ payload_json: string }>();
  return row ? safeParseDay(row.payload_json) : null;
}

export async function getPackingSummary(
  db: D1Database,
  id = CURRENT_ID,
): Promise<PackingSummaryDTO> {
  const day = await getPackingDay(db, id);
  return computePackingSummary(day, id);
}

export async function listPackingDays(
  db: D1Database,
): Promise<Array<{ id: string; updatedAt: string; day: PackingDay; summary: PackingSummaryDTO }>> {
  const rows = await db
    .prepare("SELECT id, payload_json, updated_at FROM packing_days ORDER BY updated_at DESC")
    .all<{ id: string; payload_json: string; updated_at: string }>();
  return rows.results
    .map((row) => {
      const day = safeParseDay(row.payload_json);
      if (!day) return null;
      return {
        id: row.id,
        updatedAt: row.updated_at,
        day,
        summary: computePackingSummary(day, row.id),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

export async function savePackingDay(
  db: D1Database,
  day: PackingDay,
  id = CURRENT_ID,
  status: "active" | "archived" = "active",
): Promise<PackingSummaryDTO> {
  const now = new Date().toISOString();
  const normalized: PackingDay = {
    contractor: day.contractor?.trim() ?? "",
    lead: day.lead.trim(),
    people: day.people,
    jobOrders: day.jobOrders ?? [],
  };
  const summary = computePackingSummary(normalized, id);

  const statements: D1Statement[] = [
    db
      .prepare(
        `INSERT INTO packing_days (id, payload_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`,
      )
      .bind(id, JSON.stringify(normalized), now),
    db
      .prepare(
        `INSERT INTO packing_day_meta (
           id, contractor_name, team_lead, person_count, entry_count,
           total_packets, total_payout, status, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           contractor_name = excluded.contractor_name,
           team_lead = excluded.team_lead,
           person_count = excluded.person_count,
           entry_count = excluded.entry_count,
           total_packets = excluded.total_packets,
           total_payout = excluded.total_payout,
           status = excluded.status,
           updated_at = excluded.updated_at`,
      )
      .bind(
        id,
        summary.contractor,
        summary.lead,
        summary.personCount,
        summary.entryCount,
        summary.totalPackets,
        summary.totalPayout,
        status,
        now,
        now,
      ),
    db.prepare("DELETE FROM packing_day_entries WHERE day_id = ?").bind(id),
    db.prepare("DELETE FROM packing_day_people WHERE day_id = ?").bind(id),
  ];

  normalized.people.forEach((person, index) => {
    const personId = `${id}:p:${index}`;
    const personPackets = person.entries.reduce((sum, entry) => sum + entry.n, 0);
    const personPayout = roundMoney(
      person.entries.reduce((sum, entry) => sum + entry.n * (entry.price || 0), 0),
    );
    statements.push(
      db
        .prepare(
          `INSERT INTO packing_day_people (
             id, day_id, person_index, person_name, quit_at, total_packets, total_payout
           ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(personId, id, index, person.name, person.quitAt ?? null, personPackets, personPayout),
    );

    person.entries.forEach((entry, entryIndex) => {
      const amount = roundMoney(entry.n * (entry.price || 0));
      statements.push(
        db
          .prepare(
            `INSERT INTO packing_day_entries (
               id, day_id, person_id, pi_no, article_no, packets, price_per_pack, amount, recorded_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            `${personId}:e:${entryIndex}`,
            id,
            personId,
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

  await db.batch(statements);
  return summary;
}

export async function deletePackingDay(db: D1Database, id = CURRENT_ID): Promise<number> {
  await db.batch([
    db.prepare("DELETE FROM packing_day_entries WHERE day_id = ?").bind(id),
    db.prepare("DELETE FROM packing_day_people WHERE day_id = ?").bind(id),
    db.prepare("DELETE FROM packing_day_meta WHERE id = ?").bind(id),
  ]);
  const result = await db.prepare("DELETE FROM packing_days WHERE id = ?").bind(id).run();
  return result.meta?.changes ?? 0;
}

export async function getPackingSuggestions(db: D1Database): Promise<DepartmentSuggestionsDTO> {
  const [piChecked, piStitch, piCut, artChecked, artCatalog, artStitch, cons, consMaster, leads] =
    await Promise.all([
      db
        .prepare("SELECT DISTINCT pi_no AS value FROM checking_shift_entries WHERE length(trim(COALESCE(pi_no,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT pi_number AS value FROM stitching_job_orders WHERE length(trim(COALESCE(pi_number,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT pi_no AS value FROM cutting_job_orders WHERE length(trim(COALESCE(pi_no,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT article_no AS value FROM checking_shift_entries WHERE length(trim(COALESCE(article_no,''))) > 0")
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
        .prepare("SELECT DISTINCT contractor_name AS value FROM department_export_summaries WHERE length(trim(COALESCE(contractor_name,''))) > 0")
        .all<{ value: string }>()
        .catch(() => ({ results: [] as Array<{ value: string }> })),
      db
        .prepare("SELECT DISTINCT name AS value FROM contractors WHERE category = 'packing' AND length(trim(COALESCE(name,''))) > 0")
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
    piNos: sortedUnique([piChecked.results, piStitch.results, piCut.results]),
    articleNos: sortedUnique([artChecked.results, artCatalog.results, artStitch.results]),
    contractors: sortedUnique([cons.results, consMaster.results]),
    teamLeads: sortedUnique([leads.results]),
  };
}
