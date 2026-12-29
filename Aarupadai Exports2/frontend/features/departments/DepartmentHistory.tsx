import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ClipboardCheck, PackageCheck, Search, Trash2 } from "lucide-react";
import {
  computeCheckingSummary,
  computePackingSummary,
  type CheckingShift,
  type DepartmentExport,
  type PackingDay,
  type ProductionFlowItemDTO,
} from "@shared/department-sheets";
import {
  deleteDepartmentExport,
  fetchDepartmentExport,
  fetchDepartmentExports,
  fetchProductionFlow,
} from "@frontend/api/department-exports.api";

type Department = DepartmentExport["department"];

export function DepartmentHistory({
  department,
  reportId,
}: {
  department?: Department;
  reportId?: string;
} = {}) {
  const navigate = useNavigate();
  const [records, setRecords] = useState<DepartmentExport[]>([]);
  const [flowRows, setFlowRows] = useState<ProductionFlowItemDTO[]>([]);
  const [selected, setSelected] = useState<DepartmentExport | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const checking = department === "checking";
  const title = department
    ? checking
      ? "Checking sheet history"
      : "Packing sheet history"
    : "History";
  const basePath = checking ? "/checking" : "/packing";
  const Icon = checking ? ClipboardCheck : PackageCheck;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const timer = window.setTimeout(() => {
      const load = async () => {
        const local = readLocalExports().filter(
          (item) => !department || item.department === department,
        );
        if (reportId) {
          try {
            return [await fetchDepartmentExport(reportId)];
          } catch {
            return local.filter((item) => item.id === reportId);
          }
        }
        try {
          const filters = search.trim() ? { q: search.trim() } : undefined;
          const remote = await fetchDepartmentExports(department, filters);
          if (filters) return remote;
          const byId = new Map([...local, ...remote].map((item) => [item.id, item]));
          return [...byId.values()].sort((left, right) =>
            right.createdAt.localeCompare(left.createdAt),
          );
        } catch {
          const q = search.trim().toLowerCase();
          return q
            ? local.filter((item) => JSON.stringify(item).toLowerCase().includes(q))
            : local;
        }
      };

      void Promise.all([
        load(),
        reportId ? Promise.resolve([]) : fetchProductionFlow().catch(() => []),
      ])
        .then(([items, flow]) => {
          if (!active) return;
          const filtered = items.filter((item) => !department || item.department === department);
          setRecords(filtered);
          setFlowRows(flow);
          setSelected(reportId ? (filtered[0] ?? null) : null);
        })
        .catch((loadError: unknown) => {
          if (active) {
            setError(
              loadError instanceof Error ? loadError.message : "Could not load export history.",
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 150);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [department, reportId, search]);

  async function handleDelete(id: string) {
    setDeleting(true);
    setError("");
    try {
      await deleteDepartmentExport(id);
      removeLocalExport(id);
      void navigate({ to: `${basePath}/history` });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete export report.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F9FF] px-4 py-5 text-[#173A8A] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            {department && (
              <Link
                to={basePath}
                className="mb-2 inline-flex items-center gap-2 text-sm font-medium text-[#5B6B8A] hover:text-[#173A8A]"
              >
                <ArrowLeft className="h-4 w-4" /> Back to {checking ? "Checking" : "Packing"}
              </Link>
            )}
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8EFFF]">
                <Icon className="h-5 w-5" />
              </span>
              <h1 className="text-2xl font-semibold">{reportId ? "Export details" : title}</h1>
            </div>
            <p className="mt-1 text-sm text-[#5B6B8A]">
              Saved reports created when you export a sheet, synced with Cloudflare D1.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {reportId && selected && (
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete(selected.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                {deleting ? "Deleting…" : "Delete report"}
              </button>
            )}
            {reportId && (
              <Link
                to={`${basePath}/history`}
                className="rounded-lg border border-[#DCE5FF] bg-white px-4 py-2 text-sm font-medium hover:bg-[#F1F5FF]"
              >
                View all history
              </Link>
            )}
          </div>
        </header>

        {!reportId && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#DCE5FF] bg-white p-3.5 shadow-sm">
            <Search className="h-4 w-4 text-[#5B6B8A]" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by report ID, contractor, team lead, PI number, or article…"
              className="min-w-0 flex-1 bg-transparent text-sm text-[#173A8A] outline-none placeholder:text-[#94A3BF]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-xs font-medium text-[#5B6B8A] hover:text-[#173A8A]"
              >
                Clear
              </button>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-[#FFF0F0] px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="rounded-2xl border border-[#DCE5FF] bg-white p-6 text-sm text-[#5B6B8A]">
            Loading export history…
          </p>
        ) : reportId ? (
          selected ? (
            <ExportDetail record={selected} />
          ) : (
            <EmptyState message="This export could not be found." />
          )
        ) : (
          <>
            {records.length ? (
              <div className="overflow-hidden rounded-2xl border border-[#DCE5FF] bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-sm">
                    {!department ? (
                      <>
                        <thead className="bg-[#173A8A] text-white">
                          <tr>
                            <th className="px-4 py-3">Date</th>
                            <th className="px-4 py-3">Department</th>
                            <th className="px-4 py-3">Contractor</th>
                            <th className="px-4 py-3">Team lead</th>
                            <th className="px-4 py-3">Total qty</th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.map((record) => {
                            const summary = summarize(record);
                            const detailPath = `/${record.department}/history/${encodeURIComponent(record.id)}`;
                            return (
                              <tr
                                key={record.id}
                                role="link"
                                tabIndex={0}
                                onClick={() => void navigate({ to: detailPath })}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    void navigate({ to: detailPath });
                                  }
                                }}
                                className="cursor-pointer border-t border-[#E4EAF8] hover:bg-[#F7F9FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#173A8A]"
                              >
                                <td className="px-4 py-3">{formatDate(record.createdAt)}</td>
                                <td className="px-4 py-3 capitalize">{record.department}</td>
                                <td className="px-4 py-3">{summary.contractor || "—"}</td>
                                <td className="px-4 py-3">{summary.lead || "—"}</td>
                                <td className="px-4 py-3">
                                  {summary.total}{" "}
                                  {record.department === "checking" ? "pieces" : "packets"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </>
                    ) : (
                      <>
                        <thead className="bg-[#173A8A] text-white">
                          <tr>
                            <th className="px-4 py-3">Exported</th>
                            <th className="px-4 py-3">Report ID</th>
                            <th className="px-4 py-3">Contractor</th>
                            <th className="px-4 py-3">Team lead</th>
                            <th className="px-4 py-3">People</th>
                            <th className="px-4 py-3">
                              {checking ? "Pieces checked" : "Packets"}
                            </th>
                            <th className="px-4 py-3">Payout</th>
                            <th className="px-4 py-3">Open</th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.map((record) => {
                            const summary = summarize(record);
                            const detailPath = `${basePath}/history/${encodeURIComponent(record.id)}`;
                            return (
                              <tr
                                key={record.id}
                                role="link"
                                tabIndex={0}
                                onClick={() => void navigate({ to: detailPath })}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    void navigate({ to: detailPath });
                                  }
                                }}
                                className="cursor-pointer border-t border-[#E4EAF8] hover:bg-[#F7F9FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#173A8A]"
                              >
                                <td className="px-4 py-3">{formatDate(record.createdAt)}</td>
                                <td className="px-4 py-3 font-semibold">{record.id}</td>
                                <td className="px-4 py-3">{summary.contractor || "—"}</td>
                                <td className="px-4 py-3">{summary.lead || "—"}</td>
                                <td className="px-4 py-3">{summary.people}</td>
                                <td className="px-4 py-3">{summary.total}</td>
                                <td className="px-4 py-3">
                                  ₹{summary.payout.toLocaleString("en-IN")}
                                </td>
                                <td className="px-4 py-3">
                                  <Link
                                    className="font-semibold underline underline-offset-2"
                                    to={detailPath}
                                  >
                                    View report
                                  </Link>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </>
                    )}
                  </table>
                </div>
              </div>
            ) : (
              <EmptyState message="No exports saved yet. Export a sheet to add it here." />
            )}

            {flowRows.length > 0 && (
              <section className="space-y-3 rounded-2xl border border-[#DCE5FF] bg-white p-5 shadow-sm">
                <div>
                  <h2 className="text-lg font-semibold">
                    Production Flow (Cutting &rarr; Stitching &rarr; Checking &rarr; Packing)
                  </h2>
                  <p className="text-xs text-[#5B6B8A]">
                    Live cross-page quantities combined from active sheets and archived exports.
                  </p>
                </div>
                <HistoryTable
                  headers={[
                    "PI No",
                    "Article",
                    "Cutting",
                    "Stitching Ord / Rec",
                    "Checked",
                    "Packed",
                    "To Check",
                    "To Pack",
                  ]}
                  rows={flowRows.slice(0, 25).map((row) => [
                    row.piNo || "—",
                    row.articleNo || "—",
                    String(row.cuttingPcs),
                    `${row.stitchingOrdered} / ${row.stitchingReceived}`,
                    String(row.checkedPcs),
                    String(row.packedPackets),
                    String(row.remainingToCheck),
                    String(row.remainingToPack),
                  ])}
                />
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function readLocalExports(): DepartmentExport[] {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem("ae-department-exports-v1") ?? "[]",
    );
    return Array.isArray(value) ? (value as DepartmentExport[]) : [];
  } catch {
    return [];
  }
}

function removeLocalExport(id: string) {
  try {
    const remaining = readLocalExports().filter((item) => item.id !== id);
    window.localStorage.setItem("ae-department-exports-v1", JSON.stringify(remaining));
  } catch {
    // Ignore storage errors
  }
}

function summarize(record: DepartmentExport) {
  if (record.department === "checking") {
    const s = computeCheckingSummary(record.payload as CheckingShift, record.id);
    return {
      contractor: s.contractor,
      lead: s.lead,
      people: s.personCount,
      total: s.totalPieces,
      payout: s.totalPayout,
    };
  }
  const s = computePackingSummary(record.payload as PackingDay, record.id);
  return {
    contractor: s.contractor,
    lead: s.lead,
    people: s.personCount,
    total: s.totalPackets,
    payout: s.totalPayout,
  };
}

function ExportDetail({ record }: { record: DepartmentExport }) {
  const date = formatDate(record.createdAt);
  if (record.department === "checking") {
    const shift = record.payload as CheckingShift;
    const summary = computeCheckingSummary(shift, record.id);
    const entryRows = shift.people.flatMap((person, index) =>
      person.entries.map((entry) => [
        formatDate(new Date(entry.ts).toISOString()),
        person.name || `Person ${index + 1}`,
        entry.pi || entry.po || "—",
        entry.art,
        entry.color || "—",
        String(entry.pcs),
      ]),
    );
    return (
      <section className="space-y-5 rounded-2xl border border-[#DCE5FF] bg-white p-5 shadow-sm sm:p-6">
        <div>
          <p className="text-sm text-[#5B6B8A]">{date}</p>
          <h2 className="mt-1 text-xl font-semibold">Checking report · {record.id}</h2>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Contractor", summary.contractor],
            ["Team lead", summary.lead || "—"],
            ["Shift", `${summary.shiftHours} hrs`],
            ["Amount per person", `₹${summary.payPerPerson.toLocaleString("en-IN")}`],
            ["People", String(summary.personCount)],
            ["Pieces checked", String(summary.totalPieces)],
            [
              "Overtime",
              `${summary.totalOvertimeHours} hrs · ₹${summary.totalOvertimePay.toLocaleString("en-IN")}`,
            ],
            ["Total payout (incl. OT)", `₹${summary.totalPayout.toLocaleString("en-IN")}`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-[#F7F9FF] p-3">
              <dt className="text-xs text-[#5B6B8A]">{label}</dt>
              <dd className="mt-1 font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <HistoryTable
          headers={["#", "Person", "Entries", "Pieces checked", "OT hrs", "OT pay", "Status"]}
          rows={shift.people.map((person, index) => [
            String(index + 1),
            person.name || `Person ${index + 1}`,
            String(person.entries.length),
            String(person.entries.reduce((sum, entry) => sum + entry.pcs, 0)),
            String(Number(person.overtimeHours) || 0),
            `₹${(Number(person.overtimePay) || 0).toLocaleString("en-IN")}`,
            person.quitAt ? "Quit" : "Active",
          ])}
        />
        <h3 className="font-semibold">Checked piece entries</h3>
        <HistoryTable
          headers={["Date", "Person", "PI number", "Article", "Color", "Pieces"]}
          rows={entryRows}
        />
      </section>
    );
  }

  const day = record.payload as PackingDay;
  const summary = computePackingSummary(day, record.id);
  const entryRows = day.people.flatMap((person, index) =>
    person.entries.map((entry) => [
      formatDate(new Date(entry.ts).toISOString()),
      person.name || `Person ${index + 1}`,
      entry.pi,
      entry.art,
      entry.color || "—",
      String(entry.n),
      `₹${entry.price.toLocaleString("en-IN")}`,
      `₹${(entry.n * entry.price).toLocaleString("en-IN")}`,
    ]),
  );
  return (
    <section className="space-y-5 rounded-2xl border border-[#DCE5FF] bg-white p-5 shadow-sm sm:p-6">
      <div>
        <p className="text-sm text-[#5B6B8A]">{date}</p>
        <h2 className="mt-1 text-xl font-semibold">Packing report · {record.id}</h2>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ["Contractor", summary.contractor || "—"],
          ["Team lead", summary.lead || "—"],
          ["People", String(summary.personCount)],
          ["Total packets", String(summary.totalPackets)],
          ["Total payout", `₹${summary.totalPayout.toLocaleString("en-IN")}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-[#F7F9FF] p-3">
            <dt className="text-xs text-[#5B6B8A]">{label}</dt>
            <dd className="mt-1 font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <HistoryTable
        headers={["#", "Person", "Entries", "Packets", "Amount to pay"]}
        rows={day.people.map((person, index) => [
          String(index + 1),
          person.name || `Person ${index + 1}`,
          String(person.entries.length),
          String(person.entries.reduce((sum, entry) => sum + entry.n, 0)),
          `₹${person.entries.reduce((sum, entry) => sum + entry.n * entry.price, 0).toLocaleString("en-IN")}`,
        ])}
      />
      <h3 className="font-semibold">Packed item entries</h3>
      <HistoryTable
        headers={["Date", "Person", "PI number", "Article", "Color", "Packs", "Price / pack", "Amount"]}
        rows={entryRows}
      />
    </section>
  );
}

function HistoryTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[#DCE5FF]">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-[#173A8A] text-white">
          <tr>
            {headers.map((header) => (
              <th key={header} className="px-3 py-3">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-[#E4EAF8]">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-3 py-3">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#CBD7F5] bg-white px-5 py-12 text-center text-[#5B6B8A]">
      {message}
    </div>
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}
