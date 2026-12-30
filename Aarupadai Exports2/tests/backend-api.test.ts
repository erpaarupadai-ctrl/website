import { describe, expect, it } from "vitest";
import { handleBackendApi } from "../backend";
import type { D1Database, D1Statement } from "@backend/db/d1";
import { calculateJobOrderAmount, type StitchingJobOrder } from "@shared/stitching";

function createMockDb(options?: { changes?: number; rows?: Record<string, unknown>[] }): {
  db: D1Database;
  queries: Array<{ sql: string; values: unknown[] }>;
} {
  const queries: Array<{ sql: string; values: unknown[] }> = [];
  const changes = options?.changes ?? 1;
  const rows = options?.rows ?? [];

  const db: D1Database = {
    prepare(sql: string): D1Statement {
      let bound: unknown[] = [];
      const stmt: D1Statement = {
        bind(...values: unknown[]) {
          bound = values;
          return stmt;
        },
        async all<T>() {
          queries.push({ sql, values: bound });
          return { results: rows as T[] };
        },
        async first<T>() {
          queries.push({ sql, values: bound });
          return (rows[0] as T | undefined) ?? null;
        },
        async run() {
          queries.push({ sql, values: bound });
          return { meta: { changes } };
        },
      };
      return stmt;
    },
    async batch(statements: D1Statement[]) {
      const results: unknown[] = [];
      for (const stmt of statements) {
        results.push(await stmt.run());
      }
      return results;
    },
  };

  return { db, queries };
}

describe("Shared stitching helpers", () => {
  const baseOrder: StitchingJobOrder = {
    jobOrderNumber: "JO-1",
    createdAt: "2026-12-24T00:00:00.000Z",
    unitName: "Unit A",
    gst: "",
    pan: "",
    address: "Karur",
    phone: "9876543210",
    referredPersonName: "Ref",
    piNumber: "PI-1",
    purchaseOrderNumber: "PO-1",
    articleNumber: "ART-1",
    articleName: "Shirt",
    size: "M",
    color: "Navy",
    quantityUnit: "pieces",
    itemCount: 100,
    weightKg: 10,
    ratePerPiece: 5,
    gstPercent: 5,
    cutting: "with_cutting",
    thread: "stitching_side",
    bill: "without_gst",
    transportation: "company_both_sides",
    completionDate: "",
    paymentCondition: "On completion",
    comments: "",
  };

  it("calculates order total with and without GST", () => {
    expect(calculateJobOrderAmount(baseOrder)).toBe(500);
    expect(calculateJobOrderAmount({ ...baseOrder, bill: "with_gst", gstPercent: 12 })).toBe(560);
  });
});

describe("Backend API dispatcher", () => {
  it("returns null for non-API requests", async () => {
    const { db } = createMockDb();
    const env = { STITCHING_JOB_ORDERS_DB: db };
    expect(await handleBackendApi(new Request("http://localhost/checking"), env)).toBeNull();
    expect(await handleBackendApi(new Request("http://localhost/api/articles-other"), env)).toBeNull();
  });

  it("allows optional empty article fields and rejects missing required fields", async () => {
    const { db } = createMockDb();
    const env = { STITCHING_JOB_ORDERS_DB: db };

    const okRes = await handleBackendApi(
      new Request("http://localhost/api/articles/articles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          article_no: "ART-9",
          article_name: "Test Fabric",
          category: "",
          fabric_type: "",
        }),
      }),
      env,
    );
    expect(okRes?.status).toBe(201);

    const badRes = await handleBackendApi(
      new Request("http://localhost/api/articles/articles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ article_no: "ART-9", article_name: "" }),
      }),
      env,
    );
    expect(badRes?.status).toBe(400);
  });

  it("rejects negative numeric fields and returns 404 when updating/deleting missing rows", async () => {
    const { db } = createMockDb({ changes: 0 });
    const env = { STITCHING_JOB_ORDERS_DB: db };

    const negRes = await handleBackendApi(
      new Request("http://localhost/api/articles/requirements", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ req_id: "R-9", article_no: "ART-1", product: "Tag", rate: -1 }),
      }),
      env,
    );
    expect(negRes?.status).toBe(400);

    const putRes = await handleBackendApi(
      new Request("http://localhost/api/articles/articles/MISSING", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ article_name: "Updated" }),
      }),
      env,
    );
    expect(putRes?.status).toBe(404);

    const delRes = await handleBackendApi(
      new Request("http://localhost/api/articles/articles/MISSING", { method: "DELETE" }),
      env,
    );
    expect(delRes?.status).toBe(404);
  });

  it("preserves issued status on job order upsert and validates voucher URL/body IDs", async () => {
    const { db, queries } = createMockDb({ rows: [] });
    const env = { STITCHING_JOB_ORDERS_DB: db };

    const upsertRes = await handleBackendApi(
      new Request("http://localhost/api/stitching/job-orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jobOrderNumber: "JO-100",
          unitName: "Unit",
          articleNumber: "ART-1",
          itemCount: 10,
          quantityUnit: "pieces",
        }),
      }),
      env,
    );
    expect(upsertRes?.status).toBe(201);
    expect(queries[0]?.sql).toContain("stitching_job_orders.issue_status = 'issued'");
    expect(queries[0]?.sql).toContain("COALESCE(excluded.voucher_number");

    const mismatchRes = await handleBackendApi(
      new Request("http://localhost/api/stitching/vouchers/URL-ID", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobOrderNumber: "BODY-ID" }),
      }),
      env,
    );
    expect(mismatchRes?.status).toBe(400);

    const missingVoucher = await handleBackendApi(
      new Request("http://localhost/api/stitching/vouchers/UNKNOWN"),
      env,
    );
    expect(missingVoucher?.status).toBe(404);
  });

  it("returns null for unset issuedAt and voucherNumber in job order list", async () => {
    const { db } = createMockDb({
      rows: [
        {
          job_order_number: "JO-1",
          created_at: "2026-12-24T00:00:00Z",
          unit_name: "Unit",
          article_number: "ART-1",
          quantity_unit: "pieces",
          item_count: 5,
        },
      ],
    });
    const res = await handleBackendApi(new Request("http://localhost/api/stitching/job-orders"), {
      STITCHING_JOB_ORDERS_DB: db,
    });
    const body = (await res?.json()) as StitchingJobOrder[];
    expect(body[0]?.issueStatus).toBe("not_issued");
    expect(body[0]?.issuedAt).toBeNull();
    expect(body[0]?.voucherNumber).toBeNull();
  });

  it("serves health check and reports 503 when D1 binding is missing", async () => {
    const { db } = createMockDb({ rows: [{ ok: 1 }] });
    const okRes = await handleBackendApi(new Request("http://localhost/api/health"), {
      STITCHING_JOB_ORDERS_DB: db,
    });
    expect(okRes?.status).toBe(200);
    const okBody = (await okRes?.json()) as { ok: boolean; db: string };
    expect(okBody.ok).toBe(true);
    expect(okBody.db).toBe("connected");

    const downRes = await handleBackendApi(new Request("http://localhost/api/health"), {});
    expect(downRes?.status).toBe(503);
  });

  it("supports GET single article and GET/PUT/DELETE single job order and voucher reset", async () => {
    const { db, queries } = createMockDb({
      changes: 1,
      rows: [{ article_no: "ART-1", article_name: "Polo", category: "Knit", fabric_type: "Cotton" }],
    });
    const env = { STITCHING_JOB_ORDERS_DB: db };

    const artRes = await handleBackendApi(new Request("http://localhost/api/articles/articles/ART-1"), env);
    expect(artRes?.status).toBe(200);

    const artListRes = await handleBackendApi(new Request("http://localhost/api/articles/articles"), env);
    expect(artListRes?.status).toBe(200);

    const putJoRes = await handleBackendApi(
      new Request("http://localhost/api/stitching/job-orders/JO-55", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          unitName: "Updated Unit",
          articleNumber: "ART-1",
          itemCount: 25,
          quantityUnit: "meters",
        }),
      }),
      env,
    );
    expect(putJoRes?.status).toBe(200);

    const delVoucherRes = await handleBackendApi(
      new Request("http://localhost/api/stitching/vouchers/JO-55", { method: "DELETE" }),
      env,
    );
    expect(delVoucherRes?.status).toBe(200);
    expect(queries.some((q) => q.sql.includes("issue_status = 'not_issued'"))).toBe(true);

    const delJoRes = await handleBackendApi(
      new Request("http://localhost/api/stitching/job-orders/JO-55", { method: "DELETE" }),
      env,
    );
    expect(delJoRes?.status).toBe(200);
  });

  it("validates and persists checking shifts and packing days", async () => {
    const { db } = createMockDb({ changes: 1, rows: [] });
    const env = { STITCHING_JOB_ORDERS_DB: db };

    const badChecking = await handleBackendApi(
      new Request("http://localhost/api/checking/shift", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ setup: { con: "", count: 0, amt: -1 }, people: [] }),
      }),
      env,
    );
    expect(badChecking?.status).toBe(400);

    const okChecking = await handleBackendApi(
      new Request("http://localhost/api/checking/shift", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          setup: { con: "Ravi", lead: "Kumar", shift: "8", amt: 400, count: 2, rate: 1 },
          people: [{ name: "A", entries: [] }],
        }),
      }),
      env,
    );
    expect(okChecking?.status).toBe(200);

    const delChecking = await handleBackendApi(
      new Request("http://localhost/api/checking/shift", { method: "DELETE" }),
      env,
    );
    expect(delChecking?.status).toBe(200);

    const badPacking = await handleBackendApi(
      new Request("http://localhost/api/packing/day", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lead: "Meena", people: "invalid" }),
      }),
      env,
    );
    expect(badPacking?.status).toBe(400);

    const okPacking = await handleBackendApi(
      new Request("http://localhost/api/packing/day", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contractor: "Selvam Packers",
          lead: "Meena",
          people: [{ name: "P1", entries: [] }],
        }),
      }),
      env,
    );
    expect(okPacking?.status).toBe(200);
    const okPackingBody = (await okPacking?.json()) as {
      ok: boolean;
      summary: { contractor: string; lead: string };
    };
    expect(okPackingBody.summary.contractor).toBe("Selvam Packers");
    expect(okPackingBody.summary.lead).toBe("Meena");

    const emptyPacking = await handleBackendApi(new Request("http://localhost/api/packing/day"), env);
    expect(emptyPacking?.status).toBe(200);
    expect(await emptyPacking?.json()).toEqual({ contractor: "", lead: "", people: [] });
  });

  it("validates cutting API payloads, job order numbers, and missing bindings", async () => {
    const downRes = await handleBackendApi(new Request("http://localhost/api/cutting/summary"), {});
    expect(downRes?.status).toBe(503);

    const { db } = createMockDb({ changes: 0, rows: [] });
    const env = { STITCHING_JOB_ORDERS_DB: db };

    const badJobId = await handleBackendApi(
      new Request("http://localhost/api/cutting/jobs/BAD-ID"),
      env,
    );
    expect(badJobId?.status).toBe(400);

    const missingJob = await handleBackendApi(
      new Request("http://localhost/api/cutting/jobs/CUT-2026-9999"),
      env,
    );
    expect(missingJob?.status).toBe(404);

    const badCreate = await handleBackendApi(
      new Request("http://localhost/api/cutting/jobs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          piNo: "",
          orderDate: "2026-12-25",
          completionDate: "2026-12-20",
          contactNo: "123",
          rows: [],
        }),
      }),
      env,
    );
    expect(badCreate?.status).toBe(400);
    const badCreateBody = (await badCreate?.json()) as {
      error: string;
      fieldErrors: Record<string, string>;
    };
    expect(badCreateBody.fieldErrors["piNo"]).toBeTruthy();
    expect(badCreateBody.fieldErrors["completionDate"]).toBeTruthy();
    expect(badCreateBody.fieldErrors["contactNo"]).toBeTruthy();
    expect(badCreateBody.fieldErrors["rows"]).toBeTruthy();
  });

  it("handles cutting next-job-no, facets, summary, and voucher endpoints", async () => {
    const { db } = createMockDb({
      changes: 1,
      rows: [
        {
          job_order_no: "CUT-2026-0001",
          pi_no: "PI-2026-1001",
          order_date: "2026-12-25",
          completion_date: "2026-12-29",
          article_no: "ART-2045",
          colour: "Navy Blue",
          team_name: "Murugan Cutting Unit",
          contact_no: "9876543210",
          address: "Karur",
          fabric_quality: "20s Cotton Twill",
          fabric_width: 60,
          end_condition: "Clean",
          pcs_rate: 12.5,
          total_pcs: 250,
          total_amount: 3125,
          status: "pending",
          voucher_issued_at: null,
          created_at: "2026-12-25T04:00:00.000Z",
          updated_at: "2026-12-25T04:00:00.000Z",
          last_seq: 1,
          value: "PI-2026-1001",
          count: 1,
          total_jobs: 1,
          todays_orders: 1,
          pending_count: 1,
          confirmed_count: 0,
          total_pieces: 250,
          id: "item-1",
          sort_order: 0,
          cutting_size: "40 x 60 cm",
          size_tolerance: "±0.5 cm",
          pieces: 250,
          event_type: "CREATED",
          note: "Created",
        },
      ],
    });
    const env = { STITCHING_JOB_ORDERS_DB: db };

    const nextRes = await handleBackendApi(
      new Request("http://localhost/api/cutting/next-job-no?year=2026"),
      env,
    );
    expect(nextRes?.status).toBe(200);
    expect(await nextRes?.json()).toEqual({ jobOrderNo: "CUT-2026-0002" });

    const facetsRes = await handleBackendApi(
      new Request("http://localhost/api/cutting/jobs/facets"),
      env,
    );
    expect(facetsRes?.status).toBe(200);

    const summaryRes = await handleBackendApi(
      new Request("http://localhost/api/cutting/summary?date=2026-12-25"),
      env,
    );
    expect(summaryRes?.status).toBe(200);
    const summaryBody = (await summaryRes?.json()) as { totalJobs: number; totalPieces: number };
    expect(summaryBody.totalJobs).toBe(1);
    expect(summaryBody.totalPieces).toBe(250);

    const voucherRes = await handleBackendApi(
      new Request("http://localhost/api/cutting/jobs/CUT-2026-0001/voucher"),
      env,
    );
    expect(voucherRes?.status).toBe(200);
    const voucherBody = (await voucherRes?.json()) as { stitchingHandoffUrl: string };
    expect(voucherBody.stitchingHandoffUrl).toContain("/stitching/voucher?jobOrder=CUT-2026-0001");
  });

  it("computes checking/packing summaries, preserves contractor & overtime, and validates exports", async () => {
    const { db } = createMockDb({ changes: 1, rows: [] });
    const env = { STITCHING_JOB_ORDERS_DB: db };

    const badOt = await handleBackendApi(
      new Request("http://localhost/api/checking/shift", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          setup: { con: "Ravi", lead: "Kumar", shift: "8", amt: 350, count: 1 },
          people: [{ name: "A", entries: [], overtimeHours: -2, overtimePay: 100 }],
        }),
      }),
      env,
    );
    expect(badOt?.status).toBe(400);

    const okChk = await handleBackendApi(
      new Request("http://localhost/api/checking/shift", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          setup: { con: "Ravi", lead: "Kumar", shift: "8", amt: 350, count: 2 },
          people: [
            {
              name: "A",
              entries: [{ pcs: 40, po: "PI-100", art: "ART-1", ts: 1000 }],
              overtimeHours: 2,
              overtimePay: 150,
            },
            {
              name: "B",
              entries: [{ pcs: 60, pi: "PI-100", art: "ART-1", ts: 2000 }],
            },
          ],
        }),
      }),
      env,
    );
    expect(okChk?.status).toBe(200);
    const chkBody = (await okChk?.json()) as {
      summary: { totalPieces: number; totalOvertimeHours: number; totalOvertimePay: number; totalPayout: number };
    };
    expect(chkBody.summary.totalPieces).toBe(100);
    expect(chkBody.summary.totalOvertimeHours).toBe(2);
    expect(chkBody.summary.totalOvertimePay).toBe(150);
    expect(chkBody.summary.totalPayout).toBe(850);

    const badExp = await handleBackendApi(
      new Request("http://localhost/api/department-exports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: "E-1", department: "packing", payload: { lead: "M", people: "bad" } }),
      }),
      env,
    );
    expect(badExp?.status).toBe(400);

    const okExp = await handleBackendApi(
      new Request("http://localhost/api/department-exports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: "E-1",
          department: "packing",
          payload: {
            contractor: "Selvam Packers",
            lead: "Meena",
            people: [
              { name: "P1", entries: [{ pi: "PI-100", art: "ART-1", n: 10, price: 25, ts: 3000 }] },
            ],
          },
        }),
      }),
      env,
    );
    expect(okExp?.status).toBe(201);
    const expBody = (await okExp?.json()) as {
      summary: { contractor: string; totalQty: number; totalPayout: number };
    };
    expect(expBody.summary.contractor).toBe("Selvam Packers");
    expect(expBody.summary.totalQty).toBe(10);
    expect(expBody.summary.totalPayout).toBe(250);

    const flowRes = await handleBackendApi(
      new Request("http://localhost/api/department-exports/flow?piNo=PI-100"),
      env,
    );
    expect(flowRes?.status).toBe(200);

    const delExp = await handleBackendApi(
      new Request("http://localhost/api/department-exports/E-1", { method: "DELETE" }),
      env,
    );
    expect(delExp?.status).toBe(200);
  });

  it("serves all stitching section endpoints and guards missing parent orders", async () => {
    const { db } = createMockDb({ changes: 0, rows: [] });
    const env = { STITCHING_JOB_ORDERS_DB: db };

    // Missing parent order on voucher/received returns clean 404
    const missingParentVoucher = await handleBackendApi(
      new Request("http://localhost/api/stitching/vouchers/NO-SUCH-JO", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobOrderNumber: "NO-SUCH-JO", quantityTotal: 10 }),
      }),
      env,
    );
    expect(missingParentVoucher?.status).toBe(404);

    // Invalid job order (negative rate / bad enum) returns 400
    const badJo = await handleBackendApi(
      new Request("http://localhost/api/stitching/job-orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jobOrderNumber: "JO-BAD",
          unitName: "Unit",
          articleNumber: "ART-1",
          quantityUnit: "pieces",
          itemCount: 10,
          ratePerPiece: -5,
        }),
      }),
      env,
    );
    expect(badJo?.status).toBe(400);

    // All section endpoints respond 200
    for (const path of [
      "/api/stitching/overview",
      "/api/stitching/inventory",
      "/api/stitching/vendors",
      "/api/stitching/pi-enquiry",
      "/api/stitching/report",
    ]) {
      const res = await handleBackendApi(new Request(`http://localhost${path}`), env);
      expect(res?.status).toBe(200);
    }

    // Missing cutting handoff returns 404
    const missingHandoff = await handleBackendApi(
      new Request("http://localhost/api/stitching/cutting-handoff/CUT-2026-9999"),
      env,
    );
    expect(missingHandoff?.status).toBe(404);
  });
});

